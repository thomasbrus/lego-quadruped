export interface PreviewDisplaySearch {
  axes?: boolean;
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
