import type { Bot, Match } from "@/lib/types";
import { cautiousRating, eloDeltas, ELO_START } from "@/lib/elo";
import { encodeHand, type CompactHand } from "@/lib/poker/encode";
import { placements, playMatch } from "@/lib/poker/match";
import { PLAYABLE_BOTS } from "@/lib/poker/roster";
import { getBenchmarkBadges } from "@/lib/benchmark";
import { event } from "@/config/event";
import { store } from "./store";
import type { League, LiveRating } from "./types";

const SEATS = event.rules.seats;
/** Longest a round may hold the league before another server may take over. */
const LEASE_MS = 120_000;
const HISTORY = 300;

const round1 = (x: number) => Math.round(x * 10) / 10;
const breathe = () => new Promise((r) => setImmediate(r));

function newRating(botId: string): LiveRating {
  return { botId, rating: ELO_START, matches: 0, cautious: 0, bbPer100: 0, last5: [], history: [], badges: getBenchmarkBadges(botId), peak: ELO_START, bb: 0, hands: 0 };
}

/**
 * Seats for one round, from the single pool: bots with the fewest matches play
 * first, ties at random, then everyone drawn is shuffled across the tables.
 * Until bot uploads open, the pool that plays is the built-in bots.
 */
export function drawTables(bots: Bot[], played: (id: string) => number, random: () => number = Math.random): Bot[][] {
  const keyed = bots.map((b) => ({ b, m: played(b.id), r: random() })).sort((x, y) => x.m - y.m || x.r - y.r);
  const count = Math.floor(bots.length / SEATS);
  const field = keyed
    .slice(0, count * SEATS)
    .map((x) => ({ b: x.b, r: random() }))
    .sort((x, y) => x.r - y.r)
    .map((x) => x.b);
  return Array.from({ length: count }, (_, t) => field.slice(t * SEATS, (t + 1) * SEATS));
}

/** Plays the next round now. Returns false when another server is already on it. */
export async function playRound(league: League): Promise<boolean> {
  const now = Date.now();
  const claimed = await store.updateLeague(
    {
      round: league.round + 1,
      busyUntil: new Date(now + LEASE_MS).toISOString(),
      nextRoundAt: league.state === "running" ? new Date(now + league.roundMinutes * 60_000).toISOString() : null,
    },
    { round: league.round, state: league.state, idleAt: new Date(now).toISOString() },
  );
  if (!claimed) return false;

  try {
    const ratings = new Map((await store.listRatings()).map((r) => [r.botId, r]));
    const rating = (id: string) => ratings.get(id) ?? newRating(id);
    const tables = drawTables(PLAYABLE_BOTS, (id) => rating(id).matches);
    const matches: Match[] = [];
    const hands: Record<string, CompactHand[]> = {};
    const changed: LiveRating[] = [];

    for (const [t, seats] of tables.entries()) {
      const id = `s${claimed.season}-r${claimed.round}-t${t + 1}`;
      const run = playMatch(id, seats, Math.floor(Math.random() * 2 ** 31), event.rules.dealsPerMatch, event.rules.sessionsPerMatch);
      const totals = run.bbBySession.map((s) => s.reduce((a, b) => a + b, 0));
      const places = placements(totals);
      const deltas = eloDeltas(seats.map((b) => rating(b.id).rating), totals);
      hands[id] = run.hands.map(encodeHand);
      matches.push({
        id,
        kind: "league",
        round: claimed.round,
        table: t + 1,
        playedAt: new Date(now + t).toISOString(),
        handCount: run.hands.length,
        totalPot: run.totalPot,
        seats: seats.map((b, j) => ({ botId: b.id, place: places[j], bbWon: round1(totals[j]), bbBySession: run.bbBySession[j].map(round1), ratingChange: round1(deltas[j]) })),
      });
      seats.forEach((b, j) => {
        const r = rating(b.id);
        const next = r.rating + deltas[j];
        const bb = r.bb + totals[j];
        const played = r.hands + run.hands.length;
        changed.push({
          ...r,
          rating: next,
          matches: r.matches + 1,
          cautious: round1(cautiousRating(next, r.matches + 1)),
          bb,
          hands: played,
          bbPer100: round1((bb / played) * 100),
          last5: [...r.last5, places[j]].slice(-5),
          history: [...r.history, { round: claimed.round, rating: round1(next) }].slice(-HISTORY),
          peak: Math.max(r.peak, next),
        });
      });
      await breathe();
    }
    await store.saveRound({ season: claimed.season, matches, hands, ratings: changed });
    await store.updateLeague({ busyUntil: null, lastRoundAt: new Date().toISOString() }, { round: claimed.round });
  } catch (e) {
    await store.updateLeague({ busyUntil: null }, { round: claimed.round });
    await store.addLog({ at: new Date().toISOString(), who: "League", text: `Round ${claimed.round} failed: ${e instanceof Error ? e.message : "unknown error"}` });
    throw e;
  }
  return true;
}

export const isDue = (l: League, now = Date.now()) => l.state === "running" && l.nextRoundAt !== null && Date.parse(l.nextRoundAt) <= now;

/** Plays a round if one is due. Safe to call as often as you like. */
export async function tick(): Promise<boolean> {
  const l = await store.getLeague();
  return isDue(l) ? playRound(l) : false;
}
