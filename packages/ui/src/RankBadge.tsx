import type { CSSProperties } from "react";
import { calculateLevelAndRank } from "@gate/rpg-engine";
import { RANK_THEME } from "./tokens.js";

export interface RankBadgeProps {
  totalXp: number;
}

/**
 * Renders the Forge rank tier badge and numeric level computed deterministically from total XP.
 */
export function RankBadge({ totalXp }: RankBadgeProps) {
  const { level, rankTitle } = calculateLevelAndRank(totalXp);
  const theme = RANK_THEME[rankTitle];

  const badgeStyle: CSSProperties = {
    display: "inline-flex",
    alignItems: "center",
    gap: "8px",
    padding: "6px 12px",
    borderRadius: "999px",
    backgroundColor: theme.bg,
    color: theme.fg,
    border: `1.5px solid ${theme.ring}`,
    fontWeight: 700,
    fontSize: "13px",
  };

  const emblemStyle: CSSProperties = {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    width: "22px",
    height: "22px",
    borderRadius: "999px",
    backgroundColor: theme.ring,
    color: "#0b090a",
    fontSize: "11px",
    fontWeight: 800,
  };

  return (
    <div style={badgeStyle} aria-label={`Level ${level} ${rankTitle}`}>
      <span style={emblemStyle} aria-hidden="true">
        {theme.emblem}
      </span>
      <span className="gate-tabular">
        Lv. {level} · {rankTitle}
      </span>
    </div>
  );
}
