import type { PreviewGridMode } from "./part-preview-scene";

export interface PreviewDisplaySearch {
  axes?: boolean;
  grid?: PreviewGridMode;
}

export interface SubmodelDisplaySearch extends PreviewDisplaySearch {
  frame?: boolean;
}

function parseOptionalFalseFlag(value: unknown): false | undefined {
  if (value === false || value === "false") {
    return false;
  }
  return undefined;
}

function parseOptionalGridMode(value: unknown): "stud-edges" | undefined {
  return value === "stud-edges" ? "stud-edges" : undefined;
}

export function validatePreviewDisplaySearch(
  search: Record<string, unknown>
): PreviewDisplaySearch {
  const axes = parseOptionalFalseFlag(search.axes);
  const grid = parseOptionalGridMode(search.grid);
  return {
    ...(axes !== undefined ? { axes } : {}),
    ...(grid !== undefined ? { grid } : {}),
  };
}

export function validateSubmodelDisplaySearch(
  search: Record<string, unknown>
): SubmodelDisplaySearch {
  const base = validatePreviewDisplaySearch(search);
  const frame = parseOptionalFalseFlag(search.frame);
  return {
    ...base,
    ...(frame !== undefined ? { frame } : {}),
  };
}
