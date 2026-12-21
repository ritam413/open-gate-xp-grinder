-- Stage 2: Initial Supabase Postgres Schema & SELECT-Only RLS (Row-Level Security, per-row Postgres access policies)
-- Compatible with Supabase Cloud Postgres and standalone PostgreSQL 15+.
--
-- Security model:
--   Authenticated clients can only SELECT rows where auth.uid() = user_id.
--   All writes go through SECURITY DEFINER RPCs (002_rpg_rpcs.sql) or the backend service_role.

-- Stores per-user RPG state, timezone-aware streak anchors, and attribute XP totals.
-- `last_active_date` / `last_penalty_date` let sync_daily_streak() charge missed days lazily without a cron job.
CREATE TABLE IF NOT EXISTS user_profiles (
    user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    iana_timezone text NOT NULL DEFAULT 'Asia/Kolkata',
    last_active_date date,
    last_penalty_date date,
    total_xp integer NOT NULL DEFAULT 0 CHECK (total_xp >= 0),
    level integer NOT NULL DEFAULT 1 CHECK (level >= 1),
    rank_title text NOT NULL DEFAULT 'Initiate',
    combo_count integer NOT NULL DEFAULT 0 CHECK (combo_count >= 0),
    last_combo_at timestamptz,
    hp integer NOT NULL DEFAULT 100 CHECK (hp >= 0),
    max_hp integer NOT NULL DEFAULT 100 CHECK (max_hp > 0),
    streak_days integer NOT NULL DEFAULT 0 CHECK (streak_days >= 0),
    streak_freezes integer NOT NULL DEFAULT 0 CHECK (streak_freezes >= 0),
    attributes jsonb NOT NULL DEFAULT '{"Mind": 0, "Craft": 0, "Discipline": 0}'::jsonb,
    worker_base_url text,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

-- Night-before study schedule entries queued from YouTube, local files, uploads, or Colab transcripts.
CREATE TABLE IF NOT EXISTS study_roadmap (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    target_date date NOT NULL,
    subject text NOT NULL,
    title text NOT NULL,
    source_type text NOT NULL CHECK (source_type IN ('youtube', 'local', 'upload', 'colab_transcript')),
    source_uri text,
    status text NOT NULL DEFAULT 'planned' CHECK (status IN ('planned', 'queued', 'processing', 'ready', 'completed', 'failed')),
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

-- Tracks background transcription and question-generation progress for each lecture source.
-- `roadmap_id` is UNIQUE so each roadmap entry spawns at most one job, while SET NULL keeps history if unlinked.
CREATE TABLE IF NOT EXISTS video_jobs (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    roadmap_id uuid UNIQUE REFERENCES study_roadmap(id) ON DELETE SET NULL,
    source_type text NOT NULL CHECK (source_type IN ('youtube', 'local', 'upload', 'colab_transcript')),
    source_uri text,
    url_hash text,
    subject text NOT NULL,
    status text NOT NULL DEFAULT 'queued' CHECK (status IN ('queued', 'transcribing', 'generating', 'completed', 'failed', 'cancelled')),
    progress integer NOT NULL DEFAULT 0 CHECK (progress >= 0 AND progress <= 100),
    detected_language text,
    open_notebook_id text,
    heartbeat_at timestamptz,
    error_message text,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

-- Kept separate from video_jobs so Supabase Realtime (WebSocket row change stream) never broadcasts large transcript blobs.
CREATE TABLE IF NOT EXISTS video_transcripts (
    job_id uuid PRIMARY KEY REFERENCES video_jobs(id) ON DELETE CASCADE,
    user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    transcript_md text NOT NULL DEFAULT '',
    segments_json jsonb NOT NULL DEFAULT '[]'::jsonb,
    created_at timestamptz NOT NULL DEFAULT now()
);

-- Daily or lecture-derived problem sets tagged with one Forge attribute (Mind, Craft, or Discipline).
CREATE TABLE IF NOT EXISTS quests (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    video_job_id uuid REFERENCES video_jobs(id) ON DELETE SET NULL,
    title text NOT NULL,
    attribute text NOT NULL CHECK (attribute IN ('Mind', 'Craft', 'Discipline')),
    status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'in_progress', 'completed')),
    xp_reward integer NOT NULL DEFAULT 50 CHECK (xp_reward > 0),
    due_date date NOT NULL DEFAULT CURRENT_DATE,
    completed_at timestamptz,
    created_at timestamptz NOT NULL DEFAULT now()
);

-- Pen-and-paper GATE questions (no trivia-only types) plus SM-2 (SuperMemo-2 spaced repetition) scheduling fields.
CREATE TABLE IF NOT EXISTS questions (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    quest_id uuid NOT NULL REFERENCES quests(id) ON DELETE CASCADE,
    user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    question_type text NOT NULL CHECK (question_type IN ('nat', 'mcq', 'derivation', 'proof')),
    prompt_md text NOT NULL,
    options_json jsonb,
    diagram_mermaid text,
    solution_md text NOT NULL,
    expected_answer text,
    tolerance double precision NOT NULL DEFAULT 0.01 CHECK (tolerance >= 0),
    source_timestamp_sec integer NOT NULL DEFAULT 0 CHECK (source_timestamp_sec >= 0),
    difficulty text NOT NULL DEFAULT 'gate_medium' CHECK (difficulty IN ('gate_easy', 'gate_medium', 'gate_hard')),
    anki_ease double precision NOT NULL DEFAULT 2.5 CHECK (anki_ease >= 1.3),
    anki_repetitions integer NOT NULL DEFAULT 0 CHECK (anki_repetitions >= 0),
    anki_interval_days integer NOT NULL DEFAULT 0 CHECK (anki_interval_days >= 0),
    next_review_at timestamptz NOT NULL DEFAULT now(),
    last_rated_at timestamptz,
    created_at timestamptz NOT NULL DEFAULT now(),
    -- Enforce pen-and-paper question formats and require at least 2 options whenever type is 'mcq'.
    CHECK (options_json IS NULL OR jsonb_typeof(options_json) = 'array'),
    CHECK (question_type <> 'mcq' OR (options_json IS NOT NULL AND jsonb_array_length(options_json) >= 2))
);

-- Immutable audit log of solved attempts; `client_mutation_id` deduplicates offline replay retries.
CREATE TABLE IF NOT EXISTS question_attempts (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    question_id uuid NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
    user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    client_mutation_id uuid NOT NULL UNIQUE,
    rating text NOT NULL CHECK (rating IN ('easy', 'hard', 'failed')),
    mistake_tag text CHECK (mistake_tag IS NULL OR mistake_tag IN ('Calc', 'Concept', 'Formula')),
    solve_seconds integer NOT NULL DEFAULT 0 CHECK (solve_seconds >= 0),
    xp_awarded integer NOT NULL DEFAULT 0 CHECK (xp_awarded >= 0),
    boss_damage integer NOT NULL DEFAULT 0 CHECK (boss_damage >= 0),
    created_at timestamptz NOT NULL DEFAULT now()
);

-- One Weekly Boss encounter per user per ISO year-week (`week_number`, e.g., 202651).
CREATE TABLE IF NOT EXISTS boss_encounters (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    week_number integer NOT NULL,
    boss_name text NOT NULL,
    weak_attribute text NOT NULL CHECK (weak_attribute IN ('Mind', 'Craft', 'Discipline')),
    hp_remaining integer NOT NULL CHECK (hp_remaining >= 0),
    hp_max integer NOT NULL CHECK (hp_max > 0),
    defeated boolean NOT NULL DEFAULT false,
    created_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (user_id, week_number)
);

-- Composite indexes for due reviews, daily quests, and worker polling.
CREATE INDEX IF NOT EXISTS idx_questions_user_next_review
    ON questions (user_id, next_review_at);

CREATE INDEX IF NOT EXISTS idx_quests_user_due_status
    ON quests (user_id, due_date, status);

CREATE INDEX IF NOT EXISTS idx_questions_quest_id
    ON questions (quest_id);

CREATE INDEX IF NOT EXISTS idx_study_roadmap_user_date
    ON study_roadmap (user_id, target_date);

CREATE INDEX IF NOT EXISTS idx_video_jobs_status_created
    ON video_jobs (status, created_at);

CREATE INDEX IF NOT EXISTS idx_video_jobs_user_url_hash
    ON video_jobs (user_id, url_hash);

-- Strict SELECT-only privileges for authenticated clients; mutations happen via SECURITY DEFINER RPCs or service_role.
GRANT USAGE ON SCHEMA public TO authenticated;

REVOKE ALL ON
    user_profiles,
    study_roadmap,
    video_jobs,
    video_transcripts,
    quests,
    questions,
    question_attempts,
    boss_encounters
FROM PUBLIC, anon, authenticated;

GRANT SELECT ON
    user_profiles,
    study_roadmap,
    video_jobs,
    video_transcripts,
    quests,
    questions,
    question_attempts,
    boss_encounters
TO authenticated;

GRANT ALL ON
    user_profiles,
    study_roadmap,
    video_jobs,
    video_transcripts,
    quests,
    questions,
    question_attempts,
    boss_encounters
TO service_role;

ALTER TABLE user_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE study_roadmap ENABLE ROW LEVEL SECURITY;
ALTER TABLE video_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE video_transcripts ENABLE ROW LEVEL SECURITY;
ALTER TABLE quests ENABLE ROW LEVEL SECURITY;
ALTER TABLE questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE question_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE boss_encounters ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS user_profiles_select_own ON user_profiles;
CREATE POLICY user_profiles_select_own ON user_profiles
    FOR SELECT TO authenticated
    USING (auth.uid() = user_id);

DROP POLICY IF EXISTS study_roadmap_select_own ON study_roadmap;
CREATE POLICY study_roadmap_select_own ON study_roadmap
    FOR SELECT TO authenticated
    USING (auth.uid() = user_id);

DROP POLICY IF EXISTS video_jobs_select_own ON video_jobs;
CREATE POLICY video_jobs_select_own ON video_jobs
    FOR SELECT TO authenticated
    USING (auth.uid() = user_id);

DROP POLICY IF EXISTS video_transcripts_select_own ON video_transcripts;
CREATE POLICY video_transcripts_select_own ON video_transcripts
    FOR SELECT TO authenticated
    USING (auth.uid() = user_id);

DROP POLICY IF EXISTS quests_select_own ON quests;
CREATE POLICY quests_select_own ON quests
    FOR SELECT TO authenticated
    USING (auth.uid() = user_id);

DROP POLICY IF EXISTS questions_select_own ON questions;
CREATE POLICY questions_select_own ON questions
    FOR SELECT TO authenticated
    USING (auth.uid() = user_id);

DROP POLICY IF EXISTS question_attempts_select_own ON question_attempts;
CREATE POLICY question_attempts_select_own ON question_attempts
    FOR SELECT TO authenticated
    USING (auth.uid() = user_id);

DROP POLICY IF EXISTS boss_encounters_select_own ON boss_encounters;
CREATE POLICY boss_encounters_select_own ON boss_encounters
    FOR SELECT TO authenticated
    USING (auth.uid() = user_id);

-- Publish only lightweight progress/status tables to Supabase Realtime (exclude video_transcripts).
-- Guarded with pg_publication checks so standalone Postgres test runs without supabase_realtime still succeed.
DO $$
DECLARE
    t text;
BEGIN
    IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
        FOREACH t IN ARRAY ARRAY['video_jobs', 'study_roadmap', 'boss_encounters'] LOOP
            IF NOT EXISTS (
                SELECT 1
                FROM pg_publication_tables
                WHERE pubname = 'supabase_realtime'
                  AND schemaname = 'public'
                  AND tablename = t
            ) THEN
                EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', t);
            END IF;
        END LOOP;
    END IF;
END
$$;
