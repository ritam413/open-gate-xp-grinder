-- Stage 2: Authoritative Postgres SECURITY DEFINER RPG RPCs
-- (`SECURITY DEFINER` runs with the function owner's permissions so clients cannot write tables directly.)
-- Formulas mirror `@gate/rpg-engine` (`forgeMath.ts`) so client previews match server outcomes.
-- All SECURITY DEFINER functions pin `SET search_path = public, pg_temp` to block search-path hijacking.

-- Maps a numeric level to its rank title; internal helper restricted to service_role.
CREATE OR REPLACE FUNCTION public._gate_rank_title(p_level integer)
RETURNS text
LANGUAGE sql
IMMUTABLE
AS $$
    SELECT CASE
        WHEN p_level >= 35 THEN 'Forgemaster'
        WHEN p_level >= 20 THEN 'Artisan'
        WHEN p_level >= 10 THEN 'Journeyman'
        WHEN p_level >= 5 THEN 'Apprentice'
        ELSE 'Initiate'
    END;
$$;

-- Creates or updates the caller's profile and ensures the current ISO week's Boss encounter exists.
-- Params:
--   p_timezone: IANA timezone name (standard zone ID such as 'Asia/Kolkata' or 'UTC').
-- Returns: JSONB row of `user_profiles`.
-- Errors: SQLSTATE 42501 if unauthenticated; SQLSTATE 22023 if `p_timezone` is not in `pg_timezone_names`.
CREATE OR REPLACE FUNCTION public.ensure_user_profile(p_timezone text DEFAULT 'Asia/Kolkata')
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_user_id uuid := auth.uid();
    v_tz text := NULLIF(btrim(p_timezone), '');
    v_profile user_profiles%ROWTYPE;
    v_today date;
    v_week_number integer;
    v_week_slot integer;
    v_boss_name text;
    v_weak_attr text;
BEGIN
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'Not authenticated' USING ERRCODE = '42501';
    END IF;

    IF v_tz IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pg_timezone_names WHERE name = v_tz) THEN
        RAISE EXCEPTION 'Invalid IANA timezone: %', v_tz USING ERRCODE = '22023';
    END IF;

    INSERT INTO user_profiles (user_id, iana_timezone)
    VALUES (v_user_id, COALESCE(v_tz, 'Asia/Kolkata'))
    ON CONFLICT (user_id) DO UPDATE
        SET iana_timezone = COALESCE(v_tz, user_profiles.iana_timezone),
            updated_at = now()
    RETURNING * INTO v_profile;

    -- Update local streak once per calendar day; keep streak alive if yesterday had activity or a penalty check.
    v_today := (now() AT TIME ZONE v_profile.iana_timezone)::date;
    v_week_number := EXTRACT(ISOYEAR FROM v_today)::integer * 100 + EXTRACT(WEEK FROM v_today)::integer;
    v_week_slot := MOD(EXTRACT(WEEK FROM v_today)::integer, 3);

    IF v_week_slot = 0 THEN
        v_boss_name := 'Automata Leviathan';
        v_weak_attr := 'Mind';
    ELSIF v_week_slot = 1 THEN
        v_boss_name := 'Dynamic Hydra';
        v_weak_attr := 'Craft';
    ELSE
        v_boss_name := 'Eigenvalue Colossus';
        v_weak_attr := 'Discipline';
    END IF;

    INSERT INTO boss_encounters (user_id, week_number, boss_name, weak_attribute, hp_remaining, hp_max)
    VALUES (v_user_id, v_week_number, v_boss_name, v_weak_attr, 500, 500)
    ON CONFLICT (user_id, week_number) DO NOTHING;

    RETURN to_jsonb(v_profile);
END;
$$;

-- Lazily checks for missed study days in the user's local timezone and charges at most once per missed day.
-- Consumes 1 `streak_freezes` if available (with `streak_days > 0`); otherwise subtracts 20 HP and resets streak to 0.
-- Returns: JSONB status object (`status`: 'ok' | 'freeze_consumed' | 'penalized', plus updated HP and streak fields).
-- Errors: SQLSTATE 42501 if unauthenticated; SQLSTATE P0002 if `ensure_user_profile` has not been run yet.
CREATE OR REPLACE FUNCTION public.sync_daily_streak()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_user_id uuid := auth.uid();
    v_profile user_profiles%ROWTYPE;
    v_today date;
    v_yesterday date;
    v_anchor date;
    v_status text := 'ok';
BEGIN
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'Not authenticated' USING ERRCODE = '42501';
    END IF;

    SELECT * INTO v_profile
    FROM user_profiles
    WHERE user_id = v_user_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'User profile not initialized' USING ERRCODE = 'P0002';
    END IF;

    -- Update local streak once per calendar day; keep streak alive if yesterday had activity or a penalty check.
    v_today := (now() AT TIME ZONE v_profile.iana_timezone)::date;
    v_yesterday := v_today - 1;
    v_anchor := COALESCE(v_profile.last_active_date, (v_profile.created_at AT TIME ZONE v_profile.iana_timezone)::date);

    IF v_anchor < v_yesterday AND (v_profile.last_penalty_date IS NULL OR v_profile.last_penalty_date < v_yesterday) THEN
        IF v_profile.streak_freezes > 0 AND v_profile.streak_days > 0 THEN
            UPDATE user_profiles
            SET streak_freezes = streak_freezes - 1,
                last_penalty_date = v_yesterday,
                updated_at = now()
            WHERE user_id = v_user_id
            RETURNING * INTO v_profile;
            v_status := 'freeze_consumed';
        ELSE
            UPDATE user_profiles
            SET hp = GREATEST(0, hp - 20),
                streak_days = 0,
                last_penalty_date = v_yesterday,
                updated_at = now()
            WHERE user_id = v_user_id
            RETURNING * INTO v_profile;
            v_status := 'penalized';
        END IF;
    END IF;

    RETURN jsonb_build_object(
        'status', v_status,
        'hp', v_profile.hp,
        'max_hp', v_profile.max_hp,
        'streak_days', v_profile.streak_days,
        'streak_freezes', v_profile.streak_freezes,
        'last_penalty_date', v_profile.last_penalty_date,
        'local_date', v_today
    );
END;
$$;

-- Records one question attempt, awards XP/combo/boss damage, updates SM-2 schedule, and rolls up quest completion.
-- Lock order: user_profiles -> questions -> quests -> boss_encounters (consistent order prevents deadlocks).
-- Params:
--   p_question_id: Target question UUID owned by `auth.uid()`.
--   p_client_mutation_id: Client-generated UUID for offline retry idempotency (safe replay without duplicate XP).
--   p_rating: 'easy', 'hard', or 'failed'.
--   p_solve_seconds: Paper solve duration in seconds (clamped >= 0; >= 15s earns +10 effort XP).
--   p_mistake_tag: Optional 'Calc', 'Concept', or 'Formula' tag (or NULL).
-- Returns: JSONB summary with `idempotent`, `cooldown_active`, `xp_awarded`, `boss_damage`, and updated profile state.
-- Errors: SQLSTATE 42501 (auth/ownership), 22023 (invalid args), P0002 (missing user_profiles row).
CREATE OR REPLACE FUNCTION public.award_attempt_xp(
    p_question_id uuid,
    p_client_mutation_id uuid,
    p_rating text,
    p_solve_seconds integer,
    p_mistake_tag text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_user_id uuid := auth.uid();
    v_profile user_profiles%ROWTYPE;
    v_existing question_attempts%ROWTYPE;
    v_q questions%ROWTYPE;
    v_qu quests%ROWTYPE;
    v_boss boss_encounters%ROWTYPE;
    v_has_boss boolean := false;
    v_solve_seconds integer := GREATEST(0, COALESCE(p_solve_seconds, 0));
    v_today date;
    v_xp_awarded integer := 0;
    v_boss_damage integer := 0;
    v_next_combo integer := 0;
    v_combo_mult numeric := 1.0;
    v_rating_xp_mult numeric := 0.0;
    v_rating_dmg_mult numeric := 0.0;
    v_effort_bonus integer := 0;
    v_base_xp numeric := 0;
    v_weak_mult numeric := 1.0;
    v_new_reps integer := 0;
    v_new_interval integer := 0;
    v_new_ease double precision := 2.5;
    v_next_review timestamptz := now();
    v_quest_completed boolean := false;
    v_quest_bonus_xp integer := 0;
    v_heal_hp integer := 0;
    v_new_total_xp integer := 0;
    v_new_level integer := 1;
    v_new_rank text := 'Initiate';
    v_new_hp integer := 100;
    v_new_streak integer := 0;
    v_new_attr_xp integer := 0;
    v_new_attributes jsonb;
BEGIN
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'Not authenticated' USING ERRCODE = '42501';
    END IF;

    IF p_client_mutation_id IS NULL THEN
        RAISE EXCEPTION 'client_mutation_id is required' USING ERRCODE = '22023';
    END IF;

    IF p_rating NOT IN ('easy', 'hard', 'failed') THEN
        RAISE EXCEPTION 'Invalid rating: %', p_rating USING ERRCODE = '22023';
    END IF;

    IF p_mistake_tag IS NOT NULL AND p_mistake_tag NOT IN ('Calc', 'Concept', 'Formula') THEN
        RAISE EXCEPTION 'Invalid mistake_tag: %', p_mistake_tag USING ERRCODE = '22023';
    END IF;

    -- Lock user profile first to serialize concurrent offline replays for this user.
    SELECT * INTO v_profile
    FROM user_profiles
    WHERE user_id = v_user_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'User profile not initialized' USING ERRCODE = 'P0002';
    END IF;

    -- Idempotency check for offline-queued retries.
    SELECT * INTO v_existing
    FROM question_attempts
    WHERE client_mutation_id = p_client_mutation_id;

    IF FOUND THEN
        IF v_existing.user_id <> v_user_id THEN
            RAISE EXCEPTION 'Mutation ID belongs to another user' USING ERRCODE = '42501';
        END IF;

        RETURN jsonb_build_object(
            'idempotent', true,
            'cooldown_active', false,
            'xp_awarded', v_existing.xp_awarded,
            'boss_damage', v_existing.boss_damage,
            'quest_completed', false,
            'quest_bonus_xp', 0,
            'total_xp', v_profile.total_xp,
            'level', v_profile.level,
            'rank_title', v_profile.rank_title,
            'combo_count', v_profile.combo_count,
            'hp', v_profile.hp,
            'streak_days', v_profile.streak_days
        );
    END IF;

    SELECT * INTO v_q
    FROM questions
    WHERE id = p_question_id
      AND user_id = v_user_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Question not found or unauthorized' USING ERRCODE = '42501';
    END IF;

    SELECT * INTO v_qu
    FROM quests
    WHERE id = v_q.quest_id
      AND user_id = v_user_id
    FOR UPDATE;

    -- Cooldown guard: prevent rapid re-submissions from farming infinite XP or Boss kills.
    -- Still logs the attempt row with 0 XP so the client's `client_mutation_id` remains idempotent on retry.
    IF v_q.next_review_at > now() THEN
        INSERT INTO question_attempts (
            question_id, user_id, client_mutation_id, rating, mistake_tag,
            solve_seconds, xp_awarded, boss_damage
        )
        VALUES (
            p_question_id, v_user_id, p_client_mutation_id, p_rating, p_mistake_tag,
            v_solve_seconds, 0, 0
        );

        RETURN jsonb_build_object(
            'idempotent', false,
            'cooldown_active', true,
            'xp_awarded', 0,
            'boss_damage', 0,
            'quest_completed', false,
            'quest_bonus_xp', 0,
            'total_xp', v_profile.total_xp,
            'level', v_profile.level,
            'rank_title', v_profile.rank_title,
            'combo_count', v_profile.combo_count,
            'hp', v_profile.hp,
            'streak_days', v_profile.streak_days
        );
    END IF;

    -- Failed attempts reset the solve combo and re-queue the card after a 10-minute cooldown.
    IF p_rating = 'failed' THEN
        v_new_ease := GREATEST(1.3, v_q.anki_ease - 0.2);
        v_next_review := now() + interval '10 minutes';

        UPDATE questions
        SET anki_repetitions = 0,
            anki_interval_days = 0,
            anki_ease = v_new_ease,
            next_review_at = v_next_review,
            last_rated_at = now()
        WHERE id = p_question_id;

        UPDATE user_profiles
        SET combo_count = 0,
            last_combo_at = now(),
            updated_at = now()
        WHERE user_id = v_user_id
        RETURNING * INTO v_profile;

        INSERT INTO question_attempts (
            question_id, user_id, client_mutation_id, rating, mistake_tag,
            solve_seconds, xp_awarded, boss_damage
        )
        VALUES (
            p_question_id, v_user_id, p_client_mutation_id, p_rating, p_mistake_tag,
            v_solve_seconds, 0, 0
        );

        RETURN jsonb_build_object(
            'idempotent', false,
            'cooldown_active', false,
            'xp_awarded', 0,
            'boss_damage', 0,
            'quest_completed', false,
            'quest_bonus_xp', 0,
            'total_xp', v_profile.total_xp,
            'level', v_profile.level,
            'rank_title', v_profile.rank_title,
            'combo_count', v_profile.combo_count,
            'hp', v_profile.hp,
            'streak_days', v_profile.streak_days
        );
    END IF;

    -- Passed attempt ('easy' or 'hard')
    v_next_combo := v_profile.combo_count + 1;
    v_combo_mult := LEAST(2.0, 1.0 + LEAST(10, v_next_combo) * 0.1);
    v_rating_xp_mult := CASE WHEN p_rating = 'easy' THEN 1.0 ELSE 0.75 END;
    v_rating_dmg_mult := CASE WHEN p_rating = 'easy' THEN 1.5 ELSE 1.0 END;
    v_effort_bonus := CASE WHEN v_solve_seconds >= 15 THEN 10 ELSE 0 END;
    v_base_xp := GREATEST(10, v_qu.xp_reward)::numeric * v_rating_xp_mult + v_effort_bonus;
    v_xp_awarded := ROUND(v_base_xp * v_combo_mult)::integer;

    -- SM-2 spaced repetition interval update with GREATEST(1, ...) clamping.
    v_new_reps := v_q.anki_repetitions + 1;
    IF p_rating = 'easy' THEN
        v_new_ease := LEAST(3.0, GREATEST(1.3, v_q.anki_ease + 0.1));
        IF v_new_reps = 1 THEN
            v_new_interval := 1;
        ELSIF v_new_reps = 2 THEN
            v_new_interval := 6;
        ELSE
            v_new_interval := GREATEST(1, ROUND(v_q.anki_interval_days * v_new_ease)::integer);
        END IF;
    ELSE
        v_new_ease := GREATEST(1.3, v_q.anki_ease - 0.15);
        IF v_new_reps = 1 THEN
            v_new_interval := 1;
        ELSE
            v_new_interval := GREATEST(1, ROUND(v_q.anki_interval_days * 1.2)::integer);
        END IF;
    END IF;
    v_next_review := now() + make_interval(days => v_new_interval);

    UPDATE questions
    SET anki_repetitions = v_new_reps,
        anki_interval_days = v_new_interval,
        anki_ease = v_new_ease,
        next_review_at = v_next_review,
        last_rated_at = now()
    WHERE id = p_question_id;

    -- Weekly Boss encounter damage.
    SELECT * INTO v_boss
    FROM boss_encounters
    WHERE user_id = v_user_id
      AND defeated = false
    ORDER BY week_number DESC
    LIMIT 1
    FOR UPDATE;

    IF FOUND THEN
        v_has_boss := true;
        v_weak_mult := CASE WHEN v_boss.weak_attribute = v_qu.attribute THEN 1.5 ELSE 1.0 END;
        v_boss_damage := ROUND((25.0 * v_rating_dmg_mult) * v_weak_mult)::integer;

        UPDATE boss_encounters
        SET hp_remaining = GREATEST(0, hp_remaining - v_boss_damage),
            defeated = (GREATEST(0, hp_remaining - v_boss_damage) = 0)
        WHERE id = v_boss.id
        RETURNING * INTO v_boss;
    END IF;

    -- Quest completion rollup: all questions in quest have anki_repetitions >= 1.
    IF v_qu.status <> 'completed' AND NOT EXISTS (
        SELECT 1
        FROM questions
        WHERE quest_id = v_qu.id
          AND id <> p_question_id
          AND anki_repetitions < 1
    ) THEN
        UPDATE quests
        SET status = 'completed',
            completed_at = now()
        WHERE id = v_qu.id;

        v_quest_completed := true;
        v_quest_bonus_xp := v_qu.xp_reward;
        v_heal_hp := 5;
    ELSIF v_qu.status = 'pending' THEN
        UPDATE quests
        SET status = 'in_progress'
        WHERE id = v_qu.id;
    END IF;

    -- Update local streak once per calendar day; keep streak alive if yesterday had activity or a penalty check.
    v_today := (now() AT TIME ZONE v_profile.iana_timezone)::date;
    IF v_profile.last_active_date IS NULL OR v_profile.last_active_date < v_today THEN
        IF v_profile.streak_days > 0 AND (
            v_profile.last_active_date = v_today - 1
            OR v_profile.last_penalty_date = v_today - 1
        ) THEN
            v_new_streak := v_profile.streak_days + 1;
        ELSE
            v_new_streak := 1;
        END IF;
    ELSE
        v_new_streak := v_profile.streak_days;
    END IF;

    v_new_total_xp := v_profile.total_xp + v_xp_awarded + v_quest_bonus_xp;
    v_new_level := GREATEST(1, FLOOR(SQRT(v_new_total_xp::numeric / 100.0))::integer);
    v_new_rank := public._gate_rank_title(v_new_level);
    v_new_hp := LEAST(v_profile.max_hp, v_profile.hp + v_heal_hp);

    v_new_attr_xp := COALESCE((v_profile.attributes ->> v_qu.attribute)::integer, 0) + v_xp_awarded + v_quest_bonus_xp;
    v_new_attributes := jsonb_set(v_profile.attributes, ARRAY[v_qu.attribute], to_jsonb(v_new_attr_xp), true);

    UPDATE user_profiles
    SET total_xp = v_new_total_xp,
        level = v_new_level,
        rank_title = v_new_rank,
        combo_count = v_next_combo,
        last_combo_at = now(),
        hp = v_new_hp,
        streak_days = v_new_streak,
        last_active_date = v_today,
        attributes = v_new_attributes,
        updated_at = now()
    WHERE user_id = v_user_id
    RETURNING * INTO v_profile;

    INSERT INTO question_attempts (
        question_id, user_id, client_mutation_id, rating, mistake_tag,
        solve_seconds, xp_awarded, boss_damage
    )
    VALUES (
        p_question_id, v_user_id, p_client_mutation_id, p_rating, p_mistake_tag,
        v_solve_seconds, v_xp_awarded, v_boss_damage
    );

    RETURN jsonb_build_object(
        'idempotent', false,
        'cooldown_active', false,
        'xp_awarded', v_xp_awarded,
        'boss_damage', v_boss_damage,
        'boss_hp_remaining', CASE WHEN v_has_boss THEN v_boss.hp_remaining ELSE NULL END,
        'quest_completed', v_quest_completed,
        'quest_bonus_xp', v_quest_bonus_xp,
        'total_xp', v_profile.total_xp,
        'level', v_profile.level,
        'rank_title', v_profile.rank_title,
        'combo_count', v_profile.combo_count,
        'hp', v_profile.hp,
        'streak_days', v_profile.streak_days,
        'next_review_at', v_next_review
    );
END;
$$;

-- Restrict internal helper to service_role; expose RPG entrypoints only to authenticated users and service_role.
REVOKE ALL ON FUNCTION public._gate_rank_title(integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public._gate_rank_title(integer) TO service_role;

REVOKE ALL ON FUNCTION public.ensure_user_profile(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.ensure_user_profile(text) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.sync_daily_streak() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.sync_daily_streak() TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.award_attempt_xp(uuid, uuid, text, integer, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.award_attempt_xp(uuid, uuid, text, integer, text) TO authenticated, service_role;
