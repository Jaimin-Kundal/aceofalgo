"use server";

import { currentAdmin } from "@/lib/server/auth";
import { refreshSite } from "@/lib/server/refresh";
import { playRound, tick } from "@/lib/server/runner";
import { store } from "@/lib/server/store";
import { ROUND_MINUTES } from "@/features/admin/options";

export type AdminResult = { ok: boolean; message: string };

/** Checks the organiser, runs the change, writes it to the log and refreshes every page. */
async function asAdmin(run: (who: string) => Promise<AdminResult & { log?: string }>): Promise<AdminResult> {
  const admin = await currentAdmin();
  if (!admin) return { ok: false, message: "Only organisers can do this. Sign in again." };
  try {
    const { log, ...r } = await run(admin.email);
    if (log) await store.addLog({ at: new Date().toISOString(), who: admin.email, text: log });
    refreshSite();
    return r;
  } catch (e) {
    console.error("Admin action failed:", e);
    return { ok: false, message: "That did not work. Check the server log and try again." };
  }
}

export async function startMatches() {
  return asAdmin(async () => {
    const l = await store.getLeague();
    if (l.state === "ended") return { ok: false, message: "The league has ended. Reopen it first." };
    if (l.state === "running") return { ok: true, message: "Matches are already running." };
    await store.updateLeague({ state: "running", nextRoundAt: new Date().toISOString() });
    await tick();
    return { ok: true, message: "Matches are running.", log: "Started matches" };
  });
}

export async function stopMatches() {
  return asAdmin(async () => {
    await store.updateLeague({ state: "stopped", nextRoundAt: null });
    return { ok: true, message: "Matches are stopped. A round already being played will finish.", log: "Stopped matches" };
  });
}

export async function playOneRound() {
  return asAdmin(async () => {
    const l = await store.getLeague();
    if (l.state === "ended") return { ok: false, message: "The league has ended. Reopen it first." };
    const played = await playRound(l);
    return played ? { ok: true, message: `Round ${l.round + 1} is finished.`, log: `Played round ${l.round + 1}` } : { ok: false, message: "A round is being played right now. Try again in a moment." };
  });
}

export async function setRoundMinutes(minutes: number) {
  return asAdmin(async () => {
    if (!ROUND_MINUTES.includes(minutes)) return { ok: false, message: "Choose one of the listed times." };
    const l = await store.getLeague();
    await store.updateLeague({ roundMinutes: minutes, ...(l.state === "running" ? { nextRoundAt: new Date(Date.now() + minutes * 60_000).toISOString() } : {}) });
    return { ok: true, message: `A round every ${minutes} min.`, log: `Set a round every ${minutes} min` };
  });
}

export async function endLeague() {
  return asAdmin(async () => {
    await store.updateLeague({ state: "ended", nextRoundAt: null });
    return { ok: true, message: "The league has ended. The leaderboard is final.", log: "Ended the league" };
  });
}

export async function reopenLeague() {
  return asAdmin(async () => {
    await store.updateLeague({ state: "stopped", nextRoundAt: null });
    return { ok: true, message: "The league is open again. Matches are stopped until you start them.", log: "Reopened the league" };
  });
}

/** Removes every live match and rating. Players and their avatars stay. */
export async function clearResults(confirmation: string) {
  return asAdmin(async () => {
    if (confirmation !== "CLEAR") return { ok: false, message: "Type CLEAR to confirm." };
    const l = await store.getLeague();
    if (l.busyUntil && Date.parse(l.busyUntil) > Date.now()) return { ok: false, message: "A round is being played right now. Try again in a moment." };
    await store.updateLeague({ state: "stopped", season: l.season + 1, round: 0, nextRoundAt: null, lastRoundAt: null });
    await store.clearResults();
    return { ok: true, message: "All results are cleared. Players are kept.", log: "Cleared all results" };
  });
}

export async function setInPool(playerId: string, inPool: boolean) {
  return asAdmin(async () => {
    const p = (await store.listPlayers()).find((x) => x.id === playerId);
    if (!p) return { ok: false, message: "That player no longer exists." };
    await store.updatePlayer(p.id, { inPool: Boolean(inPool) });
    return { ok: true, message: `${p.botName} is ${inPool ? "back in" : "out of"} the pool.`, log: `${inPool ? "Returned" : "Removed"} ${p.botName} ${inPool ? "to" : "from"} the pool` };
  });
}
