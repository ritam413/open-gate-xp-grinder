"""Runtime configuration for the GATE XP Farmer FastAPI worker.

Purpose:
    Load Supabase, Open Notebook, OpenRouter, Whisper, CORS (Cross-Origin
    Resource Sharing, browser rules for API origins), and Sentry settings
    from environment variables or `.env`.

Boundaries:
    Pure settings schema and request-state resolver; performs no network I/O.
"""

from __future__ import annotations

from functools import lru_cache

from fastapi import Request
from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Typed worker configuration sourced from process env and `.env`."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        # Ignore unrelated env keys (like Docker Compose DB vars) so startup never breaks.
        extra="ignore",
    )

    supabase_url: str = ""
    supabase_service_role_key: str = ""
    database_url: str = ""
    open_notebook_url: str = "http://127.0.0.1:5055"
    open_notebook_password: str = ""
    openrouter_api_key: str = ""
    deeptutor_url: str = ""
    sentry_dsn: str = ""
    sentry_environment: str = "development"
    whisper_model_size: str = "large-v3-turbo"
    whisper_device: str = "auto"
    whisper_compute_type: str = "int8"
    # Default local allowlists to empty so nothing on disk is readable unless opted in.
    allowed_lecture_dirs: list[str] = Field(default_factory=list)
    allowed_pyq_dirs: list[str] = Field(default_factory=list)
    upload_dir: str = ""
    # Tauri desktop WebViews send requests from custom schemes alongside local Vite ports.
    cors_origins: list[str] = Field(
        default_factory=lambda: [
            "http://tauri.localhost",
            "tauri://localhost",
            "http://localhost:1420",
            "http://localhost:4173",
        ]
    )
    log_level: str = "INFO"

    @property
    def jwks_url(self) -> str:
        """Return the Supabase JWKS (public JSON Web Key Set for JWT checks) URL."""
        base = self.supabase_url.rstrip("/")
        return f"{base}/auth/v1/.well-known/jwks.json" if base else ""


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    """Return a cached process-wide `Settings` instance."""
    return Settings()


def get_app_settings(request: Request) -> Settings:
    """Resolve app-scoped `Settings` for routes, falling back to env defaults."""
    return getattr(request.app.state, "settings", None) or get_settings()
