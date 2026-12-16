import type { ForgeAttribute, RankTitle } from "@gate/rpg-engine";

export const FIERY_OCEAN_COLORS = {
  voidBg: "#0b090a",
  surfaceInk: "#011627",
  surfaceDeep: "#010d18",
  borderSubtle: "#034a83",
  textPrimary: "#fdfffc",
  textMuted: "#a4d5fd",
  turquoise: "#41ead4",
  amberGlow: "#ff9f1c",
  cobalt: "#067ddf",
  strawberryRed: "#f71735",
  crimsonDeep: "#d10822",
  emerald: "#43ca00",
} as const;

export const ATTRIBUTE_THEME: Record<
  ForgeAttribute,
  { bg: string; fg: string; border: string; label: string }
> = {
  Mind: {
    bg: "#034a83",
    fg: "#fdfffc",
    border: "#067ddf",
    label: "Mind (CS Core)",
  },
  Craft: {
    bg: "#0c6c5f",
    fg: "#fdfffc",
    border: "#41ead4",
    label: "Craft (Algo & DSA)",
  },
  Discipline: {
    bg: "#704100",
    fg: "#fdfffc",
    border: "#ff9f1c",
    label: "Discipline (Math & GA)",
  },
};

export const RANK_THEME: Record<
  RankTitle,
  { bg: string; fg: string; ring: string; emblem: string }
> = {
  Initiate: { bg: "#011220", fg: "#a4d5fd", ring: "#034a83", emblem: "I" },
  Apprentice: { bg: "#0c6c5f", fg: "#fdfffc", ring: "#41ead4", emblem: "II" },
  Journeyman: { bg: "#034a83", fg: "#fdfffc", ring: "#48aafa", emblem: "III" },
  Artisan: { bg: "#a86200", fg: "#fdfffc", ring: "#ff9f1c", emblem: "IV" },
  Forgemaster: { bg: "#d10822", fg: "#fdfffc", ring: "#f71735", emblem: "V" },
};
