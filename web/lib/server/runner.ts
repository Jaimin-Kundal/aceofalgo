import type { Match } from "@/lib/types";
import type { CompactHand } from "@/lib/poker/encode";
import { houseBot } from "@/lib/poker/roster";
import { ordinal } from "@/lib/format";
import { event } from "@/config/event";
import { store } from "./store";
import { newRating, scoreMatch } from "./ratings";
import { recentGroups, REPEAT_ROUNDS, seatPlayers } from "./seating";
import { requeueLost } from "./jobs";
import type { Job, League, LiveRating, Notice, Player, PlayerReport } from "./types";

/** Longest a step may hold the league before another server may take over. */
const LEASE_MS = 120_000;
const iso = (t = Date.now()) => new Date(t).toISOString();

export const matchId = (l: League, table: number) => `s${l.season}-r${l.round}-t${table}`;
export const canPlay = (p: Player) => p.inPool && p.activeVersion !== null;

async function logProblem(text: string) {
  await store.addLog({ at: iso(), who: "League", text });
}

const playerIds = async () => new Set((await store.listPlayers()).map((p) => p.id));
const readyPlayers = async () => (await store.listPlayers()).filter(canPlay);

/**
 * A running league without any player's bot waits: it has no next round. Call this
 * after a bot became able to play; the first round is then due at once.
 */
export async function wakeLeague(): Promise<void> {
  const l = await store.getLeague();
  if (l.state !== "running" || l.nextRoundAt !== null || l.openRound !== null) return;
  if ((await readyPlayers()).length) await store.updateLeague({ nextRoundAt: iso() }, { round: l.round, state: "running" });
}

/**
 * Starts the next round now: every player's bot that has passed its check is
 * seated and the tables go to the match worker. Returns false when a round is
 * already on, or when there is no such bot yet.
 */
export async function playRound(league: League): Promise<boolean> {
  if (league.openRound !== null) return false;
  const now = Date.now();
  const ready = await readyPlayers();
  if (!ready.length) {
    if (league.state === "running" && (await store.updateLeague({ nextRoundAt: null }, { round: league.round, state: "running" }))) await wakeLeague();
    return false;
  }
  const round = league.round + 1;
  const claimed = await store.updateLeague(
    {
      round,
      busyUntil: iso(now + LEASE_MS),
      nextRoundAt: league.state === "running" ? iso(now + league.roundMinutes * 60_000) : null,
      openRound: round,
    },
    { round: league.round, state: league.state, idleAt: iso(now) },
  );
  if (!claimed) return false;

  try {
    await sendToWorker(claimed, ready);
    await store.updateLeague({ busyUntil: null }, { round });
  } catch (e) {
    await store.updateLeague({ busyUntil: null, openRound: null }, { round });
    await dropTables();
    await logProblem(`Round ${round} failed: ${e instanceof Error ? e.message : "unknown error"}`);
    throw e;
  }
  return true;
}

async function sendToWorker(league: League, ready: Player[]) {
  const [ratings, recent] = await Promise.all([store.listRatings(), store.listMatches(Math.ceil(ready.length / event.rules.seats) * REPEAT_ROUNDS)]);
  const byId = new Map(ready.map((p) => [p.id, p]));
  const at = new Map(ratings.map((r) => [r.botId, r.rating]));
  const tables = seatPlayers([...byId.keys()], (id) => at.get(id) ?? newRating(id).rating, recentGroups(recent, league.round, (id) => !houseBot(id)));
  await store.addJobs(
    tables.map((ids, t): Job => {
      const seats = ids.map((botId) => (byId.has(botId) ? { botId, version: byId.get(botId)!.activeVersion! } : { botId, house: houseBot(botId)!.base }));
      const id = matchId(league, t + 1);
      return { id: `m-${id}`, kind: "match", versionId: null, plan: { matchId: id, season: league.season, round: league.round, table: t + 1, seats }, status: "waiting", attempts: 0, worker: null, leaseUntil: null, error: null, createdAt: iso() };
    }),
  );
}

/**
 * Closes the open round once every table has been played or given up: ratings,
 * matches and players' reports are saved together. Returns true when it did.
 * Interrupted halfway, it can simply run again.
 */
export async function settleRound(): Promise<boolean> {
  await requeueLost();
  const open = await store.getLeague();
  if (open.openRound === null) return false;
  const unfinished = (jobs: Job[]) => jobs.some((j) => j.status === "waiting" || j.status === "running");
  const ofRound = async () => (await store.listJobs()).filter((j) => j.kind === "match" && j.plan!.season === open.season && j.plan!.round === open.openRound);
  if (unfinished(await ofRound())) return false;
  const league = await store.updateLeague({ busyUntil: iso(Date.now() + LEASE_MS) }, { round: open.round, idleAt: iso() });
  if (!league) return false;
  try {
    // Look again now that nobody else is changing this round.
    const jobs = await ofRound();
    if (league.openRound === null || unfinished(jobs)) {
      await store.updateLeague({ busyUntil: null }, { round: open.round });
      return false;
    }
    const played = await saveTables(league, jobs);
    for (const j of jobs.filter((x) => x.status === "failed")) await logProblem(`Round ${league.openRound}, table ${j.plan!.table} could not be played: ${j.error}`);
    await store.updateLeague({ busyUntil: null, openRound: null, ...(played ? { lastRoundAt: iso() } : {}) }, { round: open.round });
    await store.removeJobs(jobs.map((j) => j.id));
    return true;
  } catch (e) {
    await store.updateLeague({ busyUntil: null }, { round: open.round });
    throw e;
  }
}

/** Returns how many tables had a result. */
async function saveTables(league: League, jobs: Job[]): Promise<number> {
  const round = league.openRound!;
  const ratings = new Map((await store.listRatings()).map((r): [string, LiveRating] => [r.botId, r]));
  const matches: Match[] = [];
  const hands: Record<string, CompactHand[]> = {};
  const reports: PlayerReport[] = [];
  const notices: Notice[] = [];
  const seated = new Set<string>();
  // An account may be deleted while its match is played; there is nobody left to report to.
  const here = await playerIds();
  // Ratings are saved in one step, so one that already has this round means the save went through before.
  const savedBefore = jobs.some((j) => j.status === "done" && j.plan!.seats.some((s) => ratings.get(s.botId)?.history.at(-1)?.round === round));

  for (const job of jobs.filter((j) => j.status === "done")) {
    const result = await store.getResult(job.id);
    if (!result) continue;
    const plan = job.plan!;
    const botIds = plan.seats.map((s) => s.botId);
    const playedAt = iso(Date.now() + plan.table);
    const firsts = botIds.filter((id) => !ratings.has(id));
    const m = scoreMatch({ id: plan.matchId, round, table: plan.table, playedAt, botIds, bbBySession: result.bbBySession, handCount: result.hands.length, totalPot: result.totalPot }, ratings);
    matches.push(m);
    hands[plan.matchId] = result.hands;
    plan.seats.forEach((seat, j) => {
      seated.add(seat.botId);
      if (!seat.version || !here.has(seat.botId)) return;
      const rep = result.reports[j];
      const { place, bbWon } = m.seats[j];
      reports.push({ ...rep, id: `${plan.matchId}-${seat.botId}`, playerId: seat.botId, matchId: plan.matchId, round, table: plan.table, version: seat.version, place, bb: bbWon, playedAt });
      if (firsts.includes(seat.botId)) {
        notices.push({ id: `first-s${plan.season}-${seat.botId}`, playerId: seat.botId, at: playedAt, tone: "good", text: `Your bot played its first match and finished ${ordinal(place)}.`, read: false });
      }
      if (rep.outAt !== null) {
        notices.push({ id: `out-${seat.botId}-v${seat.version}`, playerId: seat.botId, at: playedAt, tone: "bad", text: `Version ${seat.version} had too many strikes in round ${round} and folded from hand ${rep.outAt} on. Your match report says why.`, read: false });
      }
    });
  }
  if (!savedBefore && matches.length) {
    await store.saveRound({ season: league.season, matches, hands, ratings: [...seated].map((id) => ratings.get(id)!) });
  }
  // The same ids are written again after an interruption, so nothing doubles up.
  if (reports.length) await store.addReports(reports);
  await store.addNotices(notices);
  return matches.length;
}

/** Gives up on the open round: its tables are dropped and no rating moves. */
export async function cancelRound(): Promise<boolean> {
  const l = await store.getLeague();
  if (l.openRound === null) return false;
  if (!(await store.updateLeague({ openRound: null }, { round: l.round, idleAt: iso() }))) return false;
  await dropTables();
  return true;
}

/** Tells every ranked player where their bot finished. `ranked` is the leaderboard, best first. */
export async function tellResults(ranked: { botId: string }[]): Promise<void> {
  const l = await store.getLeague();
  const here = await playerIds();
  const players = ranked.filter((r) => here.has(r.botId));
  await store.addNotices(
    players.map((r, i): Notice => {
      const text = i ? `The league has ended. Your bot finished ${ordinal(i + 1)} of ${players.length}.` : "The league has ended and your bot is the champion!";
      return { id: `end-s${l.season}-r${l.round}-${r.botId}`, playerId: r.botId, at: iso(), tone: "good", text, read: false };
    }),
  );
}

const dropTables = async () => store.removeJobs((await store.listJobs()).filter((j) => j.kind === "match").map((j) => j.id));

export const isDue = (l: League, now = Date.now()) => l.openRound === null && l.state === "running" && l.nextRoundAt !== null && Date.parse(l.nextRoundAt) <= now;

/** Finishes the open round, or plays one if it is due. Safe to call as often as you like. */
export async function tick(): Promise<boolean> {
  const l = await store.getLeague();
  if (l.openRound !== null) return settleRound();
  return isDue(l) ? playRound(l) : false;
}

/** For the worker's calls: a round that cannot be saved must not keep it from checking uploads. The next call tries again. */
export async function tryTick(): Promise<boolean> {
  try {
    return await tick();
  } catch (e) {
    console.error("The round could not move on:", e);
    return false;
  }
}
