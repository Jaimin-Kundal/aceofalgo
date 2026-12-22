/**
 * Generates the Phase 1 sample league with the TypeScript engine, so every
 * hand is legal and replays exactly. Ratings come from the Elo rules in
 * lib/elo.ts, never typed by hand.
 *
 *   npm run generate:data
 */
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import type { BenchmarkRow, Bot, LeagueMeta, Match, Rating } from "../lib/types";
import { HOUSE_BOTS, SAMPLE_BOTS, ALL_BOTS } from "../lib/poker/roster";
import { playMatch, placements } from "../lib/poker/match";
import { encodeHand } from "../lib/poker/encode";
import { cautiousRating, eloDeltas, ELO_START } from "../lib/elo";
import { makeRng, seedFrom, shuffle } from "../lib/poker/rng";

const ROOT = path.resolve(import.meta.dirname, "..");
const DATA = path.join(ROOT, "data");
const ROUNDS = 14;
const TABLES = 2;
const DEALS = 100;
const SESSIONS = 6;
const LAST_ROUND_AT = Date.parse("2026-12-21T17:45:00Z");
const ROUND_MS = 15 * 60 * 1000;

/** Round each sample bot joins the ladder, so the early tables need house fillers. */
const JOINS: Record<string, number> = {};
SAMPLE_BOTS.forEach((b, i) => (JOINS[b.id] = i < 8 ? 1 : i < 10 ? 3 : 5));

const playable = HOUSE_BOTS.filter((b) => !b.isSecret);

type Running = {
  rating: number;
  matches: number;
  places: number[];
  history: { round: number; rating: number }[];
  bb: number;
  hands: number;
  peak: number;
};

function main() {
  const t0 = Date.now();
  rmSync(path.join(DATA, "hands"), { recursive: true, force: true });
  mkdirSync(path.join(DATA, "hands"), { recursive: true });

  const run = new Map<string, Running>();
  const state = (id: string) => {
    if (!run.has(id)) run.set(id, { rating: ELO_START, matches: 0, places: [], history: [], bb: 0, hands: 0, peak: ELO_START });
    return run.get(id)!;
  };

  const matches: Match[] = [];
  const rng = makeRng(seedFrom("ace-of-algo-sample-ladder"));

  for (let round = 1; round <= ROUNDS; round++) {
    const joined = SAMPLE_BOTS.filter((b) => JOINS[b.id] <= round);
    const fillers = shuffle(playable, rng).slice(0, TABLES * 6 - joined.length);
    const field = shuffle([...joined, ...fillers], rng);
    const pre = new Map(field.map((b) => [b.id, state(b.id).rating]));
    const deltas = new Map<string, number>();

    for (let t = 0; t < TABLES; t++) {
      const seats: Bot[] = field.slice(t * 6, t * 6 + 6);
      const id = `r${String(round).padStart(2, "0")}-t${t + 1}`;
      const seed = seedFrom(`deals:${id}`);
      const result = playMatch(id, seats, seed, DEALS, SESSIONS);
      const totals = result.bbBySession.map((s) => s.reduce((a, b) => a + b, 0));
      const places = placements(totals);
      const d = eloDeltas(seats.map((b) => pre.get(b.id)!), totals);
      seats.forEach((b, j) => deltas.set(b.id, d[j]));

      const playedAt = new Date(LAST_ROUND_AT - (ROUNDS - round) * ROUND_MS + t * 1000).toISOString();
      matches.push({
        id,
        kind: "league",
        round,
        table: t + 1,
        playedAt,
        handCount: result.hands.length,
        totalPot: result.totalPot,
        seats: seats.map((b, j) => ({
          botId: b.id,
          place: places[j],
          bbWon: round1(totals[j]),
          bbBySession: result.bbBySession[j].map(round1),
          ratingChange: round1(d[j]),
        })),
      });
      seats.forEach((b, j) => {
        const st = state(b.id);
        st.places.push(places[j]);
        st.bb += totals[j];
        st.hands += result.hands.length;
      });
      writeFileSync(path.join(DATA, "hands", `${id}.json`), JSON.stringify(result.hands.map(encodeHand)));
    }

    for (const b of field) {
      const st = state(b.id);
      st.rating += deltas.get(b.id)!;
      st.matches++;
      st.peak = Math.max(st.peak, st.rating);
      st.history.push({ round, rating: round1(st.rating) });
    }
    process.stdout.write(`round ${round} done (${((Date.now() - t0) / 1000).toFixed(1)} s)\n`);
  }

  // Benchmark: each sample bot against five copies of each house level, on fixed deals.
  const benchSeed = seedFrom("benchmark-deals");
  const benchmark: BenchmarkRow[] = SAMPLE_BOTS.map((bot) => ({
    botId: bot.id,
    byLevel: playable.map((house) => {
      const r = playMatch(`bench-${bot.id}-${house.id}`, [bot, house, house, house, house, house], benchSeed, DEALS, SESSIONS);
      const bb = r.bbBySession[0].reduce((a, b) => a + b, 0);
      return round1((bb / r.hands.length) * 100);
    }),
  }));
  process.stdout.write(`benchmark done (${((Date.now() - t0) / 1000).toFixed(1)} s)\n`);

  const ratings: Rating[] = [...run.entries()].map(([botId, st]) => {
    const bench = benchmark.find((b) => b.botId === botId);
    return {
      botId,
      rating: round1(st.rating),
      matches: st.matches,
      cautious: round1(cautiousRating(st.rating, st.matches)),
      bbPer100: round1((st.bb / Math.max(1, st.hands)) * 100),
      last5: st.places.slice(-5),
      history: st.history,
      badges: bench ? bench.byLevel.map((v, lvl) => (v > 0 ? lvl : -1)).filter((l) => l >= 0) : [],
      peak: round1(st.peak),
    };
  });
  ratings.sort((a, b) => b.cautious - a.cautious);

  matches.sort((a, b) => b.playedAt.localeCompare(a.playedAt));
  const meta: LeagueMeta = { updatedAt: new Date(LAST_ROUND_AT).toISOString(), rounds: ROUNDS, sample: true };

  const write = (name: string, value: unknown) => writeFileSync(path.join(DATA, name), JSON.stringify(value, null, 1) + "\n");
  write("bots.json", ALL_BOTS);
  write("matches.json", matches);
  write("ratings.json", ratings);
  write("benchmark.json", benchmark);
  write("meta.json", meta);
  process.stdout.write(`wrote ${matches.length} matches in ${((Date.now() - t0) / 1000).toFixed(1)} s\n`);
}

function round1(x: number): number {
  return Math.round(x * 10) / 10;
}

main();
