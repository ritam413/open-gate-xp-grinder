import type { CSSProperties } from "react";
import { calculateLevelAndRank } from "@gate/rpg-engine";
import { FIERY_OCEAN_COLORS } from "./tokens.js";

export interface XpBarProps {
  totalXp: number;
  comboCount?: number;
}

/**
 * Displays quadratic Forge XP progression, level floor/ceiling values, and active combo multiplier.
 */
export function XpBar({ totalXp, comboCount = 0 }: XpBarProps) {
  const progress = calculateLevelAndRank(totalXp);
  const span = Math.max(1, progress.nextLevelXp - progress.currentLevelFloorXp);

  const trackStyle: CSSProperties = {
    width: "100%",
    height: "12px",
    borderRadius: "999px",
    backgroundColor: FIERY_OCEAN_COLORS.surfaceDeep,
    border: `1px solid ${FIERY_OCEAN_COLORS.borderSubtle}`,
    overflow: "hidden",
  };

  const fillStyle: CSSProperties = {
    width: `${progress.progressPct}%`,
    height: "100%",
    backgroundColor: FIERY_OCEAN_COLORS.turquoise,
    borderRadius: "999px",
  };

  return (
    <section
      className="gate-card"
      style={{ padding: "16px", display: "flex", flexDirection: "column", gap: "10px" }}
      aria-label="XP Progression"
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: "12px" }}>
        <div>
          <div style={{ fontSize: "12px", color: FIERY_OCEAN_COLORS.textMuted, fontWeight: 600 }}>
            TOTAL EXPERIENCE
          </div>
          <div className="gate-tabular" style={{ fontSize: "22px", fontWeight: 800 }}>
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
                backgroundColor: "#704100",
                border: `1px solid ${FIERY_OCEAN_COLORS.amberGlow}`,
                color: FIERY_OCEAN_COLORS.textPrimary,
                fontSize: "12px",
                fontWeight: 700,
              }}
            >
              {comboCount}x Solve Combo
            </span>
          ) : null}
          <div className="gate-tabular" style={{ fontSize: "12px", color: FIERY_OCEAN_COLORS.textMuted, marginTop: "4px" }}>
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
