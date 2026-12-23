"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { DEFAULT_SETTINGS, normalizeSettings, type Settings } from "@/lib/settings";
import { KEYS, readJSON, writeJSON } from "@/lib/storage";

type Ctx = {
  settings: Settings;
  /** True once saved settings have been read in the browser. */
  ready: boolean;
  update: (patch: Partial<Settings>) => void;
  reset: () => void;
  /** Effective reduced motion: the Settings choice, else the device. */
  reducedMotion: boolean;
  /** Effective theme after "Match device". */
  dark: boolean;
};

const SettingsContext = createContext<Ctx | null>(null);

function subscribeMedia(query: string) {
  return (cb: () => void) => {
    const m = window.matchMedia(query);
    m.addEventListener("change", cb);
    return () => m.removeEventListener("change", cb);
  };
}

function useMedia(query: string, serverValue: boolean) {
  return useSyncExternalStore(
    subscribeMedia(query),
    () => window.matchMedia(query).matches,
    () => serverValue,
  );
}

export function SettingsProvider({ children }: { children: React.ReactNode }) {
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [ready, setReady] = useState(false);
  const deviceReduced = useMedia("(prefers-reduced-motion: reduce)", false);
  const deviceLight = useMedia("(prefers-color-scheme: light)", false);

  useEffect(() => {
    setSettings(normalizeSettings(readJSON(KEYS.settings, {})));
    setReady(true);
    const onStorage = (e: StorageEvent) => {
      if (e.key === KEYS.settings) setSettings(normalizeSettings(readJSON(KEYS.settings, {})));
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const reducedMotion = settings.motion === "reduced" || (settings.motion === "system" && deviceReduced);
  const dark = settings.theme === "dark" || (settings.theme === "system" && !deviceLight);

  // Apply to <html> so CSS tokens follow immediately.
  useEffect(() => {
    if (!ready) return;
    const d = document.documentElement;
    if (settings.theme === "system") delete d.dataset.theme;
    else d.dataset.theme = settings.theme;
    if (settings.table === "house") delete d.dataset.table;
    else d.dataset.table = settings.table;
    if (settings.deck === "four") d.dataset.deck = "four";
    else delete d.dataset.deck;
    if (settings.cardSize === "large") d.dataset.cards = "large";
    else delete d.dataset.cards;
    d.classList.toggle("reduce-motion", reducedMotion);
    d.classList.toggle("motion-full", settings.motion === "full");
  }, [settings, ready, reducedMotion]);

  const update = useCallback((patch: Partial<Settings>) => {
    setSettings((prev) => {
      const next = normalizeSettings({ ...prev, ...patch });
      writeJSON(KEYS.settings, next);
      return next;
    });
  }, []);

  const reset = useCallback(() => {
    writeJSON(KEYS.settings, DEFAULT_SETTINGS);
    setSettings(DEFAULT_SETTINGS);
  }, []);

  const value = useMemo(
    () => ({ settings, ready, update, reset, reducedMotion, dark }),
    [settings, ready, update, reset, reducedMotion, dark],
  );
  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

export function useSettings(): Ctx {
  const ctx = useContext(SettingsContext);
  if (!ctx) throw new Error("useSettings outside SettingsProvider");
  return ctx;
}

export function useReducedMotion(): boolean {
  return useSettings().reducedMotion;
}
