"""Integration tests for Stage 2 Supabase schema, SELECT-only RLS, and RPG RPCs.

Purpose:
    Verify that Postgres enforces row isolation, anti-farm idempotency and cooldowns,
    SM-2 (SuperMemo-2 spaced repetition) updates, quest completion healing, lazy streak
    penalties, pen-and-paper question constraints, and Realtime publication filtering.

Boundaries:
    Requires `node` on PATH (for PGlite) unless `TEST_DATABASE_URL` points to Postgres.
"""

from __future__ import annotations

import uuid
from datetime import datetime, timedelta, timezone

import psycopg2
import psycopg2.errors
import pytest

from conftest import set_admin, set_jwt


def _seed_auth_user(admin_conn: psycopg2.extensions.connection, email: str) -> str:
    """Insert a synthetic `auth.users` row as admin and return its generated UUID string.

    Args:
        admin_conn: Superuser database connection.
        email: Email address stored on the test auth user.

    Returns:
        Stringified UUID primary key of the inserted user.
    """
    set_admin(admin_conn)
    user_id = str(uuid.uuid4())
    with admin_conn.cursor() as cur:
        cur.execute(
            "INSERT INTO auth.users (id, email) VALUES (%s, %s);",
            (user_id, email),
        )
    return user_id


def _seed_quest_with_questions(
    admin_conn: psycopg2.extensions.connection,
    user_id: str,
    *,
    attribute: str = "Mind",
    xp_reward: int = 50,
    question_count: int = 1,
) -> tuple[str, list[str]]:
    """Insert a pending quest and `question_count` NAT questions for a test user.

    Args:
        admin_conn: Superuser database connection.
        user_id: Owner UUID matching `auth.users.id`.
        attribute: Forge attribute (`'Mind'`, `'Craft'`, or `'Discipline'`).
        xp_reward: Base quest XP reward (must be > 0).
        question_count: Number of child NAT questions to create.

    Returns:
        Tuple of `(quest_id, question_ids)` as UUID strings.
    """
    set_admin(admin_conn)
    quest_id = str(uuid.uuid4())
    question_ids: list[str] = []
    with admin_conn.cursor() as cur:
        cur.execute(
            """
            INSERT INTO quests (id, user_id, title, attribute, status, xp_reward)
            VALUES (%s, %s, %s, %s, 'pending', %s);
            """,
            (quest_id, user_id, "TOC Pumping Lemma Quest", attribute, xp_reward),
        )
        for idx in range(question_count):
            q_id = str(uuid.uuid4())
            question_ids.append(q_id)
            cur.execute(
                """
                INSERT INTO questions (
                    id, quest_id, user_id, question_type, prompt_md, solution_md,
                    expected_answer, tolerance, source_timestamp_sec, difficulty
                )
                VALUES (%s, %s, %s, 'nat', %s, %s, '42', 0.01, %s, 'gate_medium');
                """,
                (
                    q_id,
                    quest_id,
                    user_id,
                    f"Compute minimal DFA states #{idx + 1}",
                    "Step-by-step Myhill-Nerode equivalence classes = 42.",
                    300 + idx * 60,
                ),
            )
    return quest_id, question_ids


def test_rls_blocks_direct_writes_and_isolates_users(
    admin_conn: psycopg2.extensions.connection,
    non_superuser_conn: psycopg2.extensions.connection,
) -> None:
    """Verify `authenticated` cannot UPDATE/INSERT tables directly and only SELECTs own rows."""
    user_a = _seed_auth_user(admin_conn, "a@gate.test")
    user_b = _seed_auth_user(admin_conn, "b@gate.test")

    set_jwt(non_superuser_conn, user_a)
    with non_superuser_conn.cursor() as cur:
        cur.execute("SELECT ensure_user_profile('Asia/Kolkata');")

    set_jwt(non_superuser_conn, user_b)
    with non_superuser_conn.cursor() as cur:
        cur.execute("SELECT ensure_user_profile('UTC');")

    _seed_quest_with_questions(admin_conn, user_a, attribute="Mind", question_count=1)
    _seed_quest_with_questions(admin_conn, user_b, attribute="Craft", question_count=1)

    # User A cannot directly mutate RPG state or attempts.
    set_jwt(non_superuser_conn, user_a)
    with non_superuser_conn.cursor() as cur:
        with pytest.raises(psycopg2.errors.InsufficientPrivilege):
            cur.execute("UPDATE user_profiles SET total_xp = 999999;")
        with pytest.raises(psycopg2.errors.InsufficientPrivilege):
            cur.execute("UPDATE boss_encounters SET hp_remaining = 0;")
        with pytest.raises(psycopg2.errors.InsufficientPrivilege):
            cur.execute(
                """
                INSERT INTO question_attempts (question_id, user_id, client_mutation_id, rating)
                VALUES (%s, %s, %s, 'easy');
                """,
                (str(uuid.uuid4()), user_a, str(uuid.uuid4())),
            )

        # SELECT-only RLS isolates rows to auth.uid().
        cur.execute("SELECT user_id::text FROM user_profiles;")
        assert cur.fetchall() == [(user_a,)]

        cur.execute("SELECT attribute FROM quests;")
        assert cur.fetchall() == [("Mind",)]


def test_client_cannot_farm_xp_via_replay_or_cooldown(
    admin_conn: psycopg2.extensions.connection,
    non_superuser_conn: psycopg2.extensions.connection,
) -> None:
    """Verify `client_mutation_id` idempotency and `next_review_at` cooldown block duplicate XP farming."""
    user_a = _seed_auth_user(admin_conn, "farmer@gate.test")
    set_jwt(non_superuser_conn, user_a)
    with non_superuser_conn.cursor() as cur:
        cur.execute("SELECT ensure_user_profile('Asia/Kolkata');")

    # Give quest 2 questions so quest completion bonus does not trigger on q1 alone.
    _, q_ids = _seed_quest_with_questions(admin_conn, user_a, attribute="Mind", xp_reward=50, question_count=2)
    q1 = q_ids[0]

    # Force boss weak_attribute to Mind so weakness hit (1.5x) is deterministic.
    set_admin(admin_conn)
    with admin_conn.cursor() as cur:
        cur.execute("UPDATE boss_encounters SET weak_attribute = 'Mind' WHERE user_id = %s;", (user_a,))

    m1 = str(uuid.uuid4())
    m2 = str(uuid.uuid4())

    set_jwt(non_superuser_conn, user_a)
    with non_superuser_conn.cursor() as cur:
        cur.execute("SELECT award_attempt_xp(%s, %s, 'easy', 90, NULL);", (q1, m1))
        r1 = cur.fetchone()[0]
        assert r1["xp_awarded"] == 66  # (50 * 1.0 + 10) * 1.1
        assert r1["boss_damage"] == 56  # round(25 * 1.5 * 1.5)
        assert r1["idempotent"] is False
        assert r1["cooldown_active"] is False

        # Replaying the exact same client_mutation_id is idempotent and awards 0 additional XP.
        cur.execute("SELECT award_attempt_xp(%s, %s, 'easy', 90, NULL);", (q1, m1))
        r1_replay = cur.fetchone()[0]
        assert r1_replay["idempotent"] is True

        # Submitting a brand-new mutation id before next_review_at yields 0 XP (cooldown guard).
        cur.execute("SELECT award_attempt_xp(%s, %s, 'easy', 90, NULL);", (q1, m2))
        r2 = cur.fetchone()[0]
        assert r2["xp_awarded"] == 0
        assert r2["boss_damage"] == 0
        assert r2["cooldown_active"] is True

        cur.execute("SELECT total_xp, combo_count FROM user_profiles WHERE user_id = %s;", (user_a,))
        total_xp, combo_count = cur.fetchone()
        assert total_xp == 66
        assert combo_count == 1


def test_failed_rating_resets_combo_and_requeues_with_cooldown(
    admin_conn: psycopg2.extensions.connection,
    non_superuser_conn: psycopg2.extensions.connection,
) -> None:
    """Verify `'failed'` rating awards 0 XP, resets combo to 0, and re-queues with a 10m cooldown."""
    user_a = _seed_auth_user(admin_conn, "combo@gate.test")
    set_jwt(non_superuser_conn, user_a)
    with non_superuser_conn.cursor() as cur:
        cur.execute("SELECT ensure_user_profile('Asia/Kolkata');")

    _, q_ids = _seed_quest_with_questions(admin_conn, user_a, attribute="Craft", xp_reward=50, question_count=2)

    set_jwt(non_superuser_conn, user_a)
    with non_superuser_conn.cursor() as cur:
        cur.execute("SELECT award_attempt_xp(%s, %s, 'hard', 30, NULL);", (q_ids[0], str(uuid.uuid4())))
        r_ok = cur.fetchone()[0]
        assert r_ok["combo_count"] == 1
        assert r_ok["xp_awarded"] > 0

        cur.execute("SELECT award_attempt_xp(%s, %s, 'failed', 45, 'Formula');", (q_ids[1], str(uuid.uuid4())))
        r_fail = cur.fetchone()[0]
        assert r_fail["xp_awarded"] == 0
        assert r_fail["boss_damage"] == 0
        assert r_fail["combo_count"] == 0

        cur.execute(
            "SELECT anki_repetitions, anki_interval_days, anki_ease, next_review_at > now() FROM questions WHERE id = %s;",
            (q_ids[1],),
        )
        reps, interval_days, ease, in_future = cur.fetchone()
        assert reps == 0
        assert interval_days == 0
        assert ease >= 1.3
        assert in_future is True


def test_quest_completion_heals_hp_and_updates_level_rank(
    admin_conn: psycopg2.extensions.connection,
    non_superuser_conn: psycopg2.extensions.connection,
) -> None:
    """Verify finishing the last question in a quest grants bonus XP, +5 HP, and updates level/rank."""
    user_a = _seed_auth_user(admin_conn, "hero@gate.test")
    set_jwt(non_superuser_conn, user_a)
    with non_superuser_conn.cursor() as cur:
        cur.execute("SELECT ensure_user_profile('Asia/Kolkata');")

    # Pre-seed user near Level 5 (2500 XP) and damaged HP (80/100).
    set_admin(admin_conn)
    with admin_conn.cursor() as cur:
        cur.execute(
            "UPDATE user_profiles SET total_xp = 2450, hp = 80 WHERE user_id = %s;",
            (user_a,),
        )

    quest_id, q_ids = _seed_quest_with_questions(admin_conn, user_a, attribute="Discipline", xp_reward=50, question_count=2)

    set_jwt(non_superuser_conn, user_a)
    with non_superuser_conn.cursor() as cur:
        cur.execute("SELECT award_attempt_xp(%s, %s, 'easy', 60, NULL);", (q_ids[0], str(uuid.uuid4())))
        r1 = cur.fetchone()[0]
        assert r1["quest_completed"] is False

        cur.execute("SELECT award_attempt_xp(%s, %s, 'easy', 60, NULL);", (q_ids[1], str(uuid.uuid4())))
        r2 = cur.fetchone()[0]
        assert r2["quest_completed"] is True
        assert r2["quest_bonus_xp"] == 50
        assert r2["hp"] == 85
        assert r2["level"] >= 5
        assert r2["rank_title"] == "Apprentice"

        cur.execute("SELECT status FROM quests WHERE id = %s;", (quest_id,))
        assert cur.fetchone()[0] == "completed"


def test_sync_daily_streak_penalizes_missed_day_and_consumes_freeze(
    admin_conn: psycopg2.extensions.connection,
    non_superuser_conn: psycopg2.extensions.connection,
) -> None:
    """Verify lazy streak sync charges -20 HP once per missed day or consumes 1 streak freeze."""
    user_penalty = _seed_auth_user(admin_conn, "missed@gate.test")
    user_freeze = _seed_auth_user(admin_conn, "frozen@gate.test")

    for uid in (user_penalty, user_freeze):
        set_jwt(non_superuser_conn, uid)
        with non_superuser_conn.cursor() as cur:
            cur.execute("SELECT ensure_user_profile('Asia/Kolkata');")

    two_days_ago = (datetime.now(timezone(timedelta(hours=5, minutes=30))) - timedelta(days=2)).date()

    set_admin(admin_conn)
    with admin_conn.cursor() as cur:
        cur.execute(
            """
            UPDATE user_profiles
            SET streak_days = 5, hp = 100, streak_freezes = 0, last_active_date = %s, last_penalty_date = NULL
            WHERE user_id = %s;
            """,
            (two_days_ago, user_penalty),
        )
        cur.execute(
            """
            UPDATE user_profiles
            SET streak_days = 5, hp = 100, streak_freezes = 1, last_active_date = %s, last_penalty_date = NULL
            WHERE user_id = %s;
            """,
            (two_days_ago, user_freeze),
        )

    # Missed day with 0 freezes -> -20 HP, streak = 0, idempotent on same day.
    set_jwt(non_superuser_conn, user_penalty)
    with non_superuser_conn.cursor() as cur:
        cur.execute("SELECT sync_daily_streak();")
        res1 = cur.fetchone()[0]
        assert res1["status"] == "penalized"
        assert res1["hp"] == 80
        assert res1["streak_days"] == 0

        cur.execute("SELECT sync_daily_streak();")
        res2 = cur.fetchone()[0]
        assert res2["status"] == "ok"
        assert res2["hp"] == 80

    # Missed day with 1 freeze -> consumes freeze, preserves streak and HP.
    set_jwt(non_superuser_conn, user_freeze)
    with non_superuser_conn.cursor() as cur:
        cur.execute("SELECT sync_daily_streak();")
        res_f = cur.fetchone()[0]
        assert res_f["status"] == "freeze_consumed"
        assert res_f["hp"] == 100
        assert res_f["streak_days"] == 5
        assert res_f["streak_freezes"] == 0


def test_schema_enforces_question_types_indexes_and_realtime_split(
    admin_conn: psycopg2.extensions.connection,
    non_superuser_conn: psycopg2.extensions.connection,
) -> None:
    """Verify question type CHECK constraints, MCQ options check, composite indexes, and Realtime split."""
    user_a = _seed_auth_user(admin_conn, "schema@gate.test")
    set_jwt(non_superuser_conn, user_a)
    with non_superuser_conn.cursor() as cur:
        cur.execute("SELECT ensure_user_profile('Asia/Kolkata');")

    quest_id, _ = _seed_quest_with_questions(admin_conn, user_a, question_count=1)

    with admin_conn.cursor() as cur:
        # Unsupported question types remain blocked.
        with pytest.raises(psycopg2.errors.CheckViolation):
            cur.execute(
                """
                INSERT INTO questions (quest_id, user_id, question_type, prompt_md, solution_md)
                VALUES (%s, %s, 'trivia', 'Pick A', 'A');
                """,
                (quest_id, user_a),
            )

        # Solve-required MCQ must supply options_json array.
        with pytest.raises(psycopg2.errors.CheckViolation):
            cur.execute(
                """
                INSERT INTO questions (quest_id, user_id, question_type, prompt_md, solution_md)
                VALUES (%s, %s, 'mcq', 'Trace DFA state transitions', 'State q2');
                """,
                (quest_id, user_a),
            )

        # Solve-required MCQ with options_json and Mermaid diagram inserts cleanly.
        mcq_id = str(uuid.uuid4())
        cur.execute(
            """
            INSERT INTO questions (
                id, quest_id, user_id, question_type, prompt_md,
                options_json, diagram_mermaid, solution_md, expected_answer
            )
            VALUES (
                %s, %s, %s, 'mcq', 'How many strings of length 3 reach accepting state q2?',
                '["1", "2", "3", "4"]'::jsonb,
                'stateDiagram-v2\n    [*] --> q0\n    q0 --> q1: a\n    q1 --> q2: b',
                'Trace paths of length 3 -> 2 valid strings.',
                '2'
            );
            """,
            (mcq_id, quest_id, user_a),
        )

        cur.execute(
            """
            SELECT indexname FROM pg_indexes
            WHERE schemaname = 'public'
              AND tablename IN ('questions', 'quests');
            """
        )
        index_names = {row[0] for row in cur.fetchall()}
        assert "idx_questions_user_next_review" in index_names
        assert "idx_quests_user_due_status" in index_names

        cur.execute(
            """
            SELECT tablename FROM pg_publication_tables
            WHERE pubname = 'supabase_realtime';
            """
        )
        rt_tables = {row[0] for row in cur.fetchall()}
        assert {"video_jobs", "study_roadmap", "boss_encounters"}.issubset(rt_tables)
        assert "video_transcripts" not in rt_tables

    # Solve-required MCQ also works end-to-end with award_attempt_xp.
    set_jwt(non_superuser_conn, user_a)
    with non_superuser_conn.cursor() as cur:
        cur.execute("SELECT award_attempt_xp(%s, %s, 'easy', 45, NULL);", (mcq_id, str(uuid.uuid4())))
        res = cur.fetchone()[0]
        assert res["xp_awarded"] > 0
