/**
 * Schematic color palette using Tailwind CSS v4 color tokens (hex values).
 * Intentionally avoids LEGO plastic colors so parts read clearly as technical schematics.
 */
export const SCHEMATIC_COLORS = {
  // Neutral structural tones (Tailwind Slate)
  slate950: 0x020617,
  slate900: 0x0f172a,
  slate800: 0x1e293b,
  slate700: 0x334155,
  slate600: 0x475569,
  slate500: 0x64748b,
  slate400: 0x94a3b8,
  slate300: 0xcbd5e1,
  slate200: 0xe2e8f0,
  slate100: 0xf1f5f9,

  // Accent tones
  sky500: 0x0ea5e9,
  sky400: 0x38bdf8,
  sky300: 0x7dd3fc,

  indigo500: 0x6366f1,
  indigo400: 0x818cf8,
  indigo300: 0xa5b4fc,

  amber500: 0xf59e0b,
  amber400: 0xfbbf24,
  amber300: 0xfcd34d,

  red500: 0xef4444,
  red300: 0xfca5a5,

  emerald400: 0x34d399,
  teal400: 0x2dd4bf,

  // Scene & grid
  sceneBg: 0x0f172a,
  gridMinor: 0x1e293b,
  gridMajor: 0x334155,
} as const;

export interface LegoColorMapping {
  /** BrickLink color ID. */
  bricklinkId: number;
  /** Tailwind CSS fill color (hex). */
  fill: number;
  /** Tailwind CSS schematic edge highlight color (hex). */
  edge: number;
}

/**
 * Mapping from official LEGO / BrickLink colors to their Tailwind schematic equivalents.
 */
export const LEGO_COLORS = {
  white: {
    bricklinkId: 1,
    fill: SCHEMATIC_COLORS.slate100,
    edge: SCHEMATIC_COLORS.slate400,
  },
  yellow: {
    bricklinkId: 3,
    fill: SCHEMATIC_COLORS.amber400,
    edge: SCHEMATIC_COLORS.amber300,
  },
  red: {
    bricklinkId: 5,
    fill: SCHEMATIC_COLORS.red500,
    edge: SCHEMATIC_COLORS.red300,
  },
  blue: {
    bricklinkId: 7,
    fill: SCHEMATIC_COLORS.indigo500,
    edge: SCHEMATIC_COLORS.indigo300,
  },
  lightGray: {
    bricklinkId: 9,
    fill: SCHEMATIC_COLORS.slate300,
    edge: SCHEMATIC_COLORS.slate500,
  },
  black: {
    bricklinkId: 11,
    fill: SCHEMATIC_COLORS.slate800,
    edge: SCHEMATIC_COLORS.slate600,
  },
  darkTurquoise: {
    bricklinkId: 39,
    fill: SCHEMATIC_COLORS.teal400,
    edge: SCHEMATIC_COLORS.emerald400,
  },
  darkBluishGray: {
    bricklinkId: 85,
    fill: SCHEMATIC_COLORS.slate500,
    edge: SCHEMATIC_COLORS.slate700,
  },
  lightBluishGray: {
    bricklinkId: 86,
    fill: SCHEMATIC_COLORS.slate400,
    edge: SCHEMATIC_COLORS.slate600,
  },
  darkAzure: {
    bricklinkId: 153,
    fill: SCHEMATIC_COLORS.sky500,
    edge: SCHEMATIC_COLORS.sky300,
  },
} as const satisfies Record<string, LegoColorMapping>;

export type LegoColorName = keyof typeof LEGO_COLORS;
