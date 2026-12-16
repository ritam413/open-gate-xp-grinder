import type { CSSProperties } from "react";
import type { ForgeAttribute } from "@gate/rpg-engine";
import { ATTRIBUTE_THEME } from "./tokens.js";

export interface AttributeChipProps {
  attribute: ForgeAttribute;
  emphasized?: boolean;
}

/**
 * Displays a GATE CSE Forge attribute badge (Mind, Craft, or Discipline) with high-contrast tokens.
 */
export function AttributeChip({ attribute, emphasized = false }: AttributeChipProps) {
  const palette = ATTRIBUTE_THEME[attribute];
  const style: CSSProperties = {
    display: "inline-flex",
    alignItems: "center",
    gap: "6px",
    padding: "4px 10px",
    borderRadius: "999px",
    fontSize: "12px",
    fontWeight: 600,
    letterSpacing: "0.02em",
    backgroundColor: palette.bg,
    color: palette.fg,
    border: `1px solid ${palette.border}`,
    boxShadow: emphasized ? `0 0 0 2px ${palette.border}` : "none",
  };

  return (
    <span style={style} data-attribute={attribute}>
      {palette.label}
    </span>
  );
}
