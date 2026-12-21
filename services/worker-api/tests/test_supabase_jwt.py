"""Unit and API tests for Stage 3 FastAPI core, Supabase JWKS auth, and PII scrubbing.

Purpose:
    Verify ES256/RS256 JWT validation via `PyJWKClient`, strict claim checks
    (`audience`, `exp`, `sub`), `structlog` & Sentry scrubbing, Tauri CORS,
    `X-Request-ID` propagation, sanitized 500 responses, and `/health` probes.

Boundaries:
    Mocks `PyJWKClient` and external HTTP probes to `:5055` / `:8001`;
    all cryptographic signatures are generated and verified in-memory.
"""

from __future__ import annotations

from datetime import datetime, timedelta, timezone
from types import SimpleNamespace
from typing import Any
from unittest.mock import AsyncMock, MagicMock, patch

import jwt
import pytest
from cryptography.hazmat.primitives.asymmetric import ec, rsa
from fastapi import Depends, FastAPI, HTTPException
from fastapi.testclient import TestClient

from app.auth.supabase_jwt import SupabaseUser, get_current_user, verify_supabase_token
from app.config import Settings
from app.logging_setup import init_sentry, scrub_sensitive_data, scrub_sentry_event
from app.main import create_app


def _make_es256_keys() -> tuple[Any, Any]:
    """Generate an ephemeral P-256 EC keypair for ES256 JWT tests."""
    private_key = ec.generate_private_key(ec.SECP256R1())
    return private_key, private_key.public_key()


def _make_rs256_keys() -> tuple[Any, Any]:
    """Generate an ephemeral 2048-bit RSA keypair for RS256 JWT tests."""
    private_key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    return private_key, private_key.public_key()


def _mock_jwks_client(public_key: Any) -> MagicMock:
    """Return a mock `PyJWKClient` yielding `public_key` for any token header."""
    client = MagicMock()
    client.get_signing_key_from_jwt.return_value = SimpleNamespace(key=public_key)
    return client


def _sign_token(
    private_key: Any,
    algorithm: str,
    *,
    sub: str | None = "11111111-1111-1111-1111-111111111111",
    aud: str = "authenticated",
    exp_delta_seconds: int = 3600,
) -> str:
    """Sign a test Supabase-shaped JWT with the requested claims."""
    now = datetime.now(timezone.utc)
    payload: dict[str, Any] = {
        "aud": aud,
        "role": "authenticated",
        "email": "aspirant@gate.test",
        "iat": int(now.timestamp()),
        "exp": int((now + timedelta(seconds=exp_delta_seconds)).timestamp()),
    }
    if sub is not None:
        payload["sub"] = sub
    return jwt.encode(payload, private_key, algorithm=algorithm, headers={"kid": "k1"})


def _build_test_app() -> FastAPI:
    """Create a FastAPI test app with a guarded route and a failing route."""
    settings = Settings(
        supabase_url="https://example.supabase.co",
        open_notebook_url="http://127.0.0.1:5055",
        openrouter_api_key="or-test-key",
    )
    app = create_app(settings)

    @app.get("/api/v1/whoami")
    async def whoami(user: SupabaseUser = Depends(get_current_user)) -> dict[str, str]:
        return {"user_id": user.user_id}

    @app.get("/api/v1/boom")
    async def boom() -> None:
        raise RuntimeError("boom")

    return app


def test_rejects_invalid_token_and_scrubs_bearer_from_logs() -> None:
    """Malformed tokens raise 401 and Bearer JWTs are scrubbed from structlog."""
    _, public_key = _make_es256_keys()
    with pytest.raises(HTTPException) as exc:
        verify_supabase_token("Bearer invalid.jwt.token", jwks_client=_mock_jwks_client(public_key))
    assert exc.value.status_code == 401

    scrubbed = scrub_sensitive_data(
        None,
        None,
        {
            "msg": "Authorization: Bearer eyJabc.def.ghi",
            "nested": {"authorization": "Bearer secret-token-123", "ok": "safe"},
        },
    )
    assert "eyJabc" not in scrubbed["msg"]
    assert "secret-token-123" not in str(scrubbed["nested"])
    assert scrubbed["nested"]["ok"] == "safe"


def test_scrub_sentry_event_strips_tokens_and_user_pii() -> None:
    """Sentry `before_send` scrubs Bearer tokens and drops user email/IP."""
    event = {
        "message": "Upstream failed with Bearer eyJtop.secret.jwt",
        "request": {"headers": {"authorization": "Bearer eyJtop.secret.jwt"}},
        "user": {"id": "u1", "email": "private@example.com", "ip_address": "1.2.3.4"},
    }
    cleaned = scrub_sentry_event(event, {})
    assert cleaned is not None
    assert "eyJtop" not in cleaned["message"]
    assert "eyJtop" not in cleaned["request"]["headers"]["authorization"]
    assert cleaned["user"] == {"id": "u1"}


@pytest.mark.parametrize(
    "alg,key_factory",
    [("ES256", _make_es256_keys), ("RS256", _make_rs256_keys)],
)
def test_accepts_valid_es256_and_rs256_supabase_tokens(alg: str, key_factory: Any) -> None:
    """Both ES256 and RS256 Supabase tokens verify cleanly via JWKS."""
    private_key, public_key = key_factory()
    token = _sign_token(private_key, alg)
    user = verify_supabase_token(f"Bearer {token}", jwks_client=_mock_jwks_client(public_key))
    assert user == SupabaseUser(
        user_id="11111111-1111-1111-1111-111111111111",
        role="authenticated",
        email="aspirant@gate.test",
    )


def test_rejects_expired_wrong_audience_and_missing_sub_tokens() -> None:
    """Expired, wrong-audience, missing-sub, or non-Bearer headers raise 401."""
    private_key, public_key = _make_es256_keys()
    mock_jwks = _mock_jwks_client(public_key)
    bad_headers = [
        f"Bearer {_sign_token(private_key, 'ES256', exp_delta_seconds=-60)}",
        f"Bearer {_sign_token(private_key, 'ES256', aud='anon')}",
        f"Bearer {_sign_token(private_key, 'ES256', sub=None)}",
        "Basic abc",
        "",
    ]
    for header in bad_headers:
        with pytest.raises(HTTPException) as exc:
            verify_supabase_token(header, jwks_client=mock_jwks)
        assert exc.value.status_code == 401


def test_health_endpoint_reports_sidecar_status_and_tauri_cors() -> None:
    """`/health` returns readiness JSON with Tauri CORS and `X-Request-ID`."""
    app = _build_test_app()
    with patch("app.routers.health.httpx.AsyncClient") as mock_http_cls:
        mock_client = AsyncMock()
        mock_client.get.return_value = SimpleNamespace(status_code=200)
        mock_http_cls.return_value.__aenter__.return_value = mock_client

        res = TestClient(app).get("/health", headers={"Origin": "http://tauri.localhost"})

    assert res.status_code == 200
    assert res.headers.get("access-control-allow-origin") == "http://tauri.localhost"
    assert res.headers.get("x-request-id")
    assert res.json()["open_notebook"]["reachable"] is True
    assert res.json()["openrouter_configured"] is True


def test_protected_route_enforces_jwt_dependency() -> None:
    """Routes depending on `get_current_user` reject unauthenticated callers."""
    app = _build_test_app()
    private_key, public_key = _make_es256_keys()
    token = _sign_token(private_key, "ES256")
    client = TestClient(app)

    with patch("app.auth.supabase_jwt.get_jwks_client", return_value=_mock_jwks_client(public_key)):
        assert client.get("/api/v1/whoami").status_code == 401
        ok = client.get("/api/v1/whoami", headers={"Authorization": f"Bearer {token}"})
        assert ok.status_code == 200
        assert ok.json() == {"user_id": "11111111-1111-1111-1111-111111111111"}


def test_unhandled_exception_returns_sanitized_500_with_request_id() -> None:
    """Unhandled exceptions return a clean 500 JSON body carrying `X-Request-ID`."""
    client = TestClient(_build_test_app(), raise_server_exceptions=False)
    res = client.get("/api/v1/boom", headers={"X-Request-ID": "req-500-check"})
    assert res.status_code == 500
    assert res.headers.get("x-request-id") == "req-500-check"
    assert res.json() == {"detail": "Internal worker error", "request_id": "req-500-check"}


def test_init_sentry_skips_when_dsn_empty_and_configures_when_set() -> None:
    """`init_sentry` is a no-op without DSN and configures `data_collection` when set."""
    with patch("app.logging_setup.sentry_sdk.init") as mock_init:
        init_sentry(Settings(sentry_dsn=""))
        mock_init.assert_not_called()
        init_sentry(Settings(sentry_dsn="https://public@example.ingest.sentry.io/1"))
        mock_init.assert_called_once()
        assert mock_init.call_args.kwargs["data_collection"]["user_info"] is False
