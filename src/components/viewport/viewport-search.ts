export interface ViewportDisplaySearch {
  axes?: boolean;
}

function parseOptionalFalseFlag(value: unknown): false | undefined {
  if (value === false || value === "false") {
    return false;
  }
  return undefined;
}

export function validateViewportDisplaySearch(
  search: Record<string, unknown>
): ViewportDisplaySearch {
  const axes = parseOptionalFalseFlag(search.axes);
  return {
    ...(axes !== undefined ? { axes } : {}),
  };
}
