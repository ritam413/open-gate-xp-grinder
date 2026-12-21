"""Integration and API tests for Stage 4 job runner, Postgres SKIP LOCKED store, and routes.

Purpose:
    Verify Colab transcript ingest (`POST /api/v1/transcripts/ingest`),
    video ingest SSRF/path rejection (`POST /api/v1/videos/ingest`), job
    cancellation/regeneration, SSE streaming (`GET /api/v1/jobs/{id}/stream`),
    PYQ seeding (`POST /api/v1/pyqs/seed`), and real-Postgres `FOR UPDATE SKIP LOCKED`
    claiming + stale-job reaping (>60s heartbeat).
"""

from __future__ import annotations

import uuid
from datetime import datetime, timedelta, timezone
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import AsyncMock, patch

import pytest
from cryptography.hazmat.primitives.asymmetric import ec
from fastapi.testclient import TestClient
import jwt

from app.config import Settings
from app.jobs.pg_store import PostgresJobStore
from app.jobs.runner import JobRunner
from app.main import create_app
from app.pipeline.question_gen import GeneratedQuestion


def _make_auth_header(sub: str) -> tuple[str, object]:
    """Sign an ES256 Supabase test JWT and return `(Authorization, public_key)`."""
    priv = ec.generate_private_key(ec.SECP256R1())
    now = datetime.now(timezone.utc)
    token = jwt.encode(
        {
            "sub": sub,
            "aud": "authenticated",
            "role": "authenticated",
            "iat": int(now.timestamp()),
            "exp": int((now + timedelta(hours=1)).timestamp()),
        },
        priv,
        algorithm="ES256",
        headers={"kid": "k1"},
    )
    return f"Bearer {token}", priv.public_key()


def test_postgres_store_skip_locked_and_stale_reaper(
    migrated_db_dsn: str, admin_conn: object
) -> None:
    """Real Postgres `PostgresJobStore` claims queued jobs via SKIP LOCKED and reaps stale ones."""
    user_id = str(uuid.uuid4())
    with admin_conn.cursor() as cur:  # type: ignore[attr-defined]
        cur.execute("INSERT INTO auth.users (id, email) VALUES (%s, %s);", (user_id, "runner@gate.test"))

    store = PostgresJobStore(migrated_db_dsn)
    queued_id = store.create_job_sync(
        user_id=user_id,
        source_type="colab_transcript",
        source_uri="colab://lec1",
        url_hash="hash1",
        subject="Theory of Computation",
        status="queued",
        progress=55,
    )
    store.save_transcript_sync(
        job_id=queued_id,
        user_id=user_id,
        transcript_md="[00:10] DFA states",
        segments_json=[{"start": 10.0, "end": 20.0, "text": "DFA states"}],
    )
    stale_id = store.create_job_sync(
        user_id=user_id,
        source_type="local",
        source_uri="/tmp/stale.mp4",
        url_hash="hash2",
        subject="Operating Systems",
        status="transcribing",
        progress=20,
    )
    with admin_conn.cursor() as cur:  # type: ignore[attr-defined]
        cur.execute(
            "UPDATE video_jobs SET heartbeat_at = now() - interval '120 seconds' WHERE id = %s;",
            (stale_id,),
        )

    reaped = store.reap_stale_jobs_sync(stale_seconds=60)
    assert reaped == 1
    assert store.get_job_sync(stale_id)["status"] == "failed"

    claimed = store.claim_next_job_sync()
    assert claimed is not None
    assert claimed["id"] == queued_id
    assert claimed["status"] == "generating"
    assert store.claim_next_job_sync() is None


def test_transcript_ingest_sse_stream_and_cancel_routes(
    migrated_db_dsn: str, admin_conn: object, tmp_path: Path
) -> None:
    """Transcript ingest saves transcript, runs question gen, streams SSE, and supports cancel/regenerate."""
    user_id = str(uuid.uuid4())
    with admin_conn.cursor() as cur:  # type: ignore[attr-defined]
        cur.execute("INSERT INTO auth.users (id, email) VALUES (%s, %s);", (user_id, "api@gate.test"))

    auth_header, pub_key = _make_auth_header(user_id)
    settings = Settings(
        supabase_url="https://example.supabase.co",
        database_url=migrated_db_dsn,
        allowed_lecture_dirs=[str(tmp_path)],
        allowed_pyq_dirs=[str(tmp_path)],
    )
    app = create_app(settings)
    mock_jwks = SimpleNamespace(get_signing_key_from_jwt=lambda _t: SimpleNamespace(key=pub_key))

    sample_q = GeneratedQuestion(
        question_type="nat",
        prompt_md="Compute minimal DFA states for strings ending in ab.",
        solution_md="3 equivalence classes => 3 states.",
        expected_answer="3",
        source_timestamp_sec=125,
    )

    with (
        patch("app.auth.supabase_jwt.get_jwks_client", return_value=mock_jwks),
        patch("app.jobs.runner.generate_questions_for_transcript", new=AsyncMock(return_value=("nb_toc", [sample_q]))),
    ):
        with TestClient(app) as client:
            bad = client.post(
                "/api/v1/videos/ingest",
                headers={"Authorization": auth_header},
                json={
                    "source_type": "local",
                    "source_uri": r"\\evil\share\video.mp4",
                    "subject": "Operating Systems",
                    "title": "Bad UNC",
                },
            )
            assert bad.status_code == 400

            ingest = client.post(
                "/api/v1/transcripts/ingest",
                headers={"Authorization": auth_header},
                json={
                    "subject": "Theory of Computation",
                    "title": "DFA Minimization",
                    "detected_language": "hi",
                    "segments_json": [{"start": 10.0, "end": 25.0, "text": "Aaj DFA minimization dekhenge."}],
                },
            )
            assert ingest.status_code == 202
            job_id = ingest.json()["job_id"]

            stream_res = client.get(
                f"/api/v1/jobs/{job_id}/stream",
                headers={"Authorization": auth_header},
            )
            assert stream_res.status_code == 200
            assert "completed" in stream_res.text

            regen = client.post(
                f"/api/v1/jobs/{job_id}/regenerate",
                headers={"Authorization": auth_header},
            )
            assert regen.status_code == 202

            cancelled = client.delete(
                f"/api/v1/jobs/{job_id}",
                headers={"Authorization": auth_header},
            )
            assert cancelled.status_code == 200
            assert cancelled.json()["status"] == "cancelled"


def test_video_upload_and_pyq_seed_routes(
    migrated_db_dsn: str, admin_conn: object, tmp_path: Path
) -> None:
    """Multipart upload creates staged file + job; `/pyqs/seed` checks allowlist and runs seeder."""
    user_id = str(uuid.uuid4())
    with admin_conn.cursor() as cur:  # type: ignore[attr-defined]
        cur.execute("INSERT INTO auth.users (id, email) VALUES (%s, %s);", (user_id, "pyq@gate.test"))

    auth_header, pub_key = _make_auth_header(user_id)
    settings = Settings(
        supabase_url="https://example.supabase.co",
        database_url=migrated_db_dsn,
        allowed_lecture_dirs=[str(tmp_path)],
        allowed_pyq_dirs=[str(tmp_path)],
        upload_dir=str(tmp_path / "uploads"),
    )
    app = create_app(settings)
    mock_jwks = SimpleNamespace(get_signing_key_from_jwt=lambda _t: SimpleNamespace(key=pub_key))
    from app.pipeline.pyq_seeder import SeedSummary

    fake_summary = SeedSummary(files_scanned=3, sources_uploaded=6, subjects_seeded=("Algorithms", "Operating Systems"))

    with (
        patch("app.auth.supabase_jwt.get_jwks_client", return_value=mock_jwks),
        patch("app.jobs.runner.transcribe_source") as mock_transcribe,
        patch("app.jobs.runner.generate_questions_for_transcript", new=AsyncMock(return_value=("nb_os", []))),
        patch("app.routers.pyqs.seed_pyq_directory", new=AsyncMock(return_value=fake_summary)),
    ):
        from app.pipeline.transcriber import TranscriptResult

        mock_transcribe.return_value = TranscriptResult("en", "[00:00] Paging", [{"start": 0.0, "end": 5.0, "text": "Paging"}])
        with TestClient(app) as client:
            bad_ext = client.post(
                "/api/v1/videos/upload",
                headers={"Authorization": auth_header},
                data={"subject": "Operating Systems"},
                files={"file": ("payload.exe", b"mz", "application/octet-stream")},
            )
            assert bad_ext.status_code == 400

            ok_up = client.post(
                "/api/v1/videos/upload",
                headers={"Authorization": auth_header},
                data={"subject": "Operating Systems"},
                files={"file": ("lecture.mp4", b"video-bytes", "video/mp4")},
            )
            assert ok_up.status_code == 202
            assert ok_up.json()["status"] == "queued"

            seed = client.post(
                "/api/v1/pyqs/seed",
                headers={"Authorization": auth_header},
                json={"pyq_dir": str(tmp_path)},
            )
            assert seed.status_code == 200
            assert seed.json()["files_scanned"] == 3
