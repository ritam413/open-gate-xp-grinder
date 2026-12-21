"""Readiness and dependency health endpoint for the local worker API.

Purpose:
    Report worker readiness, `faster-whisper` availability, Open Notebook
    sidecar (local companion service) reachability, OpenRouter configuration,
    and optional M2 DeepTutor state.

Boundaries:
    Read-only health probe with a 2s timeout; never leaks API keys or secrets.
"""

from __future__ import annotations

import asyncio
import importlib.util
from typing import Any

import httpx
from fastapi import APIRouter, Depends

from app.config import Settings, get_app_settings

router = APIRouter(tags=["health"])


@router.get("/health")
async def health_check(
    settings: Settings = Depends(get_app_settings),
) -> dict[str, Any]:
    """Return local worker readiness and concurrent sidecar probe results."""
    # Probe sidecars concurrently so worst-case `/health` latency stays ~2s, not 4s.
    open_notebook_status, deeptutor_status = await asyncio.gather(
        _probe_service(settings.open_notebook_url),
        _probe_service(settings.deeptutor_url),
    )
    return {
        "status": "ok",
        "whisper": {
            "available": importlib.util.find_spec("faster_whisper") is not None,
            "model_size": settings.whisper_model_size,
        },
        "open_notebook": open_notebook_status,
        # Expose only whether an OpenRouter key exists, never the key itself.
        "openrouter_configured": bool(settings.openrouter_api_key),
        "deeptutor": deeptutor_status,
    }


async def _probe_service(url: str) -> dict[str, Any]:
    """Check whether a local sidecar HTTP service responds without 5xx server errors."""
    if not url:
        return {"configured": False, "reachable": False, "status_code": None}

    target = f"{url.rstrip('/')}/health"
    try:
        # Short 2s timeout keeps desktop startup checks snappy when a sidecar is offline.
        async with httpx.AsyncClient(timeout=2.0) as client:
            response = await client.get(target)
        return {
            "configured": True,
            "reachable": response.status_code < 500,
            "status_code": response.status_code,
        }
    except httpx.HTTPError:
        return {"configured": True, "reachable": False, "status_code": None}
