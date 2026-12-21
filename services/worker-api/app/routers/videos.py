"""Video URL/local ingest, multipart upload, and Colab transcript ingest routes.

Purpose:
    Accept lecture videos or pre-transcribed Colab segments from authenticated
    clients, enforce path/SSRF guards upfront, and enqueue `video_jobs`.
"""

from __future__ import annotations

import hashlib
import tempfile
import uuid
from pathlib import Path

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status

from app.auth.supabase_jwt import SupabaseUser, get_current_user
from app.config import Settings, get_app_settings
from app.jobs.runner import JobRunner
from app.pipeline.transcriber import validate_source_input
from app.routers.jobs import get_job_runner
from app.routers.schemas import TranscriptIngestRequest, VideoIngestRequest

router = APIRouter(prefix="/api/v1", tags=["videos"])
# Allow only audio/video containers so uploaded payloads cannot stage executables.
_ALLOWED_EXTS = frozenset({".mp4", ".mkv", ".webm", ".mp3", ".wav", ".m4a"})


@router.post("/videos/ingest", status_code=status.HTTP_202_ACCEPTED)
async def ingest_video(
    body: VideoIngestRequest,
    user: SupabaseUser = Depends(get_current_user),
    settings: Settings = Depends(get_app_settings),
    runner: JobRunner = Depends(get_job_runner),
) -> dict[str, str]:
    """Validate local/YouTube source against SSRF/path rules and queue a job."""
    try:
        safe_uri = validate_source_input(body.source_type, body.source_uri, settings.allowed_lecture_dirs)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc

    # Hash the normalized URI so queries can detect duplicate lecture ingests cleanly.
    url_hash = hashlib.sha256(safe_uri.encode("utf-8")).hexdigest()
    job_id = await runner.store.create_job(
        user_id=user.user_id, source_type=body.source_type, source_uri=safe_uri,
        url_hash=url_hash, subject=body.subject, roadmap_id=body.roadmap_id,
    )
    runner.enqueue(job_id)
    return {"job_id": job_id, "status": "queued"}


@router.post("/videos/upload", status_code=status.HTTP_202_ACCEPTED)
async def upload_video(
    file: UploadFile = File(...),
    subject: str = Form(...),
    roadmap_id: str | None = Form(default=None),
    user: SupabaseUser = Depends(get_current_user),
    settings: Settings = Depends(get_app_settings),
    runner: JobRunner = Depends(get_job_runner),
) -> dict[str, str]:
    """Stream an uploaded lecture file to local staging and queue transcription."""
    ext = Path(file.filename or "upload.mp4").suffix.lower()
    if ext not in _ALLOWED_EXTS:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=f"Unsupported extension: {ext}")
    base_dir = Path(settings.upload_dir) if settings.upload_dir else Path(tempfile.gettempdir()) / "gate_uploads"
    # Stage under a server-generated UUID name so client filenames never traverse paths.
    dest_dir = (base_dir / user.user_id).resolve()
    dest_dir.mkdir(parents=True, exist_ok=True)
    dest = dest_dir / f"{uuid.uuid4()}{ext}"
    with dest.open("wb") as out:
        # Read 64KB chunks to bound RAM on large lecture uploads.
        while chunk := await file.read(65536):
            out.write(chunk)
    job_id = await runner.store.create_job(
        user_id=user.user_id, source_type="upload", source_uri=str(dest),
        url_hash=None, subject=subject, roadmap_id=roadmap_id,
    )
    runner.enqueue(job_id)
    return {"job_id": job_id, "status": "queued"}


@router.post("/transcripts/ingest", status_code=status.HTTP_202_ACCEPTED)
async def ingest_transcript(
    body: TranscriptIngestRequest,
    user: SupabaseUser = Depends(get_current_user),
    runner: JobRunner = Depends(get_job_runner),
) -> dict[str, str]:
    """Store Colab/local transcript segments and skip Whisper straight to question gen."""
    lines = [
        f"[{int(float(s.get('start', 0))) // 60:02d}:{int(float(s.get('start', 0))) % 60:02d}] {str(s.get('text', '')).strip()}"
        for s in body.segments_json if str(s.get("text", "")).strip()
    ]
    # Start at 55% progress since Colab already completed the transcription phase.
    job_id = await runner.store.create_job(
        user_id=user.user_id, source_type="colab_transcript", source_uri=body.source_uri,
        url_hash=None, subject=body.subject, roadmap_id=body.roadmap_id, status="queued", progress=55,
    )
    await runner.store.save_transcript(job_id=job_id, user_id=user.user_id, transcript_md="\n".join(lines), segments_json=body.segments_json)
    await runner.store.update_job(job_id, detected_language=body.detected_language)
    runner.enqueue(job_id)
    return {"job_id": job_id, "status": "queued"}
