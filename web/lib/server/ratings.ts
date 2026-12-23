import type { Match, MatchSeat } from "@/lib/types";
import { cautiousRating, eloDeltas, ELO_START } from "@/lib/elo";
import { placements } from "@/lib/poker/match";
import { getBenchmarkBadges } from "@/lib/benchmark";
import type { LiveRating } from "./types";

const HISTORY = 300;
const round1 = (x: number) => Math.round(x * 10) / 10;

export function newRating(botId: string): LiveRating {
  return { botId, rating: ELO_START, matches: 0, cautious: 0, bbPer100: 0, last5: [], history: [], badges: getBenchmarkBadges(botId), peak: ELO_START, bb: 0, hands: 0 };
}

type Played = { id: string; round: number; table: number; playedAt: string; botIds: string[]; bbBySession: number[][]; handCount: number; totalPot: number };

/** Turns one finished match into its saved form and moves the ratings of its six bots. */
export function scoreMatch(p: Played, ratings: Map<string, LiveRating>): Match {
  const rating = (id: string) => ratings.get(id) ?? newRating(id);
  const totals = p.bbBySession.map((s) => s.reduce((a, b) => a + b, 0));
  const places = placements(totals);
  const before = p.botIds.map(rating);
  const deltas = eloDeltas(before.map((r) => r.rating), totals);
  before.forEach((r, j) => {
    const next = r.rating + deltas[j];
    const bb = r.bb + totals[j];
    const hands = r.hands + p.handCount;
    // A house bot can sit at several tables in one round; its chart keeps one point per round.
    const history = r.history.at(-1)?.round === p.round ? r.history.slice(0, -1) : r.history;
    ratings.set(r.botId, {
      ...r,
      rating: next,
      matches: r.matches + 1,
      cautious: round1(cautiousRating(next, r.matches + 1)),
      bb,
      hands,
      bbPer100: round1((bb / hands) * 100),
      last5: [...r.last5, places[j]].slice(-5),
      history: [...history, { round: p.round, rating: round1(next) }].slice(-HISTORY),
      peak: Math.max(r.peak, next),
    });
  });
  const seats: MatchSeat[] = p.botIds.map((botId, j) => ({ botId, place: places[j], bbWon: round1(totals[j]), bbBySession: p.bbBySession[j].map(round1), ratingChange: round1(deltas[j]) }));
  return { id: p.id, kind: "league", round: p.round, table: p.table, playedAt: p.playedAt, handCount: p.handCount, totalPot: p.totalPot, seats };
}
