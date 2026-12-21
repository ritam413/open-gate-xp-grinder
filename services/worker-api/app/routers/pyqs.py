"""GATE CSE PYQ directory seeding endpoint for Open Notebook subject banks."""

from __future__ import annotations

from dataclasses import asdict
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, status

from app.auth.supabase_jwt import SupabaseUser, get_current_user
from app.config import Settings, get_app_settings
from app.pipeline.open_notebook import OpenNotebookClient
from app.pipeline.pyq_seeder import seed_pyq_directory
from app.routers.schemas import PyqSeedRequest

router = APIRouter(prefix="/api/v1/pyqs", tags=["pyqs"])


@router.post("/seed")
async def seed_pyqs(
    body: PyqSeedRequest,
    _user: SupabaseUser = Depends(get_current_user),
    settings: Settings = Depends(get_app_settings),
) -> dict[str, Any]:
    """Index official GATE CSE 2010-2025 PDFs from an allowed directory."""
    client = OpenNotebookClient(
        settings.open_notebook_url,
        password=settings.open_notebook_password,
    )
    try:
        summary = await seed_pyq_directory(
            body.pyq_dir,
            allowed_pyq_dirs=settings.allowed_pyq_dirs,
            client=client,
        )
    except ValueError as exc:
        # `seed_pyq_directory` raises ValueError when `pyq_dir` escapes `allowed_pyq_dirs`.
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc
    return asdict(summary)
