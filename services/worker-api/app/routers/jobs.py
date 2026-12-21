"""Job progress SSE stream, cancellation, and question-regeneration routes.

Purpose:
    Expose owner-checked job lifecycle routes using SSE (Server-Sent Events,
    unidirectional HTTP event stream) with 25s keepalives for Cloudflare Tunnels.
"""

from __future__ import annotations

import asyncio
import json
from collections.abc import AsyncIterator

from fastapi import APIRouter, Depends, HTTPException, Request, status
from sse_starlette.sse import EventSourceResponse

from app.auth.supabase_jwt import SupabaseUser, get_current_user
from app.config import Settings, get_app_settings
from app.jobs.runner import JobRunner
from app.jobs.store import require_job_store

router = APIRouter(prefix="/api/v1", tags=["jobs"])
_TERMINAL_STATES = frozenset({"completed", "failed", "cancelled"})


def get_job_runner(request: Request, settings: Settings = Depends(get_app_settings)) -> JobRunner:
    """Resolve or lazily initialize the app-scoped `JobRunner`."""
    runner: JobRunner | None = getattr(request.app.state, "job_runner", None)
    if runner is None:
        runner = JobRunner(settings, require_job_store(settings))
        request.app.state.job_runner = runner
    return runner


async def _get_owned_job(runner: JobRunner, job_id: str, user: SupabaseUser) -> dict[str, object]:
    job = await runner.store.get_job(job_id)
    if not job:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Job not found")
    # Worker queries use service_role, so enforce caller ownership explicitly here.
    if job["user_id"] != user.user_id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not authorized for this job")
    return job


@router.get("/jobs/{job_id}/stream")
async def stream_job(
    job_id: str,
    user: SupabaseUser = Depends(get_current_user),
    runner: JobRunner = Depends(get_job_runner),
) -> EventSourceResponse:
    """Stream job progress events with 25s SSE keepalive pings until terminal state."""
    await _get_owned_job(runner, job_id, user)

    async def _events() -> AsyncIterator[dict[str, str]]:
        last_sent: tuple[object, object] | None = None
        while True:
            current = await runner.store.get_job(job_id)
            if not current:
                break
            marker = (current["status"], current["progress"])
            if marker != last_sent:
                last_sent = marker
                payload = {
                    "job_id": job_id,
                    "status": current["status"],
                    "progress": current["progress"],
                    "error_message": current.get("error_message"),
                }
                yield {"event": "progress", "data": json.dumps(payload)}
            if current["status"] in _TERMINAL_STATES:
                break
            # Yield briefly so background tasks progress without busy-spinning.
            await asyncio.sleep(0.05)

    # 25s ping prevents Cloudflare Tunnel's 100s idle timeout from dropping the SSE stream.
    return EventSourceResponse(_events(), ping=25)


@router.delete("/jobs/{job_id}")
async def cancel_job(
    job_id: str,
    user: SupabaseUser = Depends(get_current_user),
    runner: JobRunner = Depends(get_job_runner),
) -> dict[str, str]:
    """Cancel an active or queued video job."""
    await _get_owned_job(runner, job_id, user)
    runner.cancel_task(job_id)
    await runner.store.update_job(job_id, status="cancelled")
    return {"job_id": job_id, "status": "cancelled"}


@router.post("/jobs/{job_id}/regenerate", status_code=status.HTTP_202_ACCEPTED)
async def regenerate_job_questions(
    job_id: str,
    user: SupabaseUser = Depends(get_current_user),
    runner: JobRunner = Depends(get_job_runner),
) -> dict[str, str]:
    """Re-run Open Notebook question generation from the stored transcript."""
    await _get_owned_job(runner, job_id, user)
    transcript = await runner.store.get_transcript(job_id)
    if not transcript:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="No transcript stored for job")
    # Reset to 55% queued so the runner reuses `video_transcripts` and skips Whisper.
    await runner.store.update_job(job_id, status="queued", progress=55, error_message=None)
    runner.enqueue(job_id)
    return {"job_id": job_id, "status": "queued"}
