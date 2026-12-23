"use client";

import { useEffect, useState } from "react";
import type { Hand, Match } from "@/lib/types";
import { decodeHand, encodeHand, type CompactHand } from "@/lib/poker/encode";
import { KEYS, readJSON, removeKey, writeJSON } from "@/lib/storage";

/**
 * Exhibition sessions saved from the Arena, kept in the browser under
 * aoa.exhibitions: at most 50 sessions, oldest dropped first.
 */
export const MAX_SESSIONS = 50;

export type StoredExhibition = { match: Match; hands: CompactHand[] };
type Store = { v: 1; sessions: StoredExhibition[] };

function read(): Store {
  const raw = readJSON<Store | StoredExhibition[] | null>(KEYS.exhibitions, null);
  if (!raw) return { v: 1, sessions: [] };
  // Accept a bare array too, in case an older shape was saved.
  if (Array.isArray(raw)) return { v: 1, sessions: raw };
  return { v: 1, sessions: Array.isArray(raw.sessions) ? raw.sessions : [] };
}

export function loadExhibitions(): StoredExhibition[] {
  return read().sessions;
}

export function saveExhibition(match: Match, hands: Hand[]): boolean {
  const store = read();
  const rest = store.sessions.filter((s) => s.match.id !== match.id);
  const next = [{ match, hands: hands.map(encodeHand) }, ...rest].slice(0, MAX_SESSIONS);
  return writeJSON(KEYS.exhibitions, { v: 1, sessions: next });
}

export function deleteExhibitions(): void {
  removeKey(KEYS.exhibitions);
}

export function getExhibition(id: string): { match: Match; hands: Hand[] } | null {
  const found = read().sessions.find((s) => s.match.id === id);
  if (!found) return null;
  return { match: found.match, hands: found.hands.map((c) => decodeHand(c, id)) };
}

/** Saved sessions, kept in sync when another tab or Settings changes them. */
export function useExhibitions(): StoredExhibition[] | null {
  const [list, setList] = useState<StoredExhibition[] | null>(null);
  useEffect(() => {
    const load = () => setList(loadExhibitions());
    load();
    const onCustom = (e: Event) => {
      if ((e as CustomEvent).detail === KEYS.exhibitions) load();
    };
    const onStorage = (e: StorageEvent) => {
      if (e.key === KEYS.exhibitions) load();
    };
    window.addEventListener("aoa-storage", onCustom);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener("aoa-storage", onCustom);
      window.removeEventListener("storage", onStorage);
    };
  }, []);
  return list;
}
