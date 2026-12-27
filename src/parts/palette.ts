/**
 * Schematic color palette using Tailwind CSS v4 color tokens (hex values).
 * Intentionally avoids LEGO plastic colors so parts read clearly as technical schematics.
 */
export const SCHEMATIC_COLORS = {
  // Neutral structural tones (Tailwind Slate / Zinc)
  slate950: 0x020617,
  slate900: 0x0f172a,
  slate800: 0x1e293b,
  slate700: 0x334155,
  slate600: 0x475569,
  slate500: 0x64748b,
  slate400: 0x94a3b8,
  slate300: 0xcbd5e1,
  slate200: 0xe2e8f0,

  // Accent tones by functional role
  sky400: 0x38bdf8,
  sky500: 0x0ea5e9,
  sky300: 0x7dd3fc,

  indigo400: 0x818cf8,
  indigo500: 0x6366f1,
  indigo300: 0xa5b4fc,

  amber400: 0xfbbf24,
  amber500: 0xf59e0b,
  amber300: 0xfcd34d,

  emerald400: 0x34d399,
  teal400: 0x2dd4bf,

  // Scene & grid
  sceneBg: 0x0f172a,
  gridMinor: 0x1e293b,
  gridMajor: 0x334155,
} as const;
