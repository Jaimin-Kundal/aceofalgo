"use client";

import { useCallback, useEffect, useState } from "react";
import { KEYS, readJSON, removeKey, writeJSON } from "@/lib/storage";

/** Learn progress and the submission checklist, saved under aoa.learn. */
export type LearnStore = { v: 1; finished: string[]; checklist: string[] };
const EMPTY: LearnStore = { v: 1, finished: [], checklist: [] };

function read(): LearnStore {
  const raw = readJSON<Partial<LearnStore> | null>(KEYS.learn, null);
  if (!raw || typeof raw !== "object") return EMPTY;
  return {
    v: 1,
    finished: Array.isArray(raw.finished) ? raw.finished.filter((x) => typeof x === "string") : [],
    checklist: Array.isArray(raw.checklist) ? raw.checklist.filter((x) => typeof x === "string") : [],
  };
}

export function resetLearn() {
  removeKey(KEYS.learn);
}

export function useLearn() {
  const [store, setStore] = useState<LearnStore>(EMPTY);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const load = () => setStore(read());
    load();
    setReady(true);
    const onCustom = (e: Event) => (e as CustomEvent).detail === KEYS.learn && load();
    const onStorage = (e: StorageEvent) => e.key === KEYS.learn && load();
    window.addEventListener("aoa-storage", onCustom);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener("aoa-storage", onCustom);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  const save = useCallback((next: LearnStore) => {
    setStore(next);
    writeJSON(KEYS.learn, next);
  }, []);

  const markFinished = useCallback((slug: string, done = true) => {
    const cur = read();
    const finished = done ? [...new Set([...cur.finished, slug])] : cur.finished.filter((s) => s !== slug);
    save({ ...cur, finished });
  }, [save]);

  const toggleCheck = useCallback((id: string) => {
    const cur = read();
    const checklist = cur.checklist.includes(id) ? cur.checklist.filter((x) => x !== id) : [...cur.checklist, id];
    save({ ...cur, checklist });
  }, [save]);

  return { store, ready, markFinished, toggleCheck };
}
