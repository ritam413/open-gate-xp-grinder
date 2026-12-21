"""Async job store protocol and factory selecting Postgres or Supabase REST."""

from __future__ import annotations

import asyncio
from typing import Any, Protocol

from fastapi import HTTPException, status

from app.config import Settings
from app.jobs.pg_store import PostgresJobStore
from app.jobs.rest_store import SupabaseRestJobStore


class JobStore(Protocol):
    """Async persistence contract shared by `JobRunner` and video routes."""

    async def create_job(self, **kw: Any) -> str: ...
    async def get_job(self, job_id: str) -> dict[str, Any] | None: ...
    async def get_transcript(self, job_id: str) -> dict[str, Any] | None: ...
    async def save_transcript(self, *, job_id: str, user_id: str, transcript_md: str, segments_json: list[dict[str, Any]]) -> None: ...
    async def update_job(self, job_id: str, **fields: Any) -> None: ...
    async def touch_heartbeat(self, job_id: str) -> None: ...
    async def claim_next_job(self) -> dict[str, Any] | None: ...
    async def reap_stale_jobs(self, stale_seconds: int = 60) -> int: ...
    async def save_quest_and_questions(
        self, *, job_id: str, user_id: str, title: str, attribute: str, questions: list[dict[str, Any]], roadmap_id: str | None = None
    ) -> str: ...


class AsyncPostgresJobStore:
    """Thread-offloaded async adapter around `PostgresJobStore`."""

    def __init__(self, dsn: str) -> None:
        self._sync = PostgresJobStore(dsn)

    async def create_job(self, **kw: Any) -> str:
        return await asyncio.to_thread(self._sync.create_job_sync, **kw)

    async def get_job(self, job_id: str) -> dict[str, Any] | None:
        return await asyncio.to_thread(self._sync.get_job_sync, job_id)

    async def get_transcript(self, job_id: str) -> dict[str, Any] | None:
        return await asyncio.to_thread(self._sync.get_transcript_sync, job_id)

    async def save_transcript(self, **kw: Any) -> None:
        await asyncio.to_thread(self._sync.save_transcript_sync, **kw)

    async def update_job(self, job_id: str, **fields: Any) -> None:
        await asyncio.to_thread(self._sync.update_job_sync, job_id, **fields)

    async def touch_heartbeat(self, job_id: str) -> None:
        await asyncio.to_thread(self._sync.touch_heartbeat_sync, job_id)

    async def claim_next_job(self) -> dict[str, Any] | None:
        return await asyncio.to_thread(self._sync.claim_next_job_sync)

    async def reap_stale_jobs(self, stale_seconds: int = 60) -> int:
        return await asyncio.to_thread(self._sync.reap_stale_jobs_sync, stale_seconds)

    async def save_quest_and_questions(self, **kw: Any) -> str:
        return await asyncio.to_thread(self._sync.save_quest_and_questions_sync, **kw)


def create_job_store(settings: Settings) -> JobStore | None:
    """Instantiate the configured `JobStore`, or `None` if no DB backend is set."""
    # Prefer direct Postgres so worker polling uses real `FOR UPDATE SKIP LOCKED` locks.
    if settings.database_url:
        return AsyncPostgresJobStore(settings.database_url)
    if settings.supabase_url and settings.supabase_service_role_key:
        return SupabaseRestJobStore(settings.supabase_url, settings.supabase_service_role_key)
    return None


def require_job_store(settings: Settings) -> JobStore:
    """Return an active `JobStore` or raise HTTP 503 for unconfigured workers."""
    store = create_job_store(settings)
    if store is None:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail="Worker job store is not configured")
    return store
