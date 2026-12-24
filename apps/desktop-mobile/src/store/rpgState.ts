/**
 * @file State shape and pure badge/progression helpers for `rpgSlice.ts`.
 * Extracted to keep each Redux module small and easy to inspect.
 */
import {
  calculateLevelAndRank,
  type ForgeAttribute,
  type RankTitle,
} from "@gate/rpg-engine";
import type { AttributeTotals, StreakSyncResult } from "../lib/types";

export interface PendingAttemptPreview {
  xpAwarded: number;
  bossDamage: number;
  isWeaknessHit: boolean;
}

export interface RpgState {
  hydrated: boolean;
  totalXp: number;
  level: number;
  rankTitle: RankTitle;
  comboCount: number;
  hp: number;
  maxHp: number;
  streakDays: number;
  streakFreezes: number;
  attributes: AttributeTotals;
  bossName: string | null;
  bossWeekNumber: number | null;
  bossWeakAttribute: ForgeAttribute | null;
  bossHpRemaining: number | null;
  bossHpMax: number | null;
  bossDefeated: boolean;
  badges: string[];
  lastStreakStatus: StreakSyncResult["status"] | null;
  pendingPreview: PendingAttemptPreview | null;
}

export const initialRpgState: RpgState = {
  hydrated: false,
  totalXp: 0,
  level: 1,
  rankTitle: "Initiate",
  comboCount: 0,
  hp: 100,
  maxHp: 100,
  streakDays: 0,
  streakFreezes: 0,
  attributes: { Mind: 0, Craft: 0, Discipline: 0 },
  bossName: null,
  bossWeekNumber: null,
  bossWeakAttribute: null,
  bossHpRemaining: null,
  bossHpMax: null,
  bossDefeated: false,
  badges: [],
  lastStreakStatus: null,
  pendingPreview: null,
};

/** Pure deterministic badge derivation so DevTools replay produces identical badges. */
export function deriveBadges(state: RpgState, earnedXpThisAttempt = 0): string[] {
  const unlocked = new Set(state.badges);
  if (earnedXpThisAttempt > 0 || state.totalXp > 0) unlocked.add("first_blood");
  if (state.comboCount >= 3) unlocked.add("combo_3");
  if (state.comboCount >= 5) unlocked.add("combo_5");
  if (state.streakDays >= 7) unlocked.add("streak_7");
  if (state.bossDefeated) unlocked.add("boss_slayer");
  if (state.level >= 5) unlocked.add("rank_apprentice");
  if (state.level >= 35) unlocked.add("rank_forgemaster");
  return Array.from(unlocked);
}

/** Recompute level and rank with `@gate/rpg-engine` so client bars match SQL math. */
export function applyLevelProgress(state: RpgState, totalXp: number): void {
  const progress = calculateLevelAndRank(totalXp);
  state.totalXp = progress.totalXp;
  state.level = progress.level;
  state.rankTitle = progress.rankTitle;
}
