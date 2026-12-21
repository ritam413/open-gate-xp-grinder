/**
 * @file Coolors Fiery Ocean palette and semantic theme maps for `@gate/ui`.
 * All foreground/background pairs are chosen to satisfy WCAG 2.1 AA contrast (>= 4.5:1).
 */
import type { ForgeAttribute, RankTitle } from "@gate/rpg-engine";

/** Raw Fiery Ocean color palette tokens shared across surfaces, borders, and status bars. */
export const FIERY_OCEAN_COLORS = {
  voidBg: "#0b090a", // Changing this updates the main page background color and dark text on bright buttons/emblems
  surfaceInk: "#011627", // Changing this updates card, panel, and navbar box background color
  surfaceDeep: "#010d18", // Changing this updates recessed input boxes, select dropdowns, and progress track backgrounds
  borderSubtle: "#034a83", // Changing this updates default card box borders, input borders, and track outlines
  textPrimary: "#fdfffc", // Changing this updates primary headings, question prompts, and main value text color
  textMuted: "#a4d5fd", // Changing this updates secondary labels, captions, helper text, and status log text color
  turquoise: "#41ead4", // Changing this updates the XP bar fill, Easy action button, and header eyebrow text color
  amberGlow: "#ff9f1c", // Changing this updates the Hard action button fill and combo badge border color
  cobalt: "#067ddf", // Changing this updates Mind accents and primary blue border highlights
  strawberryRed: "#f71735", // Changing this updates the active Boss HP bar fill color
  crimsonDeep: "#d10822", // Changing this updates the Boss card border, Boss track border, and Failed button fill
  emerald: "#43ca00", // Changing this updates the defeated Boss HP fill/border and exact-match text color
} as const;

/**
 * Visual badge tokens (`bg` = chip box fill, `fg` = chip text color, `border` = chip outline and ring)
 * keyed by {@link ForgeAttribute}.
 */
export const ATTRIBUTE_THEME: Record<
  ForgeAttribute,
  { bg: string; fg: string; border: string; label: string }
> = {
  Mind: {
    bg: "#034a83", // Changing this updates Mind badge box background color
    fg: "#fdfffc", // Changing this updates Mind badge text color
    border: "#067ddf", // Changing this updates Mind badge border and weakness glow ring
    label: "Mind (CS Core)",
  },
  Craft: {
    bg: "#0c6c5f", // Changing this updates Craft badge box background color
    fg: "#fdfffc", // Changing this updates Craft badge text color
    border: "#41ead4", // Changing this updates Craft badge border and weakness glow ring
    label: "Craft (Algo & DSA)",
  },
  Discipline: {
    bg: "#704100", // Changing this updates Discipline badge box background color
    fg: "#fdfffc", // Changing this updates Discipline badge text color
    border: "#ff9f1c", // Changing this updates Discipline badge border and weakness glow ring
    label: "Discipline (Math & GA)",
  },
};

/**
 * Pill colors (`bg` = rank pill background, `fg` = rank text color, `ring` = border & emblem circle fill)
 * keyed by {@link RankTitle}.
 */
export const RANK_THEME: Record<
  RankTitle,
  { bg: string; fg: string; ring: string; emblem: string }
> = {
  Initiate: { bg: "#011220", fg: "#a4d5fd", ring: "#034a83", emblem: "I" }, // Level 1-4 badge fill, text, and border ring
  Apprentice: { bg: "#0c6c5f", fg: "#fdfffc", ring: "#41ead4", emblem: "II" }, // Level 5-9 badge fill, text, and border ring
  Journeyman: { bg: "#034a83", fg: "#fdfffc", ring: "#48aafa", emblem: "III" }, // Level 10-19 badge fill, text, and border ring
  Artisan: { bg: "#a86200", fg: "#fdfffc", ring: "#ff9f1c", emblem: "IV" }, // Level 20-34 badge fill, text, and border ring
  Forgemaster: { bg: "#d10822", fg: "#fdfffc", ring: "#f71735", emblem: "V" }, // Level 35+ badge fill, text, and border ring
};
