/**
 * @file Compatibility barrel re-exporting the split `@gate/rpg-engine` math modules.
 * Kept so direct imports from `./forgeMath.js` remain valid after splitting into <= 120-line files.
 */
export { calculateLevelAndRank, xpForLevel } from "./progression.js";
export { mapSubjectToAttribute } from "./subjectMapper.js";
export { calculateAttemptRewards } from "./rewardPreview.js";
export { gradeNatAnswer } from "./natGrader.js";
