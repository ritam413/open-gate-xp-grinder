/**
 * @file Shared client-side row and RPC types matching `supabase/migrations/`.
 * Keep aligned with `001_initial_schema.sql` and `002_rpg_rpcs.sql`.
 */
import type { AttemptRating, ForgeAttribute, RankTitle } from "@gate/rpg-engine";

export type MistakeTag = "Calc" | "Concept" | "Formula";
export type QuestionType = "nat" | "mcq" | "derivation" | "proof";
export type QuestStatus = "pending" | "in_progress" | "completed";
export interface AttributeTotals { Mind: number; Craft: number; Discipline: number; }

/** Row from `public.user_profiles`. */
export interface UserProfileRow {
  user_id: string;
  iana_timezone: string;
  last_active_date: string | null;
  last_penalty_date: string | null;
  total_xp: number;
  level: number;
  rank_title: RankTitle;
  combo_count: number;
  last_combo_at: string | null;
  hp: number;
  max_hp: number;
  streak_days: number;
  streak_freezes: number;
  attributes: AttributeTotals;
  worker_base_url: string | null;
}

/** Row from `public.quests`. */
export interface QuestRow {
  id: string;
  user_id: string;
  video_job_id: string | null;
  title: string;
  attribute: ForgeAttribute;
  status: QuestStatus;
  xp_reward: number;
  due_date: string;
  completed_at: string | null;
}

/** Row from `public.questions` (including optional GATE-style Mermaid diagrams). */
export interface QuestionRow {
  id: string;
  quest_id: string;
  user_id: string;
  question_type: QuestionType;
  prompt_md: string;
  options_json: string[] | null;
  diagram_mermaid: string | null;
  solution_md: string;
  expected_answer: string | null;
  tolerance: number;
  source_timestamp_sec: number;
  difficulty: "gate_easy" | "gate_medium" | "gate_hard";
  anki_ease: number;
  anki_repetitions: number;
  anki_interval_days: number;
  next_review_at: string;
  last_rated_at: string | null;
}

/** Quest hydrated with its child questions for TanStack Query caching. */
export interface QuestWithQuestions extends QuestRow { questions: QuestionRow[]; }

/** Row from `public.boss_encounters`. */
export interface BossEncounterRow {
  id: string;
  user_id: string;
  week_number: number;
  boss_name: string;
  weak_attribute: ForgeAttribute;
  hp_remaining: number;
  hp_max: number;
  defeated: boolean;
}

/** JSON response from `SECURITY DEFINER` RPC `award_attempt_xp()`. */
export interface AttemptRpcResult {
  idempotent: boolean;
  cooldown_active: boolean;
  xp_awarded: number;
  boss_damage: number;
  boss_hp_remaining?: number | null;
  quest_completed: boolean;
  quest_bonus_xp: number;
  total_xp: number;
  level: number;
  rank_title: RankTitle;
  combo_count: number;
  hp: number;
  streak_days: number;
  next_review_at?: string;
}

/** JSON response from `SECURITY DEFINER` RPC `sync_daily_streak()`. */
export interface StreakSyncResult {
  status: "ok" | "freeze_consumed" | "penalized";
  hp: number;
  max_hp: number;
  streak_days: number;
  streak_freezes: number;
  last_penalty_date: string | null;
  local_date: string;
}

/** Input variables for submitting a pen-and-paper attempt via TanStack Query. */
export interface SubmitAttemptVariables {
  questionId: string;
  questId: string;
  questXpReward: number;
  questionAttribute: ForgeAttribute;
  clientMutationId: string;
  rating: AttemptRating;
  solveSeconds: number;
  mistakeTag?: MistakeTag | null;
}
