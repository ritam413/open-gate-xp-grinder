"""Direct PostgreSQL job repository using `FOR UPDATE SKIP LOCKED`.

Purpose:
    Persist `video_jobs`, `video_transcripts`, `quests`, `questions`, and
    `study_roadmap` rows using Postgres row locks (`FOR UPDATE SKIP LOCKED`,
    which skips rows locked by other workers so queued jobs never run twice).
"""

from __future__ import annotations

import json
import uuid
from typing import Any

import psycopg2
import psycopg2.extras

from app.jobs import pg_queries as sql


def _normalize_row(row: dict[str, Any] | None) -> dict[str, Any] | None:
    if not row:
        return None
    # psycopg2 returns `uuid.UUID` objects, whereas route/auth layers expect plain strings.
    return {k: (str(v) if isinstance(v, uuid.UUID) else v) for k, v in row.items()}


class PostgresJobStore:
    """Synchronous Postgres job store (offloaded to threads in `store.py`)."""
    def __init__(self, dsn: str) -> None:
        self.dsn = dsn

    def _conn(self) -> psycopg2.extensions.connection:
        conn = psycopg2.connect(self.dsn)
        conn.autocommit = False
        return conn

    def create_job_sync(
        self, *, user_id: str, source_type: str, source_uri: str | None, url_hash: str | None,
        subject: str, roadmap_id: str | None = None, status: str = "queued", progress: int = 0,
    ) -> str:
        """Insert a `video_jobs` row and mark any linked roadmap queued."""
        job_id = str(uuid.uuid4())
        with self._conn() as conn, conn.cursor() as cur:
            cur.execute(sql.INSERT_VIDEO_JOB, (job_id, user_id, roadmap_id, source_type, source_uri, url_hash, subject, status, progress))
            if roadmap_id:
                cur.execute("UPDATE study_roadmap SET status = 'queued', updated_at = now() WHERE id = %s AND user_id = %s;", (roadmap_id, user_id))
        return job_id

    def get_job_sync(self, job_id: str) -> dict[str, Any] | None:
        """Fetch a `video_jobs` row by ID, or `None` if absent."""
        with self._conn() as conn, conn.cursor(cursor_factory=psycopg2.extras.RealDictCursor) as cur:
            cur.execute("SELECT * FROM video_jobs WHERE id = %s;", (job_id,))
            return _normalize_row(cur.fetchone())

    def get_transcript_sync(self, job_id: str) -> dict[str, Any] | None:
        """Fetch stored `video_transcripts` row for `job_id`, if any."""
        with self._conn() as conn, conn.cursor(cursor_factory=psycopg2.extras.RealDictCursor) as cur:
            cur.execute("SELECT * FROM video_transcripts WHERE job_id = %s;", (job_id,))
            return _normalize_row(cur.fetchone())

    def save_transcript_sync(self, *, job_id: str, user_id: str, transcript_md: str, segments_json: list[dict[str, Any]]) -> None:
        """Upsert `video_transcripts` outside Supabase Realtime-published tables."""
        with self._conn() as conn, conn.cursor() as cur:
            cur.execute(sql.UPSERT_TRANSCRIPT, (job_id, user_id, transcript_md, json.dumps(segments_json)))

    def update_job_sync(self, job_id: str, **fields: Any) -> None:
        """Update status, progress, or error fields on `video_jobs`."""
        if not fields:
            return
        cols = ", ".join(f"{k} = %s" for k in fields)
        with self._conn() as conn, conn.cursor() as cur:
            cur.execute(f"UPDATE video_jobs SET {cols}, updated_at = now() WHERE id = %s;", [*fields.values(), job_id])

    def touch_heartbeat_sync(self, job_id: str) -> None:
        """Refresh `heartbeat_at` so the startup reaper knows this job is alive."""
        with self._conn() as conn, conn.cursor() as cur:
            cur.execute("UPDATE video_jobs SET heartbeat_at = now(), updated_at = now() WHERE id = %s;", (job_id,))

    def claim_next_job_sync(self) -> dict[str, Any] | None:
        """Atomically claim the oldest queued job via `FOR UPDATE SKIP LOCKED`."""
        with self._conn() as conn, conn.cursor(cursor_factory=psycopg2.extras.RealDictCursor) as cur:
            cur.execute(sql.CLAIM_NEXT_JOB)
            row = _normalize_row(cur.fetchone())
            if not row:
                return None
            # Skip transcription when Colab or a prior run already stored `video_transcripts`.
            next_status = "generating" if row["has_transcript"] else "transcribing"
            cur.execute("UPDATE video_jobs SET status = %s, heartbeat_at = now(), updated_at = now() WHERE id = %s;", (next_status, row["id"]))
            row["status"] = next_status
            return row

    def reap_stale_jobs_sync(self, stale_seconds: int = 60) -> int:
        """Mark active jobs with expired heartbeats (>60s) as failed."""
        with self._conn() as conn, conn.cursor() as cur:
            cur.execute(sql.REAP_STALE_JOBS, (stale_seconds,))
            rows = cur.fetchall()
            for (roadmap_id,) in rows:
                if roadmap_id:
                    cur.execute("UPDATE study_roadmap SET status = 'failed', updated_at = now() WHERE id = %s;", (roadmap_id,))
            return len(rows)

    def save_quest_and_questions_sync(
        self, *, job_id: str, user_id: str, title: str, attribute: str, questions: list[dict[str, Any]], roadmap_id: str | None = None
    ) -> str:
        """Insert generated quest plus child questions and mark linked roadmap ready."""
        quest_id = str(uuid.uuid4())
        with self._conn() as conn, conn.cursor() as cur:
            # Minimum 50 XP ensures short 1-2 question quests still award meaningful progress.
            cur.execute(sql.INSERT_QUEST, (quest_id, user_id, job_id, title, attribute, max(50, len(questions) * 20)))
            for q in questions:
                opts = json.dumps(q["options_json"]) if q.get("options_json") is not None else None
                cur.execute(sql.INSERT_QUESTION, (
                    quest_id, user_id, q["question_type"], q["prompt_md"], opts, q.get("diagram_mermaid"),
                    q["solution_md"], q.get("expected_answer"), q.get("tolerance", 0.01),
                    q.get("source_timestamp_sec", 0), q.get("difficulty", "gate_medium"),
                ))
            if roadmap_id:
                cur.execute("UPDATE study_roadmap SET status = 'ready', updated_at = now() WHERE id = %s;", (roadmap_id,))
        return quest_id
