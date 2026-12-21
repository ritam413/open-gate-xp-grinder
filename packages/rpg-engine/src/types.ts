/**
 * @file Shared TypeScript contracts for the pure RPG math engine.
 * These types hold no runtime logic and assume no database or browser globals.
 */

/** RPG stat bucket mapped from a GATE CSE subject. */
export type ForgeAttribute = "Mind" | "Craft" | "Discipline";

/** Player progression rank derived from current level thresholds. */
export type RankTitle =
  | "Initiate"
  | "Apprentice"
  | "Journeyman"
  | "Artisan"
  | "Forgemaster";

/** Self-grade recorded after solving a question on paper. */
export type AttemptRating = "easy" | "hard" | "failed";

/** Breakdown of level, rank, and progress-bar bounds for a given XP total. */
export interface LevelProgress {
  /** Current 1-indexed player level (minimum 1). */
  level: number;
  /** Rank title matching `level`. */
  rankTitle: RankTitle;
  /** Sanitized, non-negative integer XP used for the calculation. */
  totalXp: number;
  /** Cumulative XP where `level` begins (`0` for level 1, `100 * L^2` above). */
  currentLevelFloorXp: number;
  /** Cumulative XP required to reach `level + 1`. */
  nextLevelXp: number;
  /** XP earned inside the current level span. */
  xpIntoLevel: number;
  /** Remaining XP needed to reach `level + 1`. */
  xpToNextLevel: number;
  /** Percentage through the current level (`0` to `100`, rounded to 0.1). */
  progressPct: number;
}

/** Input payload for previewing XP and Weekly Boss damage from one attempt. */
export interface AttemptRewardInput {
  /** Paper self-rating for the attempt. */
  rating: AttemptRating;
  /** Base XP configured on the parent quest (floored at 10 when positive). */
  questXpReward: number;
  /** Attribute bucket of the solved question's quest. */
  questionAttribute: ForgeAttribute;
  /** Current Weekly Boss weakness, or null/undefined if no boss is active. */
  bossWeakAttribute?: ForgeAttribute | null;
  /** Active consecutive pass streak before this attempt. */
  comboCount: number;
  /** Time spent solving on paper, in seconds (15s+ grants a +10 effort bonus). */
  solveSeconds: number;
}

/** Preview outcome returned by {@link calculateAttemptRewards}. */
export interface AttemptRewardResult {
  /** Preview XP earned (0 on `"failed"`). */
  xpAwarded: number;
  /** Preview damage dealt to the active Weekly Boss (0 on `"failed"`). */
  bossDamage: number;
  /** True when `questionAttribute` matches `bossWeakAttribute` on a pass. */
  isWeaknessHit: boolean;
  /** Applied streak multiplier in the range `1.0` to `2.0`. */
  comboMultiplier: number;
  /** Updated consecutive pass count (`0` on `"failed"`). */
  nextComboCount: number;
}

/** Grading result for a GATE Numerical Answer Type (NAT) response. */
export interface NatGradeResult {
  /** True when both user input and expected answer parse to finite numbers. */
  isValidNumber: boolean;
  /** True when `delta <= tolerance` (with a 1e-9 float boundary epsilon). */
  isCorrect: boolean;
  /** Parsed numeric user response, or `null` when invalid/empty. */
  parsedValue: number | null;
  /** Absolute difference `|parsedValue - expected|` rounded to 6 decimals, or `null`. */
  delta: number | null;
}
