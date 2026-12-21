/**
 * @file Public barrel export for `@gate/rpg-engine`.
 * Exposes pure TypeScript RPG math formulas and domain types.
 */
export type {
  AttemptRating,
  AttemptRewardInput,
  AttemptRewardResult,
  ForgeAttribute,
  LevelProgress,
  NatGradeResult,
  RankTitle,
} from "./types.js";

export { calculateLevelAndRank, xpForLevel } from "./progression.js";
export { mapSubjectToAttribute } from "./subjectMapper.js";
export { calculateAttemptRewards } from "./rewardPreview.js";
export { gradeNatAnswer } from "./natGrader.js";
