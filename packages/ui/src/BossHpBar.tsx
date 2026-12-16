import type { CSSProperties } from "react";
import type { ForgeAttribute } from "@gate/rpg-engine";
import { AttributeChip } from "./AttributeChip.js";
import { FIERY_OCEAN_COLORS } from "./tokens.js";

export interface BossHpBarProps {
  bossName: string;
  weekNumber: number;
  weakAttribute: ForgeAttribute;
  hpRemaining: number;
  hpMax: number;
}

/**
 * Displays the Weekly GATE Boss encounter bar, remaining HP, and weak-attribute counter cue.
 */
export function BossHpBar({
  bossName,
  weekNumber,
  weakAttribute,
  hpRemaining,
  hpMax,
}: BossHpBarProps) {
  const safeMax = Math.max(1, hpMax);
  const safeHp = Math.max(0, Math.min(safeMax, hpRemaining));
  const hpPct = Math.round((safeHp / safeMax) * 1000) / 10;
  const defeated = safeHp === 0;

  const fillStyle: CSSProperties = {
    width: `${hpPct}%`,
    height: "100%",
    backgroundColor: defeated ? FIERY_OCEAN_COLORS.emerald : FIERY_OCEAN_COLORS.strawberryRed,
    borderRadius: "999px",
  };

  return (
    <section
      className="gate-card"
      style={{
        padding: "16px",
        display: "flex",
        flexDirection: "column",
        gap: "10px",
        borderColor: defeated ? FIERY_OCEAN_COLORS.emerald : FIERY_OCEAN_COLORS.crimsonDeep,
      }}
      aria-label={`Weekly Boss ${bossName}`}
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "12px", flexWrap: "wrap" }}>
        <div>
          <div style={{ fontSize: "12px", color: FIERY_OCEAN_COLORS.textMuted, fontWeight: 600 }}>
            WEEK {weekNumber} BOSS ENCOUNTER
          </div>
          <div style={{ fontSize: "18px", fontWeight: 800 }}>
            {bossName} {defeated ? "· DEFEATED" : ""}
          </div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
          <span style={{ fontSize: "12px", color: FIERY_OCEAN_COLORS.textMuted }}>Weak to:</span>
          <AttributeChip attribute={weakAttribute} emphasized />
        </div>
      </div>

      <div
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={safeMax}
        aria-valuenow={safeHp}
        aria-label="Boss HP remaining"
        style={{
          width: "100%",
          height: "14px",
          borderRadius: "999px",
          backgroundColor: FIERY_OCEAN_COLORS.surfaceDeep,
          border: `1px solid ${FIERY_OCEAN_COLORS.crimsonDeep}`,
          overflow: "hidden",
        }}
      >
        <div className="gate-fill-transition" style={fillStyle} />
      </div>

      <div
        className="gate-tabular"
        style={{ display: "flex", justifyContent: "space-between", fontSize: "12px", color: FIERY_OCEAN_COLORS.textMuted }}
      >
        <span>{defeated ? "Weekly Boss Slain (+Bonus Loot Ready)" : "Weakness match deals 1.5x paper strike"}</span>
        <span>
          {safeHp} / {safeMax} HP ({hpPct}%)
        </span>
      </div>
    </section>
  );
}
