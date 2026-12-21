/**
 * @file Client-side attempt reward preview math for XP, combo multipliers, and Boss damage.
 * Boundaries: Preview only. Authoritative state mutations live in Postgres RPC `award_attempt_xp`.
 */
import type { AttemptRating, AttemptRewardInput, AttemptRewardResult } from "./types.js";

const RATING_MULTIPLIER: Record<AttemptRating, { xp: number; damage: number }> = {
  easy: { xp: 1.0, damage: 1.5 },
  hard: { xp: 0.75, damage: 1.0 },
  failed: { xp: 0, damage: 0 },
};

/**
 * Computes preview XP, combo scaling, and Weekly Boss damage matching Postgres `award_attempt_xp` rules.
 *
 * @param input - Attempt rating, quest XP, attribute match, current combo, and paper solve duration.
 * @returns Preview XP, boss damage, weakness flag, and updated combo count (`0` on `"failed"`).
 */
export function calculateAttemptRewards(input: AttemptRewardInput): AttemptRewardResult {
  const weights = RATING_MULTIPLIER[input.rating];
  if (input.rating === "failed" || weights.xp === 0) {
    return {
      xpAwarded: 0,
      bossDamage: 0,
      isWeaknessHit: false,
      comboMultiplier: 1,
      nextComboCount: 0,
    };
  }

  const nextComboCount = Math.max(0, Math.floor(input.comboCount)) + 1;
  // Cap combo multiplier at 2.0x (reaches cap at a 10-solve streak) to prevent runaway inflation.
  const comboMultiplier = Math.min(2.0, 1 + Math.min(10, nextComboCount) * 0.1);
  const isWeaknessHit =
    Boolean(input.bossWeakAttribute) && input.questionAttribute === input.bossWeakAttribute;
  const weaknessMultiplier = isWeaknessHit ? 1.5 : 1.0;

  // Reward genuine paper effort (at least 15s) modestly without inflating AFK timer farming.
  const paperEffortBonus = input.solveSeconds >= 15 ? 10 : 0;
  const baseXp = Math.max(10, Math.floor(input.questXpReward)) * weights.xp + paperEffortBonus;
  const xpAwarded = Math.round(baseXp * comboMultiplier);

  const baseBossDamage = 25 * weights.damage;
  const bossDamage = Math.round(baseBossDamage * weaknessMultiplier);

  return {
    xpAwarded,
    bossDamage,
    isWeaknessHit,
    comboMultiplier: Math.round(comboMultiplier * 100) / 100,
    nextComboCount,
  };
}
