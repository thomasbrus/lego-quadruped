export interface ViewportDisplaySearch {
  axes?: boolean;
  stability?: boolean;
}

function parseOptionalFalseFlag(value: unknown): false | undefined {
  if (value === false || value === "false") {
    return false;
  }
  return undefined;
}

function parseOptionalTrueFlag(value: unknown): true | undefined {
  if (value === true || value === "true") {
    return true;
  }
  return undefined;
}

export function validateViewportDisplaySearch(
  search: Record<string, unknown>
): ViewportDisplaySearch {
  const axes = parseOptionalFalseFlag(search.axes);
  const stability = parseOptionalTrueFlag(search.stability);
  return {
    ...(axes !== undefined ? { axes } : {}),
    ...(stability !== undefined ? { stability } : {}),
  };
}
