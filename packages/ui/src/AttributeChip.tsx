import type { CSSProperties } from "react";
import type { ForgeAttribute } from "@gate/rpg-engine";
import { ATTRIBUTE_THEME } from "./tokens.js";

/** Props for {@link AttributeChip}. */
export interface AttributeChipProps {
  /** RPG stat bucket (`Mind`, `Craft`, or `Discipline`) to style and label. */
  attribute: ForgeAttribute;
  /** Draws a 2px outer focus ring to highlight a Boss weakness match. */
  emphasized?: boolean;
}

/**
 * Displays a GATE CSE Forge attribute badge with high-contrast Fiery Ocean tokens.
 *
 * @param props - Component props.
 * @returns Styled pill badge carrying `data-attribute` for DOM inspection.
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
    backgroundColor: palette.bg, // Changing palette.bg in tokens.ts updates this attribute chip box background color
    color: palette.fg, // Changing palette.fg in tokens.ts updates this attribute chip text color
    border: `1px solid ${palette.border}`, // Changing palette.border updates this chip outline color
    boxShadow: emphasized ? `0 0 0 2px ${palette.border}` : "none", // Controls the outer focus ring when emphasized
  };

  return (
    <span style={style} data-attribute={attribute}>
      {palette.label}
    </span>
  );
}
