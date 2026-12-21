"""Supabase PostgREST job repository using the `service_role` key.

Purpose:
    Persist `video_jobs`, `video_transcripts`, `quests`, and `questions` over
    HTTPS via PostgREST (auto-generated Postgres REST API) when only
    `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are configured.
"""

from __future__ import annotations

import uuid
from datetime import datetime, timedelta, timezone
from typing import Any

import httpx


class SupabaseRestJobStore:
    """Async job store backed by Supabase PostgREST `/rest/v1/*` endpoints."""

    def __init__(self, supabase_url: str, service_role_key: str) -> None:
        self.base_url = f"{supabase_url.rstrip('/')}/rest/v1"
        # `service_role` bypasses SELECT-only client RLS so worker writes succeed server-side.
        self.headers = {
            "apikey": service_role_key,
            "Authorization": f"Bearer {service_role_key}",
            "Content-Type": "application/json",
            "Prefer": "return=representation",
        }

    async def _req(self, method: str, path: str, *, params: dict[str, str] | None = None, json_body: Any = None, extra_headers: dict[str, str] | None = None) -> Any:
        headers = {**self.headers, **(extra_headers or {})}
        async with httpx.AsyncClient(base_url=self.base_url, headers=headers, timeout=15.0) as client:
            resp = await client.request(method, path, params=params, json=json_body)
            resp.raise_for_status()
            return resp.json() if resp.content else None

    async def create_job(self, **kw: Any) -> str:
        """Insert a `video_jobs` row and mark any linked roadmap queued."""
        job_id = str(uuid.uuid4())
        now_iso = datetime.now(timezone.utc).isoformat()
        await self._req("POST", "/video_jobs", json_body={"id": job_id, **kw, "heartbeat_at": now_iso})
        if kw.get("roadmap_id"):
            await self._req("PATCH", "/study_roadmap", params={"id": f"eq.{kw['roadmap_id']}"}, json_body={"status": "queued", "updated_at": now_iso})
        return job_id

    async def get_job(self, job_id: str) -> dict[str, Any] | None:
        """Fetch a `video_jobs` row by ID, or `None` if absent."""
        rows = await self._req("GET", "/video_jobs", params={"id": f"eq.{job_id}", "select": "*"})
        return rows[0] if rows else None

    async def get_transcript(self, job_id: str) -> dict[str, Any] | None:
        """Fetch stored `video_transcripts` row for `job_id`, if any."""
        rows = await self._req("GET", "/video_transcripts", params={"job_id": f"eq.{job_id}", "select": "*"})
        return rows[0] if rows else None

    async def save_transcript(self, *, job_id: str, user_id: str, transcript_md: str, segments_json: list[dict[str, Any]]) -> None:
        """Upsert `video_transcripts` using `on_conflict=job_id`."""
        await self._req(
            "POST", "/video_transcripts", params={"on_conflict": "job_id"},
            json_body={"job_id": job_id, "user_id": user_id, "transcript_md": transcript_md, "segments_json": segments_json},
            extra_headers={"Prefer": "resolution=merge-duplicates,return=minimal"},
        )

    async def update_job(self, job_id: str, **fields: Any) -> None:
        """Patch allowed fields on `video_jobs`."""
        if fields:
            fields["updated_at"] = datetime.now(timezone.utc).isoformat()
            await self._req("PATCH", "/video_jobs", params={"id": f"eq.{job_id}"}, json_body=fields)

    async def touch_heartbeat(self, job_id: str) -> None:
        """Refresh `heartbeat_at` to keep active jobs safe from the startup reaper."""
        await self.update_job(job_id, heartbeat_at=datetime.now(timezone.utc).isoformat())

    async def claim_next_job(self) -> dict[str, Any] | None:
        """Optimistically claim the oldest queued job via conditional `status=eq.queued` PATCH."""
        rows = await self._req("GET", "/video_jobs", params={"status": "eq.queued", "order": "created_at.asc", "limit": "1"})
        if not rows:
            return None
        job = rows[0]
        next_status = "generating" if await self.get_transcript(job["id"]) else "transcribing"
        # Filter PATCH by `status=eq.queued` so two REST pollers cannot claim the same row.
        claimed = await self._req(
            "PATCH", "/video_jobs", params={"id": f"eq.{job['id']}", "status": "eq.queued"},
            json_body={"status": next_status, "heartbeat_at": datetime.now(timezone.utc).isoformat()},
        )
        return claimed[0] if claimed else None

    async def reap_stale_jobs(self, stale_seconds: int = 60) -> int:
        """Mark active jobs whose `heartbeat_at` is older than `stale_seconds` as failed."""
        cutoff = (datetime.now(timezone.utc) - timedelta(seconds=stale_seconds)).isoformat()
        rows = await self._req(
            "PATCH", "/video_jobs", params={"status": "in.(transcribing,generating)", "heartbeat_at": f"lt.{cutoff}"},
            json_body={"status": "failed", "error_message": "Worker heartbeat timed out; reaped on startup"},
        )
        return len(rows or [])

    async def save_quest_and_questions(
        self, *, job_id: str, user_id: str, title: str, attribute: str, questions: list[dict[str, Any]], roadmap_id: str | None = None
    ) -> str:
        """Insert a quest plus child questions and mark any linked roadmap ready."""
        quest_id = str(uuid.uuid4())
        await self._req("POST", "/quests", json_body={"id": quest_id, "user_id": user_id, "video_job_id": job_id, "title": title, "attribute": attribute, "status": "pending", "xp_reward": max(50, len(questions) * 20)})
        if questions:
            await self._req("POST", "/questions", json_body=[{"quest_id": quest_id, "user_id": user_id, **q} for q in questions])
        if roadmap_id:
            await self._req("PATCH", "/study_roadmap", params={"id": f"eq.{roadmap_id}"}, json_body={"status": "ready"})
        return quest_id
