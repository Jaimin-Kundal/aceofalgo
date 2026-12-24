"use server";

import { getRatings } from "@/lib/data";
import { currentAdmin } from "@/lib/server/auth";
import { refreshSite } from "@/lib/server/refresh";
import { canPlay, cancelRound, playRound, tellResults, tick, wakeLeague } from "@/lib/server/runner";
import { retryFailed } from "@/lib/server/jobs";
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
    const waiting = (await store.getLeague()).nextRoundAt === null;
    return { ok: true, message: waiting ? "Matches are on. The first round starts as soon as a player’s bot passes its check." : "Matches are running.", log: "Started matches" };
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
    if (!(await store.listPlayers()).some(canPlay)) return { ok: false, message: "No player’s bot has passed its check yet, so nobody can play." };
    if (!(await playRound(l))) return { ok: false, message: "A round is being played right now. Try again in a moment." };
    return { ok: true, message: `Round ${l.round + 1} has started. Results appear when every table is done.`, log: `Started round ${l.round + 1}` };
  });
}

export async function setRoundMinutes(minutes: number) {
  return asAdmin(async () => {
    if (!ROUND_MINUTES.includes(minutes)) return { ok: false, message: "Choose one of the listed times." };
    const l = await store.getLeague();
    await store.updateLeague({ roundMinutes: minutes, ...(l.nextRoundAt ? { nextRoundAt: new Date(Date.now() + minutes * 60_000).toISOString() } : {}) });
    return { ok: true, message: `A round every ${minutes} min.`, log: `Set a round every ${minutes} min` };
  });
}

export async function endLeague() {
  return asAdmin(async () => {
    // A round finishing later would change a leaderboard that is already final.
    const l = await store.getLeague();
    // A round that starts at this very moment raises the number, so the change is refused.
    if (l.openRound !== null || !(await store.updateLeague({ state: "ended", nextRoundAt: null }, { round: l.round }))) {
      return { ok: false, message: "A round is being played. Wait until it finishes, or cancel it first." };
    }
    await tellResults(await getRatings());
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
    const fresh = { state: "stopped" as const, season: l.season + 1, round: 0, nextRoundAt: null, lastRoundAt: null, openRound: null };
    if (!(await store.updateLeague(fresh, { round: l.round, idleAt: new Date().toISOString() }))) return { ok: false, message: "A round is being played right now. Try again in a moment." };
    await store.clearResults();
    return { ok: true, message: "All results are cleared. Players are kept.", log: "Cleared all results" };
  });
}

export async function setUploadsOpen(open: boolean) {
  return asAdmin(async () => {
    await store.updateLeague({ uploadsOpen: Boolean(open) });
    return { ok: true, message: open ? "Players can upload again." : "Uploads are closed. Every bot plays on as it is.", log: open ? "Opened uploads" : "Closed uploads" };
  });
}

export async function cancelOpenRound() {
  return asAdmin(async () => {
    const { openRound } = await store.getLeague();
    return (await cancelRound()) ? { ok: true, message: `Round ${openRound} is cancelled. No rating moved.`, log: `Cancelled round ${openRound}` } : { ok: false, message: "No round is being played." };
  });
}

export async function retryChecks() {
  return asAdmin(async () => {
    const n = await retryFailed();
    return { ok: true, message: n ? `${n} ${n === 1 ? "check is" : "checks are"} back in the queue.` : "No check needs another try.", ...(n ? { log: `Retried ${n} failed ${n === 1 ? "check" : "checks"}` } : {}) };
  });
}

export async function setInPool(playerId: string, inPool: boolean) {
  return asAdmin(async () => {
    const p = (await store.listPlayers()).find((x) => x.id === playerId);
    if (!p) return { ok: false, message: "That player no longer exists." };
    await store.updatePlayer(p.id, { inPool: Boolean(inPool) });
    const at = new Date().toISOString();
    await store.addNotices([{ id: `pool-${p.id}-${at}`, playerId: p.id, at, tone: inPool ? "good" : "bad", text: inPool ? "An organiser put your bot back in the pool." : "An organiser took your bot out of the pool, so it no longer plays. Ask them why.", read: false }]);
    await wakeLeague();
    return { ok: true, message: `${p.botName} is ${inPool ? "back in" : "out of"} the pool.`, log: `${inPool ? "Returned" : "Removed"} ${p.botName} ${inPool ? "to" : "from"} the pool` };
  });
}
