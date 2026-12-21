"""DB-backed background job runner with `Semaphore(1)` GPU serialization and 15s heartbeats.

Purpose:
    Run Whisper transcription (skipping when Colab or `/regenerate` already
    stored a transcript) and Open Notebook question synthesis off the request path.
"""

from __future__ import annotations

import asyncio
from typing import Any

import structlog

from app.config import Settings
from app.jobs.store import JobStore
from app.jobs.subject_map import map_subject_to_attribute
from app.pipeline.open_notebook import OpenNotebookClient
from app.pipeline.question_gen import generate_questions_for_transcript
from app.pipeline.transcriber import transcribe_source

logger = structlog.get_logger(__name__)


class JobRunner:
    """Coordinates video transcription, heartbeat updates, and quest generation."""

    def __init__(self, settings: Settings, store: JobStore, *, heartbeat_interval: float = 15.0) -> None:
        self.settings = settings
        self.store = store
        # 15s heartbeats stay well inside the 60s startup stale-job reaper threshold.
        self.heartbeat_interval = heartbeat_interval
        # Serialize Whisper runs (`Semaphore(1)`) so parallel jobs do not OOM GPU VRAM.
        self._gpu_semaphore = asyncio.Semaphore(1)
        self._tasks: dict[str, asyncio.Task[None]] = {}

    def enqueue(self, job_id: str) -> asyncio.Task[None]:
        """Schedule `process_job(job_id)` on the active event loop."""
        task = asyncio.create_task(self.process_job(job_id))
        self._tasks[job_id] = task
        task.add_done_callback(lambda _t: self._tasks.pop(job_id, None))
        return task

    def cancel_task(self, job_id: str) -> None:
        """Cancel an in-flight asyncio task for `job_id`, if any."""
        task = self._tasks.get(job_id)
        if task and not task.done():
            task.cancel()

    async def reap_stale_jobs(self, stale_seconds: int = 60) -> int:
        """Fail abandoned jobs whose heartbeat expired over `stale_seconds` ago."""
        return await self.store.reap_stale_jobs(stale_seconds)

    async def process_job(self, job_id: str) -> None:
        """Run transcription (if needed) and Open Notebook question generation for `job_id`."""
        heartbeat = asyncio.create_task(self._heartbeat_loop(job_id))
        try:
            job = await self.store.get_job(job_id)
            if not job or job["status"] == "cancelled":
                return
            segments = await self._ensure_transcript(job)
            job = await self.store.get_job(job_id)
            if not job or job["status"] == "cancelled":
                return
            await self.store.update_job(job_id, status="generating", progress=65)
            client = OpenNotebookClient(self.settings.open_notebook_url, password=self.settings.open_notebook_password)
            nb_id, problems = await generate_questions_for_transcript(
                client, subject=job["subject"], title=f"{job['subject']} Lecture Quest", segments=segments,
            )
            await self.store.save_quest_and_questions(
                job_id=job_id, user_id=job["user_id"], title=f"{job['subject']} Paper Forge",
                attribute=map_subject_to_attribute(job["subject"]),
                questions=[p.model_dump() for p in problems], roadmap_id=job.get("roadmap_id"),
            )
            await self.store.update_job(job_id, status="completed", progress=100, open_notebook_id=nb_id)
        except asyncio.CancelledError:
            await self.store.update_job(job_id, status="cancelled")
            raise
        except Exception as exc:
            logger.error("job_failed", job_id=job_id, error=str(exc))
            await self.store.update_job(job_id, status="failed", error_message=str(exc)[:500])
        finally:
            heartbeat.cancel()
            await asyncio.gather(heartbeat, return_exceptions=True)

    async def _ensure_transcript(self, job: dict[str, Any]) -> list[dict[str, Any]]:
        """Return existing transcript segments or run `Semaphore(1)` Whisper."""
        existing = await self.store.get_transcript(job["id"])
        if existing and existing.get("segments_json"):
            return list(existing["segments_json"])
        async with self._gpu_semaphore:
            fresh = await self.store.get_job(job["id"])
            if not fresh or fresh["status"] == "cancelled":
                return []
            await self.store.update_job(job["id"], status="transcribing", progress=15)
            allowed = list(self.settings.allowed_lecture_dirs) + ([self.settings.upload_dir] if self.settings.upload_dir else [])
            # Run blocking ffmpeg/Whisper work in a worker thread so the FastAPI event loop stays responsive.
            result = await asyncio.to_thread(
                transcribe_source, job["source_type"], job["source_uri"] or "", allowed_dirs=allowed,
                model_size=self.settings.whisper_model_size, device=self.settings.whisper_device, compute_type=self.settings.whisper_compute_type,
            )
            await self.store.save_transcript(job_id=job["id"], user_id=job["user_id"], transcript_md=result.transcript_md, segments_json=result.segments)
            await self.store.update_job(job["id"], detected_language=result.detected_language, progress=55)
            return result.segments

    async def _heartbeat_loop(self, job_id: str) -> None:
        while True:
            await asyncio.sleep(self.heartbeat_interval)
            await self.store.touch_heartbeat(job_id)

    async def run_forever(self, *, poll_interval: float = 2.0) -> None:
        """Standalone worker loop (`python -m app.jobs.worker`) claiming queued jobs."""
        await self.reap_stale_jobs()
        while True:
            claimed = await self.store.claim_next_job()
            await self.process_job(claimed["id"]) if claimed else await asyncio.sleep(poll_interval)
