import type { CSSProperties } from "react";
import { calculateLevelAndRank } from "@gate/rpg-engine";
import { FIERY_OCEAN_COLORS } from "./tokens.js";

/** Props for {@link XpBar}. */
export interface XpBarProps {
  /** Cumulative XP total (negative inputs clamp to `0` inside `calculateLevelAndRank`). */
  totalXp: number;
  /** Active consecutive solve streak; hides the combo badge when `<= 0`. */
  comboCount?: number;
}

/**
 * Displays quadratic Forge XP progression, level floor/ceiling values, and active combo badge.
 * Exposes an ARIA progressbar (accessible progress meter) bound to `progressPct` in `0..100`.
 *
 * @param props - Component props.
 * @returns XP progression card section.
 */
export function XpBar({ totalXp, comboCount = 0 }: XpBarProps) {
  const progress = calculateLevelAndRank(totalXp);
  // Guard denominator against zero if level bounds ever collapse.
  const span = Math.max(1, progress.nextLevelXp - progress.currentLevelFloorXp);

  const trackStyle: CSSProperties = {
    width: "100%",
    height: "12px",
    borderRadius: "999px",
    backgroundColor: FIERY_OCEAN_COLORS.surfaceDeep, // Changing surfaceDeep updates the empty XP progress track background
    border: `1px solid ${FIERY_OCEAN_COLORS.borderSubtle}`, // Changing borderSubtle updates the XP progress track outline
    overflow: "hidden",
  };

  const fillStyle: CSSProperties = {
    width: `${progress.progressPct}%`,
    height: "100%",
    backgroundColor: FIERY_OCEAN_COLORS.turquoise, // Changing turquoise updates the filled XP progress bar color
    borderRadius: "999px",
  };

  return (
    <section
      className="gate-card" // Card box background and border come from .gate-card in tokens.css (--gate-surface-ink / --gate-border-subtle)
      style={{ padding: "16px", display: "flex", flexDirection: "column", gap: "10px" }}
      aria-label="XP Progression"
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: "12px" }}>
        <div>
          <div style={{ fontSize: "12px", color: FIERY_OCEAN_COLORS.textMuted, fontWeight: 600 }}> {/* Changing textMuted updates the card subheading text color */}
            TOTAL EXPERIENCE
          </div>
          <div className="gate-tabular" style={{ fontSize: "22px", fontWeight: 800 }}> {/* Inherits primary text color from .gate-card */}
            {progress.totalXp.toLocaleString()} XP
          </div>
        </div>
        <div style={{ textAlign: "right" }}>
          {comboCount > 0 ? (
            <span
              className="gate-tabular"
              style={{
                display: "inline-block",
                padding: "3px 9px",
                borderRadius: "999px",
                backgroundColor: "#704100", // Changing this updates the solve combo badge box background color
                border: `1px solid ${FIERY_OCEAN_COLORS.amberGlow}`, // Changing amberGlow updates the combo badge border color
                color: FIERY_OCEAN_COLORS.textPrimary, // Changing textPrimary updates the combo badge text color
                fontSize: "12px",
                fontWeight: 700,
              }}
            >
              {comboCount}x Solve Combo
            </span>
          ) : null}
          <div className="gate-tabular" style={{ fontSize: "12px", color: FIERY_OCEAN_COLORS.textMuted, marginTop: "4px" }}> {/* Changing textMuted updates XP-to-next-level text color */}
            {progress.xpToNextLevel.toLocaleString()} XP to Lv. {progress.level + 1}
          </div>
        </div>
      </div>

      <div
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={progress.progressPct}
        aria-label={`Level ${progress.level} progress`}
        style={trackStyle}
      >
        <div className="gate-fill-transition" style={fillStyle} />
      </div>

      <div
        className="gate-tabular"
        style={{
          display: "flex",
          justifyContent: "space-between",
          fontSize: "12px",
          color: FIERY_OCEAN_COLORS.textMuted,
        }}
      >
        <span>
          Level {progress.level} ({progress.rankTitle})
        </span>
        <span>
          {progress.xpIntoLevel.toLocaleString()} / {span.toLocaleString()} XP ({progress.progressPct}%)
        </span>
      </div>
    </section>
  );
}
