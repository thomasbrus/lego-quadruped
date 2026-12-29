export type ViewportOrientationMode = "upright" | "inverted";

export interface ViewportDisplaySearch {
  axes?: boolean;
  orientation?: Exclude<ViewportOrientationMode, "upright">;
}

function parseOptionalBooleanFlag(value: unknown): boolean | undefined {
  if (value === true || value === "true") {
    return true;
  }
  if (value === false || value === "false") {
    return false;
  }
  return undefined;
}

function parseOptionalOrientation(
  value: unknown
): Exclude<ViewportOrientationMode, "upright"> | undefined {
  if (value === "inverted") {
    return value;
  }
  return undefined;
}

export function validateViewportDisplaySearch(
  search: Record<string, unknown>
): ViewportDisplaySearch {
  const axes = parseOptionalBooleanFlag(search.axes);
  const orientation = parseOptionalOrientation(search.orientation);
  return {
    ...(axes !== undefined ? { axes } : {}),
    ...(orientation !== undefined ? { orientation } : {}),
  };
}
