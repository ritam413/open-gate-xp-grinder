import type {
  AttemptRating,
  AttemptRewardInput,
  AttemptRewardResult,
  ForgeAttribute,
  LevelProgress,
  NatGradeResult,
  RankTitle,
} from "./types.js";

const RANK_THRESHOLDS: ReadonlyArray<{ minLevel: number; title: RankTitle }> = [
  { minLevel: 35, title: "Forgemaster" },
  { minLevel: 20, title: "Artisan" },
  { minLevel: 10, title: "Journeyman" },
  { minLevel: 5, title: "Apprentice" },
  { minLevel: 1, title: "Initiate" },
];

const SUBJECT_ATTRIBUTE_PATTERNS: ReadonlyArray<{
  attribute: ForgeAttribute;
  keywords: ReadonlyArray<string>;
}> = [
  {
    attribute: "Craft",
    keywords: [
      "algo",
      "algorithm",
      "data structure",
      "dsa",
      "c prog",
      "programming",
      "coding",
    ],
  },
  {
    attribute: "Discipline",
    keywords: [
      "discrete",
      "engg math",
      "engineering math",
      "aptitude",
      "probability",
      "linear algebra",
      "calculus",
    ],
  },
  {
    attribute: "Mind",
    keywords: [
      "toc",
      "theory of computation",
      "operating system",
      "os",
      "computer network",
      "cn",
      "dbms",
      "database",
      "coa",
      "architecture",
      "compiler",
      "digital logic",
    ],
  },
];

const RATING_MULTIPLIER: Record<AttemptRating, { xp: number; damage: number }> = {
  easy: { xp: 1.0, damage: 1.5 },
  hard: { xp: 0.75, damage: 1.0 },
  failed: { xp: 0, damage: 0 },
};

/**
 * Returns the cumulative XP threshold for a given level under The Forge quadratic curve.
 */
export function xpForLevel(level: number): number {
  const safeLevel = Math.max(1, Math.floor(level));
  return 100 * safeLevel * safeLevel;
}

/**
 * Computes deterministic level, rank badge title, and current-level progress bar metrics.
 */
export function calculateLevelAndRank(totalXp: number): LevelProgress {
  const safeXp = Math.max(0, Math.floor(totalXp));
  const rawLevel = Math.floor(Math.sqrt(safeXp / 100));
  const level = Math.max(1, rawLevel);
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

/**
 * Maps a GATE CSE subject name or shorthand alias to one of the three Forge RPG attributes.
 */
export function mapSubjectToAttribute(subject: string): ForgeAttribute {
  const normalized = subject.trim().toLowerCase();
  if (!normalized) {
    return "Mind";
  }

  for (const rule of SUBJECT_ATTRIBUTE_PATTERNS) {
    if (
      rule.keywords.some((kw) => {
        if (kw.length <= 3) {
          return new RegExp(`\\b${kw}\\b`, "i").test(normalized);
        }
        return normalized.includes(kw);
      })
    ) {
      return rule.attribute;
    }
  }

  return "Mind";
}

/**
 * Computes preview XP, combo scaling, and Weekly Boss damage matching server RPG rules.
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

function parseNumericToken(raw: string): number | null {
  const cleaned = raw.trim().replaceAll(",", "");
  if (!cleaned) {
    return null;
  }

  const parsed = Number(cleaned);
  return Number.isFinite(parsed) ? parsed : null;
}

/**
 * Grades a GATE Numerical Answer Type (NAT) response against expected value and tolerance.
 */
export function gradeNatAnswer(
  rawInput: string,
  expectedAnswer: string | number,
  tolerance = 0.01,
): NatGradeResult {
  const actual = parseNumericToken(rawInput);
  const expected =
    typeof expectedAnswer === "number" ? expectedAnswer : parseNumericToken(expectedAnswer);

  if (actual === null || expected === null || !Number.isFinite(expected)) {
    return {
      isValidNumber: false,
      isCorrect: false,
      parsedValue: null,
      delta: null,
    };
  }

  const safeTolerance = Math.max(0, Number.isFinite(tolerance) ? tolerance : 0);
  const delta = Math.abs(actual - expected);
  // Small epsilon avoids IEEE-754 boundary failures like |0.51 - 0.50| === 0.010000000000000009.
  const isCorrect = delta <= safeTolerance + 1e-9;

  return {
    isValidNumber: true,
    isCorrect,
    parsedValue: actual,
    delta: Math.round(delta * 1e6) / 1e6,
  };
}
