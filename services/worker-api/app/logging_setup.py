"""Structured JSON logging and Sentry setup with Bearer/secret scrubbing.

Purpose:
    Emit machine-readable `structlog` (structured JSON logger for server logs)
    entries bound to `request_id` and initialize Sentry 3.x without leaking
    JWTs, cookies, or PII (personally identifiable data like emails or IPs).

Boundaries:
    Pure logging/telemetry helpers; never reads request bodies or user emails.
"""

from __future__ import annotations

import logging
import re
from typing import Any

import sentry_sdk
import structlog
from sentry_sdk.integrations.fastapi import FastApiIntegration

from app.config import Settings

# Require >=6 token chars so short prose like "Bearer token" stays readable while JWTs redact.
_BEARER_PATTERN = re.compile(r"Bearer\s+[A-Za-z0-9\-_.~+/=]{6,}", re.IGNORECASE)
_SENSITIVE_KEYS = frozenset({
    "authorization", "cookie", "set-cookie", "apikey", "api_key",
    "token", "secret", "password", "supabase_service_role_key", "openrouter_api_key",
})


def configure_logging(log_level: str = "INFO") -> None:
    """Configure stdlib logging and structlog JSON output with contextvars."""
    level = getattr(logging, log_level.upper(), logging.INFO)
    logging.basicConfig(format="%(message)s", level=level)
    structlog.configure(
        processors=[
            # Pull per-request fields from contextvars (isolated per async task).
            structlog.contextvars.merge_contextvars,
            structlog.stdlib.add_log_level,
            structlog.processors.TimeStamper(fmt="iso", utc=True),
            scrub_sensitive_data,
            structlog.processors.JSONRenderer(),
        ],
        logger_factory=structlog.PrintLoggerFactory(),
        wrapper_class=structlog.make_filtering_bound_logger(level),
        cache_logger_on_first_use=True,
    )


def init_sentry(settings: Settings) -> None:
    """Initialize Sentry 3.x when `sentry_dsn` is configured; no-op otherwise."""
    if not settings.sentry_dsn:
        return
    sentry_sdk.init(
        dsn=settings.sentry_dsn,
        environment=settings.sentry_environment,
        integrations=[FastApiIntegration()],
        # Sentry 3.x replaced `send_default_pii` with granular `data_collection` rules.
        data_collection={
            "user_info": False,
            "http_bodies": [],
            "http_headers": {
                "request": {"mode": "denylist", "terms": ["authorization", "cookie"]}
            },
        },
        before_send=scrub_sentry_event,
    )


def scrub_sentry_event(
    event: dict[str, Any], _hint: dict[str, Any]
) -> dict[str, Any] | None:
    """Sentry `before_send` hook stripping Bearer tokens and user email/IP PII."""
    cleaned: dict[str, Any] = _scrub_value(event)
    user = cleaned.get("user")
    if isinstance(user, dict):
        # Drop direct identifiers before uploading error events to Sentry.
        user.pop("email", None)
        user.pop("ip_address", None)
    return cleaned


def scrub_sensitive_data(
    _logger: Any, _method_name: str | None, event_dict: dict[str, Any]
) -> dict[str, Any]:
    """Structlog processor stripping Bearer JWTs and secret keys before output."""
    return _scrub_value(event_dict)


def _scrub_value(value: Any) -> Any:
    """Recursively redact Bearer tokens and sensitive key values."""
    if isinstance(value, str):
        return _BEARER_PATTERN.sub("Bearer [REDACTED]", value)
    if isinstance(value, dict):
        return {
            k: "[REDACTED]" if str(k).lower() in _SENSITIVE_KEYS else _scrub_value(v)
            for k, v in value.items()
        }
    if isinstance(value, list):
        return [_scrub_value(item) for item in value]
    if isinstance(value, tuple):
        return tuple(_scrub_value(item) for item in value)
    return value
