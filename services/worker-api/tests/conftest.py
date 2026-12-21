"""Pytest fixtures and Postgres session helpers for Supabase RLS and RPC tests.

Purpose:
    Run real SQL migrations (`001_initial_schema.sql`, `002_rpg_rpcs.sql`) against
    either `TEST_DATABASE_URL` or an ephemeral PGlite (in-memory WebAssembly Postgres)
    socket server, without requiring local Docker or a live Supabase project.

Processing:
    1. Boot PGlite via `pglite_bridge.mjs` (or reuse `TEST_DATABASE_URL`).
    2. Install minimal `auth` schema, `auth.uid()`, `auth.role()`, and role stubs.
    3. Apply all SQL files under `supabase/migrations/` in sorted order.
    4. Truncate tables between tests and toggle `ROLE` / JWT claims via `set_admin` and `set_jwt`.

Boundaries:
    `PGLiteSocketServer` multiplexes TCP connections onto one Postgres session, so callers
    must invoke `set_admin()` or `set_jwt()` before asserting privilege boundaries.
"""

from __future__ import annotations

import os
import subprocess
import uuid
from pathlib import Path
from typing import Iterator

import psycopg2
import psycopg2.extras
import pytest

ROOT_DIR = Path(__file__).resolve().parents[3]
MIGRATIONS_DIR = ROOT_DIR / "supabase" / "migrations"
BRIDGE_SCRIPT = Path(__file__).resolve().parent / "pglite_bridge.mjs"


def _bootstrap_supabase_stubs(conn: psycopg2.extensions.connection) -> None:
    """Create minimal Supabase auth/role/publication primitives for standalone Postgres tests."""
    with conn.cursor() as cur:
        cur.execute(
            """
            DO $$
            BEGIN
                IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
                    CREATE ROLE authenticated NOINHERIT NOLOGIN;
                END IF;
                IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
                    CREATE ROLE anon NOINHERIT NOLOGIN;
                END IF;
                IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
                    CREATE ROLE service_role NOINHERIT NOLOGIN BYPASSRLS;
                END IF;
            END
            $$;

            CREATE SCHEMA IF NOT EXISTS auth;

            CREATE TABLE IF NOT EXISTS auth.users (
                id uuid PRIMARY KEY,
                email text
            );

            CREATE OR REPLACE FUNCTION auth.uid()
            RETURNS uuid
            LANGUAGE sql
            STABLE
            AS $$
                SELECT NULLIF(current_setting('request.jwt.claim.sub', true), '')::uuid;
            $$;

            CREATE OR REPLACE FUNCTION auth.role()
            RETURNS text
            LANGUAGE sql
            STABLE
            AS $$
                SELECT NULLIF(current_setting('request.jwt.claim.role', true), '');
            $$;

            DO $$
            BEGIN
                IF NOT EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
                    CREATE PUBLICATION supabase_realtime;
                END IF;
            END
            $$;
            """
        )


def _apply_migrations(conn: psycopg2.extensions.connection) -> None:
    """Execute all migration SQL files in `supabase/migrations/` in filename order.

    Args:
        conn: Superuser/owner database connection with autocommit enabled.

    Raises:
        AssertionError: If no `*.sql` migration files exist in `MIGRATIONS_DIR`.
        psycopg2.Error: If any migration statement fails to execute.
    """
    migration_files = sorted(MIGRATIONS_DIR.glob("*.sql"))
    assert migration_files, f"No SQL migrations found in {MIGRATIONS_DIR}"
    with conn.cursor() as cur:
        for migration in migration_files:
            cur.execute(migration.read_text(encoding="utf-8"))


@pytest.fixture(scope="session")
def pg_dsn() -> Iterator[str]:
    """Provide a Postgres DSN from `TEST_DATABASE_URL` or a session-scoped PGlite subprocess.

    Yields:
        PostgreSQL connection URI ready for `psycopg2.connect`.

    Raises:
        RuntimeError: If `pglite_bridge.mjs` exits or fails to emit a `READY <dsn>` line.
    """
    external_dsn = os.environ.get("TEST_DATABASE_URL")
    if external_dsn:
        yield external_dsn
        return

    proc = subprocess.Popen(
        ["node", str(BRIDGE_SCRIPT)],
        cwd=str(ROOT_DIR),
        stdin=subprocess.PIPE,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        text=True,
    )
    assert proc.stdout is not None
    ready_line = proc.stdout.readline().strip()
    if not ready_line.startswith("READY "):
        stderr_output = proc.stderr.read() if proc.stderr else ""
        proc.kill()
        raise RuntimeError(f"Failed to start PGlite bridge: {ready_line!r}\n{stderr_output}")

    dsn = ready_line.split(" ", 1)[1]
    try:
        yield dsn
    finally:
        if proc.stdin:
            proc.stdin.close()
        try:
            proc.wait(timeout=5)
        except subprocess.TimeoutExpired:
            proc.kill()


@pytest.fixture(scope="session")
def migrated_db_dsn(pg_dsn: str) -> str:
    """Bootstrap Supabase auth stubs and apply all SQL migrations once per test session.

    Args:
        pg_dsn: Base PostgreSQL connection URI from `pg_dsn`.

    Returns:
        The same PostgreSQL connection URI after schema and RPCs are installed.
    """
    conn = psycopg2.connect(pg_dsn)
    conn.autocommit = True
    try:
        _bootstrap_supabase_stubs(conn)
        _apply_migrations(conn)
    finally:
        conn.close()
    return pg_dsn


@pytest.fixture()
def admin_conn(migrated_db_dsn: str) -> Iterator[psycopg2.extensions.connection]:
    """Yield a clean superuser connection after truncating all application and auth tables.

    Args:
        migrated_db_dsn: Migrated database DSN.

    Yields:
        Autocommit `psycopg2` connection with role reset to owner/superuser.
    """
    conn = psycopg2.connect(migrated_db_dsn)
    conn.autocommit = True
    try:
        with conn.cursor() as cur:
            cur.execute("RESET ROLE;")
            cur.execute(
                """
                TRUNCATE TABLE
                    question_attempts,
                    questions,
                    quests,
                    video_transcripts,
                    video_jobs,
                    study_roadmap,
                    boss_encounters,
                    user_profiles,
                    auth.users
                RESTART IDENTITY CASCADE;
                """
            )
        yield conn
    finally:
        try:
            with conn.cursor() as cur:
                cur.execute("RESET ROLE;")
        finally:
            conn.close()


@pytest.fixture()
def non_superuser_conn(migrated_db_dsn: str) -> Iterator[psycopg2.extensions.connection]:
    """Yield a separate autocommit connection used to impersonate `authenticated` JWT callers.

    Args:
        migrated_db_dsn: Migrated database DSN.

    Yields:
        Autocommit `psycopg2` connection whose role is reset on teardown.
    """
    conn = psycopg2.connect(migrated_db_dsn)
    conn.autocommit = True
    try:
        yield conn
    finally:
        try:
            with conn.cursor() as cur:
                cur.execute("RESET ROLE;")
        finally:
            conn.close()


def set_admin(conn: psycopg2.extensions.connection) -> None:
    """Restore superuser/owner role and clear simulated JWT claims.

    Needed because `PGLiteSocketServer` multiplexes TCP clients onto one session,
    so a prior `SET ROLE authenticated` can carry over across connections.

    Args:
        conn: Active `psycopg2` connection.
    """
    with conn.cursor() as cur:
        cur.execute("RESET ROLE;")
        cur.execute("SELECT set_config('request.jwt.claim.sub', '', false);")
        cur.execute("SELECT set_config('request.jwt.claim.role', '', false);")


def set_jwt(conn: psycopg2.extensions.connection, user_id: str | uuid.UUID) -> None:
    """Simulate a Supabase `authenticated` JWT session for the given user UUID.

    Args:
        conn: Active `psycopg2` connection.
        user_id: UUID string or `uuid.UUID` assigned to `request.jwt.claim.sub`.
    """
    with conn.cursor() as cur:
        cur.execute("RESET ROLE;")
        cur.execute("SELECT set_config('request.jwt.claim.sub', %s, false);", (str(user_id),))
        cur.execute("SELECT set_config('request.jwt.claim.role', 'authenticated', false);")
        cur.execute("SET ROLE authenticated;")
