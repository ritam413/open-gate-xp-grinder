export type ForgeAttribute = "Mind" | "Craft" | "Discipline";

export type RankTitle =
  | "Initiate"
  | "Apprentice"
  | "Journeyman"
  | "Artisan"
  | "Forgemaster";

export type AttemptRating = "easy" | "hard" | "failed";

export interface LevelProgress {
  level: number;
  rankTitle: RankTitle;
  totalXp: number;
  currentLevelFloorXp: number;
  nextLevelXp: number;
  xpIntoLevel: number;
  xpToNextLevel: number;
  progressPct: number;
}

export interface AttemptRewardInput {
  rating: AttemptRating;
  questXpReward: number;
  questionAttribute: ForgeAttribute;
  bossWeakAttribute?: ForgeAttribute | null;
  comboCount: number;
  solveSeconds: number;
}

export interface AttemptRewardResult {
  xpAwarded: number;
  bossDamage: number;
  isWeaknessHit: boolean;
  comboMultiplier: number;
  nextComboCount: number;
}

export interface NatGradeResult {
  isValidNumber: boolean;
  isCorrect: boolean;
  parsedValue: number | null;
  delta: number | null;
}
