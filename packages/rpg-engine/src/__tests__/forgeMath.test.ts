/**
 * @file Unit tests verifying `@gate/rpg-engine` XP curve, rank ladder, attribute mapping, boss damage, and NAT tolerance rules.
 */
import { describe, expect, it } from "vitest";
import {
  xpForLevel,
  calculateLevelAndRank,
  mapSubjectToAttribute,
  calculateAttemptRewards,
  gradeNatAnswer,
} from "../index.js";

describe("@gate/rpg-engine forgeMath", () => {
  it("computes the documented quadratic Forge XP curve 100 * L^2", () => {
    expect(xpForLevel(1)).toBe(100);
    expect(xpForLevel(5)).toBe(2500);
    expect(xpForLevel(10)).toBe(10000);
  });

  it("maps total XP to deterministic level, progress percentage, and rank ladder", () => {
    const start = calculateLevelAndRank(0);
    expect(start.level).toBe(1);
    expect(start.rankTitle).toBe("Initiate");
    expect(start.progressPct).toBe(0);
    expect(start.nextLevelXp).toBe(400);

    const apprentice = calculateLevelAndRank(2500);
    expect(apprentice.level).toBe(5);
    expect(apprentice.rankTitle).toBe("Apprentice");
    expect(apprentice.progressPct).toBe(0);
    expect(apprentice.nextLevelXp).toBe(3600);

    const midJourneyman = calculateLevelAndRank(12000);
    expect(midJourneyman.level).toBe(10);
    expect(midJourneyman.rankTitle).toBe("Journeyman");
    expect(midJourneyman.xpIntoLevel).toBe(2000);

    expect(calculateLevelAndRank(40000).rankTitle).toBe("Artisan");
    expect(calculateLevelAndRank(122500).rankTitle).toBe("Forgemaster");
  });

  it("maps GATE CSE subjects and aliases cleanly to Forge attributes", () => {
    expect(mapSubjectToAttribute("Theory of Computation")).toBe("Mind");
    expect(mapSubjectToAttribute("OS")).toBe("Mind");
    expect(mapSubjectToAttribute("Algorithms")).toBe("Craft");
    expect(mapSubjectToAttribute("Data Structures & C")).toBe("Craft");
    expect(mapSubjectToAttribute("Discrete Mathematics")).toBe("Discipline");
    expect(mapSubjectToAttribute("General Aptitude")).toBe("Discipline");
  });

  it("computes XP and Boss weak-attribute damage multipliers without granting XP on failed attempts", () => {
    const critEasy = calculateAttemptRewards({
      rating: "easy",
      questXpReward: 100,
      questionAttribute: "Mind",
      bossWeakAttribute: "Mind",
      comboCount: 3,
      solveSeconds: 180,
    });
    expect(critEasy.xpAwarded).toBeGreaterThan(100);
    expect(critEasy.isWeaknessHit).toBe(true);
    expect(critEasy.bossDamage).toBeGreaterThan(0);

    const failed = calculateAttemptRewards({
      rating: "failed",
      questXpReward: 100,
      questionAttribute: "Mind",
      bossWeakAttribute: "Mind",
      comboCount: 3,
      solveSeconds: 180,
    });
    expect(failed.xpAwarded).toBe(0);
    expect(failed.bossDamage).toBe(0);
  });

  it("grades numeric paper NAT answers strictly within expected tolerance", () => {
    expect(gradeNatAnswer("0.50", "0.5", 0.01)).toEqual({
      isValidNumber: true,
      isCorrect: true,
      parsedValue: 0.5,
      delta: 0,
    });
    expect(gradeNatAnswer("0.508", "0.5", 0.01).isCorrect).toBe(true);
    expect(gradeNatAnswer("0.55", "0.5", 0.01).isCorrect).toBe(false);
    expect(gradeNatAnswer("abc", "0.5", 0.01).isValidNumber).toBe(false);
  });
});
