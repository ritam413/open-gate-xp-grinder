import type { CSSProperties } from "react";
import type { ForgeAttribute } from "@gate/rpg-engine";
import { AttributeChip } from "./AttributeChip.js";
import { FIERY_OCEAN_COLORS } from "./tokens.js";

/** Props for {@link BossHpBar}. */
export interface BossHpBarProps {
  /** Display name of the current Weekly Boss (e.g., `"Automata Leviathan"`). */
  bossName: string;
  /** ISO year-week index or sequential encounter week label. */
  weekNumber: number;
  /** Attribute that deals `1.5x` critical damage to this boss. */
  weakAttribute: ForgeAttribute;
  /** Current boss hit points (clamped into `0..hpMax`). */
  hpRemaining: number;
  /** Maximum boss hit points (clamped to at least `1` to avoid divide-by-zero). */
  hpMax: number;
}

/**
 * Displays the Weekly GATE Boss encounter bar, remaining HP, and weak-attribute counter cue.
 * Switches fill and border accents from crimson to emerald once `hpRemaining` reaches `0`.
 *
 * @param props - Component props.
 * @returns Boss encounter card section with an accessible `progressbar`.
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
    // Changing emerald updates the defeated Boss HP bar fill; changing strawberryRed updates the active Boss HP bar fill
    backgroundColor: defeated ? FIERY_OCEAN_COLORS.emerald : FIERY_OCEAN_COLORS.strawberryRed,
    borderRadius: "999px",
  };

  return (
    <section
      className="gate-card" // Card box background comes from .gate-card in tokens.css (--gate-surface-ink)
      style={{
        padding: "16px",
        display: "flex",
        flexDirection: "column",
        gap: "10px",
        // Changing emerald/crimsonDeep updates this Boss encounter card box border color
        borderColor: defeated ? FIERY_OCEAN_COLORS.emerald : FIERY_OCEAN_COLORS.crimsonDeep,
      }}
      aria-label={`Weekly Boss ${bossName}`}
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "12px", flexWrap: "wrap" }}>
        <div>
          <div style={{ fontSize: "12px", color: FIERY_OCEAN_COLORS.textMuted, fontWeight: 600 }}> {/* Changing textMuted updates the week subtitle text color */}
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
          backgroundColor: FIERY_OCEAN_COLORS.surfaceDeep, // Changing surfaceDeep updates the empty Boss HP track background
          border: `1px solid ${FIERY_OCEAN_COLORS.crimsonDeep}`, // Changing crimsonDeep updates the Boss HP track border color
          overflow: "hidden",
        }}
      >
        <div className="gate-fill-transition" style={fillStyle} />
      </div>

      <div
        className="gate-tabular"
        style={{ display: "flex", justifyContent: "space-between", fontSize: "12px", color: FIERY_OCEAN_COLORS.textMuted }} // Changing textMuted updates footer hint and HP counter text color
      >
        <span>{defeated ? "Weekly Boss Slain (+Bonus Loot Ready)" : "Weakness match deals 1.5x paper strike"}</span>
        <span>
          {safeHp} / {safeMax} HP ({hpPct}%)
        </span>
      </div>
    </section>
  );
}
