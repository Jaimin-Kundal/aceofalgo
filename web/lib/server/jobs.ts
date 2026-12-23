import { store } from "./store";
import { wakeLeague } from "./runner";
import type { Job, MatchResult, CheckReport, WorkerInfo } from "./types";

/** A worker that goes silent for this long loses its job to another try. */
const LEASE_MS = 3 * 60_000;
const MAX_ATTEMPTS = 3;
/** Workers report every 30 seconds; after this long without a word the site calls them offline. */
export const OFFLINE_MS = 3 * 60_000;

const iso = (t = Date.now()) => new Date(t).toISOString();
export const isOnline = (w: WorkerInfo, now = Date.now()) => now - Date.parse(w.seenAt) < OFFLINE_MS;

/** Puts jobs back in the queue when their worker has vanished. */
export async function requeueLost(): Promise<void> {
  const now = iso();
  for (const j of await store.listJobs()) {
    if (j.status === "running" && j.leaseUntil && j.leaseUntil < now) await giveBack(j, `Worker ${j.worker} stopped responding`);
  }
}

async function giveBack(j: Job, error: string): Promise<boolean> {
  const over = j.attempts >= MAX_ATTEMPTS;
  const changed = await store.updateJob(j.id, { status: over ? "failed" : "waiting", worker: null, leaseUntil: null, error: error.slice(0, 300) }, { status: "running", attempts: j.attempts });
  if (changed && j.versionId) await store.updateVersion(j.versionId, { status: "waiting" });
  if (changed && over) await store.addLog({ at: iso(), who: "League", text: `${j.versionId ? `Check of ${j.versionId}` : `Match ${j.plan?.matchId}`} failed ${MAX_ATTEMPTS} times: ${error.slice(0, 200)}` });
  return changed;
}

/** Hands the next job to a worker: checks first, so players hear back quickly. */
export async function claimJob(worker: string): Promise<Job | null> {
  await requeueLost();
  const waiting = (await store.listJobs()).filter((j) => j.status === "waiting");
  const ordered = [...waiting.filter((j) => j.kind === "check"), ...waiting.filter((j) => j.kind === "match")];
  for (const j of ordered) {
    const mine = { status: "running" as const, worker, leaseUntil: iso(Date.now() + LEASE_MS), attempts: j.attempts + 1 };
    // Another worker may take it first; then try the next one.
    if (!(await store.updateJob(j.id, mine, { status: "waiting", attempts: j.attempts }))) continue;
    if (j.versionId) await store.updateVersion(j.versionId, { status: "checking" });
    return { ...j, ...mine };
  }
  return null;
}

const running = async (id: string, worker: string) => (await store.listJobs()).find((j) => j.id === id && j.status === "running" && j.worker === worker) ?? null;

/** Keeps a job with its worker. False when the job is no longer theirs, so they can stop. */
export async function keepJob(id: string, worker: string): Promise<boolean> {
  return store.updateJob(id, { leaseUntil: iso(Date.now() + LEASE_MS) }, { status: "running", worker });
}

export async function finishMatch(id: string, worker: string, result: MatchResult): Promise<boolean> {
  if (!(await running(id, worker))) return false;
  await store.saveResult(id, result);
  return store.updateJob(id, { status: "done", leaseUntil: null, error: null }, { status: "running", worker });
}

/** Saves a check. A version that passes plays from the next round, unless a newer one already does. */
export async function finishCheck(id: string, worker: string, ok: boolean, report: CheckReport): Promise<boolean> {
  const job = await running(id, worker);
  const v = job?.versionId ? await store.getVersion(job.versionId) : null;
  if (!job || !v) return false;
  const player = (await store.listPlayers()).find((p) => p.id === v.playerId);
  await store.updateVersion(v.id, { status: ok ? "passed" : "rejected", checkedAt: iso(), report });
  const current = player?.activeVersion ?? null;
  if (ok && v.number > (current ?? 0)) await store.updatePlayer(v.playerId, { activeVersion: v.number });
  if (ok) await wakeLeague();
  const text = ok ? `Version ${v.number} passed its check and plays from the next round.` : `Version ${v.number} did not pass its check.${current ? ` Version ${current} keeps playing.` : ""}`;
  await store.addNotices([{ id: `check-${v.id}`, playerId: v.playerId, at: iso(), tone: ok ? "good" : "bad", text, read: false }]);
  await store.removeJobs([id]);
  return true;
}

/** The worker hit a problem of ours, not of the bot: try again, a few times at most. */
export async function failJob(id: string, worker: string, error: string): Promise<boolean> {
  const job = await running(id, worker);
  return job ? giveBack(job, error) : false;
}

/** Organisers send checks that gave up back to the queue. Failed matches end with their round. */
export async function retryFailed(): Promise<number> {
  const failed = (await store.listJobs()).filter((j) => j.status === "failed" && j.kind === "check");
  let n = 0;
  for (const j of failed) if (await store.updateJob(j.id, { status: "waiting", attempts: 0, error: null }, { status: "failed" })) n++;
  return n;
}
