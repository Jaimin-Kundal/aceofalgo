"use client";

import { useSyncExternalStore } from "react";
import type { AvatarConfig } from "@/lib/avatar";

export type Me = { botName: string | null; avatar: AvatarConfig | null; admin: boolean; unread: number };

let me: Me | null = null;
let asked = false;
const listeners = new Set<() => void>();

function set(next: Me | null) {
  me = next;
  listeners.forEach((l) => l());
}

/** Ask the server who is signed in. Visitors without the sign-in hint never send a request. */
export function refreshMe() {
  asked = true;
  if (!document.cookie.split("; ").includes("aoa_in=1")) return set(null);
  fetch("/api/me")
    .then((r) => (r.ok ? r.json() : null))
    .then(set, () => {});
}

function subscribe(l: () => void) {
  listeners.add(l);
  if (!asked) refreshMe();
  return () => listeners.delete(l);
}

export const useMe = () =>
  useSyncExternalStore(
    subscribe,
    () => me,
    () => null,
  );
