export interface PreviewDisplaySearch {
  axes?: boolean;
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

export function validatePreviewDisplaySearch(
  search: Record<string, unknown>
): PreviewDisplaySearch {
  const axes = parseOptionalFalseFlag(search.axes);
  return {
    ...(axes !== undefined ? { axes } : {}),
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
