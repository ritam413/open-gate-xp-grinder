/**
 * @file Quadratic level curve and rank badge mapping for `@gate/rpg-engine`.
 * Purpose: Keep client-side XP progression math identical to Postgres `award_attempt_xp`.
 */
import type { LevelProgress, RankTitle } from "./types.js";

/** Ordered highest-first so `.find()` selects the top qualifying rank. */
const RANK_THRESHOLDS: ReadonlyArray<{ minLevel: number; title: RankTitle }> = [
  { minLevel: 35, title: "Forgemaster" },
  { minLevel: 20, title: "Artisan" },
  { minLevel: 10, title: "Journeyman" },
  { minLevel: 5, title: "Apprentice" },
  { minLevel: 1, title: "Initiate" },
];

/**
 * Returns the cumulative XP threshold for a given level under The Forge quadratic curve (`100 * L^2`).
 *
 * @param level - Target level number (floored; values below 1 clamp to 1).
 * @returns Cumulative XP required to reach `level`.
 */
export function xpForLevel(level: number): number {
  const safeLevel = Math.max(1, Math.floor(level));
  return 100 * safeLevel * safeLevel;
}

/**
 * Computes deterministic level, rank badge title, and progress-bar metrics from total XP.
 * Level 1 starts at a floor of `0` XP (rather than `100`) so brand-new profiles begin at `0%` toward Level 2 (`400` XP).
 *
 * @param totalXp - Cumulative XP earned by the player (negative values clamp to `0`).
 * @returns Full level, rank, and progress-bar bounds for UI display.
 */
export function calculateLevelAndRank(totalXp: number): LevelProgress {
  const safeXp = Math.max(0, Math.floor(totalXp));
  const level = Math.max(1, Math.floor(Math.sqrt(safeXp / 100)));
  const currentLevelFloorXp = level === 1 ? 0 : xpForLevel(level);
  const nextLevelXp = xpForLevel(level + 1);
  const span = Math.max(1, nextLevelXp - currentLevelFloorXp);
  const xpIntoLevel = Math.max(0, safeXp - currentLevelFloorXp);
  const xpToNextLevel = Math.max(0, nextLevelXp - safeXp);
  const progressPct = Math.min(100, Math.round((xpIntoLevel / span) * 1000) / 10);

  const rankEntry =
    RANK_THRESHOLDS.find((entry) => level >= entry.minLevel) ?? RANK_THRESHOLDS[RANK_THRESHOLDS.length - 1]!;

  return {
    level,
    rankTitle: rankEntry.title,
    totalXp: safeXp,
    currentLevelFloorXp,
    nextLevelXp,
    xpIntoLevel,
    xpToNextLevel,
    progressPct,
  };
}
