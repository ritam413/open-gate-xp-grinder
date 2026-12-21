/**
 * @file Tolerance-aware grader for GATE Numerical Answer Type (NAT) questions.
 * Purpose: Parse learner numeric input safely and compare against expected value with float epsilon.
 */
import type { NatGradeResult } from "./types.js";

/** Parses a numeric token after stripping thousands-separator commas; returns `null` if non-finite or empty. */
function parseNumericToken(raw: string): number | null {
  const cleaned = raw.trim().replaceAll(",", "");
  if (!cleaned) {
    return null;
  }

  const parsed = Number(cleaned);
  return Number.isFinite(parsed) ? parsed : null;
}

/**
 * Grades a GATE Numerical Answer Type (NAT, a numeric response graded within tolerance) against an expected value.
 *
 * @param rawInput - Raw text entered by the learner (commas and surrounding whitespace are ignored).
 * @param expectedAnswer - Authoritative target value as a number or numeric string.
 * @param tolerance - Allowed absolute error margin (default `0.01`; negative/non-finite values clamp to `0`).
 * @returns Validation flags, parsed numeric value, and rounded absolute delta.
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
