import type { CSSProperties } from "react";
import { calculateLevelAndRank } from "@gate/rpg-engine";
import { FIERY_OCEAN_COLORS, RANK_THEME } from "./tokens.js";

/** Props for {@link RankBadge}. */
export interface RankBadgeProps {
  /** Cumulative player XP used to derive level and rank badge tier. */
  totalXp: number;
}

/**
 * Renders the Forge rank tier badge and numeric level computed deterministically from total XP.
 * Hides the Roman numeral emblem from screen readers so assistive tech reads only level and rank.
 *
 * @param props - Component props.
 * @returns Accessible rank pill element.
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
    backgroundColor: theme.bg, // Changing RANK_THEME[rank].bg in tokens.ts updates the rank pill box background color
    color: theme.fg, // Changing RANK_THEME[rank].fg updates the level and rank text color
    border: `1.5px solid ${theme.ring}`, // Changing RANK_THEME[rank].ring updates the rank pill border color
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
    backgroundColor: theme.ring, // Changing RANK_THEME[rank].ring updates the Roman-numeral emblem circle fill color
    color: FIERY_OCEAN_COLORS.voidBg, // Changing voidBg updates the dark numeral text color inside the emblem circle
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
