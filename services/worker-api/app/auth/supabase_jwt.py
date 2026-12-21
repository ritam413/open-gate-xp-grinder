"""Supabase JWKS Bearer JWT verification for FastAPI routes.

Purpose:
    Authenticate desktop/mobile Tauri requests without WebView cookies by
    validating `Authorization: Bearer <jwt>` against Supabase JWKS (public
    signing keys published by Supabase Auth).

Processing:
    1. Extract the Bearer token from the `Authorization` header.
    2. Fetch and cache the signing key via `PyJWKClient`.
    3. Verify signature (`ES256`/`RS256`), `audience="authenticated"`, `exp`, `sub`.

Boundaries:
    Stateless per-request verification; never reads or sets HTTP cookies.
"""

from __future__ import annotations

from dataclasses import dataclass
from functools import lru_cache
from typing import Any

import jwt
from fastapi import Depends, Header, HTTPException, status
from jwt import PyJWKClient

from app.config import Settings, get_app_settings

# Restrict to asymmetric algorithms so HS256 or `alg=none` downgrade attacks fail.
_ALLOWED_ALGORITHMS = ["ES256", "RS256"]


@dataclass(frozen=True, slots=True)
class SupabaseUser:
    """Verified Supabase caller identity extracted from a validated JWT."""

    user_id: str
    role: str
    email: str | None = None


async def get_current_user(
    authorization: str | None = Header(default=None),
    settings: Settings = Depends(get_app_settings),
) -> SupabaseUser:
    """FastAPI dependency returning the authenticated caller or raising HTTP 401."""
    client = get_jwks_client(settings.jwks_url)
    return verify_supabase_token(authorization, jwks_client=client)


def verify_supabase_token(
    authorization: str | None, *, jwks_client: PyJWKClient
) -> SupabaseUser:
    """Validate a `Bearer <jwt>` header and return the verified `SupabaseUser`."""
    token = _extract_bearer_token(authorization)
    claims = _decode_claims(token, jwks_client)
    return _build_user(claims)


def _extract_bearer_token(authorization: str | None) -> str:
    """Parse and return the non-empty Bearer token from an Authorization header."""
    if not authorization:
        raise _unauthorized("Missing Authorization header")
    scheme, _, raw_token = authorization.strip().partition(" ")
    token = raw_token.strip()
    if scheme.lower() != "bearer" or not token:
        raise _unauthorized("Authorization header must use Bearer scheme")
    return token


def _decode_claims(token: str, jwks_client: PyJWKClient) -> dict[str, Any]:
    """Verify JWT signature via JWKS and enforce `authenticated` audience."""
    try:
        signing_key = jwks_client.get_signing_key_from_jwt(token)
        # Require `exp` and `sub` (user UUID claim) and block `anon`-role tokens.
        return jwt.decode(
            token, signing_key.key, algorithms=_ALLOWED_ALGORITHMS,
            audience="authenticated", options={"require": ["exp", "sub"]},
        )
    except jwt.PyJWTError as exc:
        raise _unauthorized("Invalid or expired Supabase token") from exc


def _build_user(claims: dict[str, Any]) -> SupabaseUser:
    """Map validated JWT claims to an immutable `SupabaseUser` value object."""
    sub = claims.get("sub")
    if not isinstance(sub, str) or not sub.strip():
        raise _unauthorized("Supabase token is missing subject claim")
    email = claims.get("email")
    return SupabaseUser(
        user_id=sub,
        role=str(claims.get("role") or "authenticated"),
        email=email if isinstance(email, str) else None,
    )


@lru_cache(maxsize=4)
def get_jwks_client(jwks_url: str) -> PyJWKClient:
    """Return a key-caching `PyJWKClient` for the configured Supabase JWKS URL."""
    if not jwks_url:
        raise _unauthorized("Supabase JWKS URL is not configured")
    # Cache signing keys in memory so every API request doesn't hit Supabase JWKS.
    return PyJWKClient(jwks_url, cache_keys=True)


def _unauthorized(detail: str) -> HTTPException:
    """Build a standard HTTP 401 response advertising Bearer authentication."""
    return HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail=detail,
        headers={"WWW-Authenticate": "Bearer"},
    )
