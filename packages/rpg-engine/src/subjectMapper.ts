/**
 * @file Maps GATE CSE subjects and shorthand aliases to Forge RPG attributes.
 * Precompiles short-alias boundary regexes once at module load instead of on each lookup.
 */
import type { ForgeAttribute } from "./types.js";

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

/** Precompiled matchers: short aliases (<= 3 chars) require word boundaries so "cost" does not match "os". */
const COMPILED_RULES: ReadonlyArray<{
  attribute: ForgeAttribute;
  matchers: ReadonlyArray<(normalized: string) => boolean>;
}> = SUBJECT_ATTRIBUTE_PATTERNS.map(({ attribute, keywords }) => ({
  attribute,
  matchers: keywords.map((kw) => {
    if (kw.length <= 3) {
      const pattern = new RegExp(`\\b${kw}\\b`, "i");
      return (normalized: string) => pattern.test(normalized);
    }
    return (normalized: string) => normalized.includes(kw);
  }),
}));

/**
 * Maps a GATE CSE subject name or shorthand alias to one of the three Forge RPG attributes.
 * Falls back to `"Mind"` when empty or unrecognized.
 *
 * @param subject - Raw subject label or shorthand (e.g., `"OS"`, `"Algorithms"`, `"Discrete Mathematics"`).
 * @returns Matching {@link ForgeAttribute} bucket.
 */
export function mapSubjectToAttribute(subject: string): ForgeAttribute {
  const normalized = subject.trim().toLowerCase();
  if (!normalized) {
    return "Mind";
  }

  for (const rule of COMPILED_RULES) {
    if (rule.matchers.some((matches) => matches(normalized))) {
      return rule.attribute;
    }
  }

  return "Mind";
}
