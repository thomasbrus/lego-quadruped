const STORAGE_PREFIX = "lego-quadruped:hmr-camera:";

export type Vec3Tuple = readonly [number, number, number];

export function isVec3Tuple(value: unknown): value is Vec3Tuple {
  return (
    Array.isArray(value) &&
    value.length === 3 &&
    value.every((n) => typeof n === "number" && Number.isFinite(n))
  );
}

function getStorage(enabled: boolean): Storage | null {
  if (!enabled || typeof window === "undefined") {
    return null;
  }
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

export function readHmrCameraState<T>(
  key: string,
  parse: (value: unknown) => T | null,
  enabled = Boolean(import.meta.hot)
): T | null {
  const storage = getStorage(enabled);
  if (!storage) return null;

  try {
    const raw = storage.getItem(STORAGE_PREFIX + key);
    if (!raw) return null;
    return parse(JSON.parse(raw));
  } catch {
    return null;
  }
}

export function writeHmrCameraState<T>(
  key: string,
  state: T,
  enabled = Boolean(import.meta.hot)
): void {
  const storage = getStorage(enabled);
  if (!storage) return;

  try {
    storage.setItem(STORAGE_PREFIX + key, JSON.stringify(state));
  } catch {
    // Ignore storage quota or access errors during development.
  }
}

export function clearHmrCameraState(
  key: string,
  enabled = Boolean(import.meta.hot)
): void {
  const storage = getStorage(enabled);
  if (!storage) return;

  try {
    storage.removeItem(STORAGE_PREFIX + key);
  } catch {
    // Ignore storage access errors during development.
  }
}

export function subscribeBeforeReload(handler: () => void): () => void {
  if (!import.meta.hot || typeof window === "undefined") {
    return () => {};
  }

  import.meta.hot.on("vite:beforeFullReload", handler);
  window.addEventListener("beforeunload", handler);

  return () => {
    import.meta.hot?.off("vite:beforeFullReload", handler);
    window.removeEventListener("beforeunload", handler);
  };
}
