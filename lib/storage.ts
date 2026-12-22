/**
 * Browser storage. Every access is wrapped in try/catch: the site must work
 * when storage is blocked or full. Keys never change shape without a
 * conversion of what is already saved.
 */

export const KEYS = {
  settings: "aoa.settings",
  exhibitions: "aoa.exhibitions",
  learn: "aoa.learn",
} as const;

export function readJSON<T>(key: string, fallback: T): T {
  try {
    if (typeof window === "undefined") return fallback;
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function writeJSON(key: string, value: unknown): boolean {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    window.dispatchEvent(new CustomEvent("aoa-storage", { detail: key }));
    return true;
  } catch {
    return false;
  }
}

export function removeKey(key: string): void {
  try {
    window.localStorage.removeItem(key);
    window.dispatchEvent(new CustomEvent("aoa-storage", { detail: key }));
  } catch {
    /* storage unavailable */
  }
}
