/**
 * @file Ephemeral local Vite sandbox for visually verifying Stage 1 math and UI primitives together.
 * Uses local React `useState` only, with no Supabase or FastAPI persistence.
 */
import { useState, type CSSProperties } from "react";
import {
  calculateAttemptRewards,
  gradeNatAnswer,
  mapSubjectToAttribute,
  type AttemptRating,
} from "@gate/rpg-engine";
import { AttributeChip, BossHpBar, FIERY_OCEAN_COLORS, RankBadge, XpBar } from "@gate/ui";

const SUBJECTS = [
  "Theory of Computation",
  "Operating Systems",
  "Algorithms",
  "Discrete Mathematics",
  "General Aptitude",
] as const;

const BOSS_HP_MAX = 300;

/**
 * Interactive Stage 1 sandbox wiring `@gate/rpg-engine` preview math to `@gate/ui` components.
 *
 * @returns Root sandbox page element.
 */
export function App() {
  const [totalXp, setTotalXp] = useState(2350);
  const [comboCount, setComboCount] = useState(2);
  const [bossHp, setBossHp] = useState(210);
  const [subject, setSubject] = useState<string>(SUBJECTS[0]);
  const [natInput, setNatInput] = useState("");
  const [lastLog, setLastLog] = useState("Solve the sample GATE NAT question on paper, then apply an attempt.");

  const currentAttribute = mapSubjectToAttribute(subject);
  // Sample question expects 3 states (binary mod-3 DFA) within standard 0.01 NAT tolerance.
  const natResult = gradeNatAnswer(natInput, 3, 0.01);

  /** Simulates one self-graded attempt using fixed quest XP (`120`) and solve time (`95s`). */
  function applyRating(rating: AttemptRating) {
    const reward = calculateAttemptRewards({
      rating,
      questXpReward: 120,
      questionAttribute: currentAttribute,
      bossWeakAttribute: "Mind",
      comboCount,
      solveSeconds: 95,
    });
    setTotalXp((prev) => prev + reward.xpAwarded);
    setComboCount(reward.nextComboCount);
    setBossHp((prev) => Math.max(0, prev - reward.bossDamage));
    setLastLog(
      rating === "failed"
        ? "Rated Failed -> 0 XP, combo reset, 0 Boss damage (cooldown re-queued)."
        : `Rated ${rating.toUpperCase()} (+${reward.xpAwarded} XP @ ${reward.comboMultiplier}x combo, ${reward.bossDamage} Boss DMG${reward.isWeaknessHit ? " CRIT!" : ""})`,
    );
  }

  const buttonBase: CSSProperties = {
    padding: "9px 14px",
    borderRadius: "8px",
    border: "1px solid transparent",
    fontWeight: 700,
    fontSize: "13px",
    cursor: "pointer",
  };

  return (
    <main
      style={{
        maxWidth: "760px",
        margin: "32px auto",
        padding: "0 20px 48px",
        display: "flex",
        flexDirection: "column",
        gap: "18px",
      }}
    >
      {/* Page header / top bar: eyebrow uses turquoise; main H1 inherits primary page text color from index.html */}
      <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "12px" }}>
        <div>
          <div style={{ fontSize: "12px", color: FIERY_OCEAN_COLORS.turquoise, fontWeight: 700, letterSpacing: "0.08em" }}> {/* Changing turquoise updates the top header eyebrow text color */}
            STAGE 1 SANDBOX · PURE ENGINE + FIERY OCEAN UI
          </div>
          <h1 style={{ margin: "4px 0 0", fontSize: "24px", fontWeight: 800 }}>GATE XP Farmer</h1>
        </div>
        <RankBadge totalXp={totalXp} />
      </header>

      <XpBar totalXp={totalXp} comboCount={comboCount} />

      <BossHpBar
        bossName="Automata Leviathan"
        weekNumber={1}
        weakAttribute="Mind"
        hpRemaining={bossHp}
        hpMax={BOSS_HP_MAX}
      />

      {/* Question box container: background and border come from .gate-card in packages/ui/src/tokens.css */}
      <section className="gate-card" style={{ padding: "18px", display: "flex", flexDirection: "column", gap: "14px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "10px" }}>
          <label htmlFor="subject-select" style={{ fontSize: "13px", color: FIERY_OCEAN_COLORS.textMuted, fontWeight: 600 }}> {/* Changing textMuted updates the subject label text color */}
            GATE Subject
            <select
              id="subject-select"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              style={{
                marginLeft: "10px",
                padding: "6px 10px",
                borderRadius: "8px",
                backgroundColor: FIERY_OCEAN_COLORS.surfaceDeep, // Changing surfaceDeep updates the subject dropdown box background
                color: FIERY_OCEAN_COLORS.textPrimary, // Changing textPrimary updates the selected subject text color
                border: `1px solid ${FIERY_OCEAN_COLORS.borderSubtle}`, // Changing borderSubtle updates the dropdown box border
              }}
            >
              {SUBJECTS.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </label>
          <AttributeChip attribute={currentAttribute} emphasized={currentAttribute === "Mind"} />
        </div>

        <p style={{ margin: 0, lineHeight: 1.5, color: FIERY_OCEAN_COLORS.textPrimary }}> {/* Changing textPrimary updates the question prompt text color */}
          <strong>Paper NAT Gate:</strong> What is the minimum number of states in a DFA over{" "}
          <code>{"{0, 1}"}</code> accepting binary strings divisible by 3?
        </p>

        <div style={{ display: "flex", alignItems: "center", gap: "12px", flexWrap: "wrap" }}>
          <input
            aria-label="Paper NAT Answer"
            value={natInput}
            onChange={(e) => setNatInput(e.target.value)}
            placeholder="Type numeric paper result (e.g. 3)"
            style={{
              flex: "1 1 220px",
              padding: "9px 12px",
              borderRadius: "8px",
              backgroundColor: FIERY_OCEAN_COLORS.surfaceDeep, // Changing surfaceDeep updates the NAT answer input box background
              color: FIERY_OCEAN_COLORS.textPrimary, // Changing textPrimary updates the typed answer text color
              border: `1px solid ${FIERY_OCEAN_COLORS.borderSubtle}`, // Changing borderSubtle updates the NAT input box border
            }}
          />
          {/* Changing emerald updates exact-match feedback text color; changing textMuted updates pending/delta feedback text color */}
          <span style={{ fontSize: "13px", color: natResult.isCorrect ? FIERY_OCEAN_COLORS.emerald : FIERY_OCEAN_COLORS.textMuted }}>
            {natInput.trim() === ""
              ? "Waiting for paper answer..."
              : !natResult.isValidNumber
                ? "Enter a finite number"
                : natResult.isCorrect
                  ? "Exact paper match!"
                  : `Delta: ${natResult.delta}`}
          </span>
        </div>

        <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
          <button
            type="button"
            onClick={() => applyRating("easy")}
            // Changing turquoise updates Easy button background; changing voidBg updates Easy button text color
            style={{ ...buttonBase, backgroundColor: FIERY_OCEAN_COLORS.turquoise, color: FIERY_OCEAN_COLORS.voidBg }}
          >
            Rate Easy (+XP · 1.5x Boss)
          </button>
          <button
            type="button"
            onClick={() => applyRating("hard")}
            // Changing amberGlow updates Hard button background; changing voidBg updates Hard button text color
            style={{ ...buttonBase, backgroundColor: FIERY_OCEAN_COLORS.amberGlow, color: FIERY_OCEAN_COLORS.voidBg }}
          >
            Rate Hard (+75% XP · 1.0x Boss)
          </button>
          <button
            type="button"
            onClick={() => applyRating("failed")}
            // Changing crimsonDeep updates Failed button background; changing textPrimary updates Failed button text color
            style={{ ...buttonBase, backgroundColor: FIERY_OCEAN_COLORS.crimsonDeep, color: FIERY_OCEAN_COLORS.textPrimary }}
          >
            Rate Failed (0 XP)
          </button>
          <button
            type="button"
            onClick={() => {
              setTotalXp(2350);
              setComboCount(2);
              setBossHp(BOSS_HP_MAX);
              setNatInput("");
              setLastLog("Reset Stage 1 sandbox state.");
            }}
            style={{
              ...buttonBase,
              backgroundColor: FIERY_OCEAN_COLORS.surfaceDeep, // Changing surfaceDeep updates Reset button box background
              color: FIERY_OCEAN_COLORS.textMuted, // Changing textMuted updates Reset button text color
              borderColor: FIERY_OCEAN_COLORS.borderSubtle, // Changing borderSubtle updates Reset button border color
            }}
          >
            Reset
          </button>
        </div>

        <div style={{ fontSize: "13px", color: FIERY_OCEAN_COLORS.textMuted }} role="status"> {/* Changing textMuted updates the action log text color */}
          {lastLog}
        </div>
      </section>
    </main>
  );
}
