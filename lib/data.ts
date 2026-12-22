/**
 * The only module that loads league data. Phase 1 reads the sample JSON in
 * data/; swapping to Supabase changes this file alone. Server-side only.
 */
import { readFileSync, existsSync } from "node:fs";
import path from "node:path";
import type { BenchmarkRow, Bot, Hand, HandSummary, LeagueMeta, Match, Rating } from "./types";
import { decodeHand, type CompactHand } from "./poker/encode";
import { botAtSeat } from "./poker/match";

const DATA_DIR = path.join(process.cwd(), "data");

const cache = new Map<string, unknown>();
function readData<T>(file: string): T {
  if (cache.has(file)) return cache.get(file) as T;
  const value = JSON.parse(readFileSync(path.join(DATA_DIR, file), "utf8")) as T;
  cache.set(file, value);
  return value;
}

export function getMeta(): LeagueMeta {
  return readData<LeagueMeta>("meta.json");
}

export function getBots(): Bot[] {
  return readData<Bot[]>("bots.json");
}

export function getBot(id: string): Bot | undefined {
  return getBots().find((b) => b.id === id);
}

export function getBotMap(): Record<string, Bot> {
  return Object.fromEntries(getBots().map((b) => [b.id, b]));
}

/** Newest first. */
export function getMatches(): Match[] {
  return readData<Match[]>("matches.json");
}

export function getMatch(id: string): Match | undefined {
  return getMatches().find((m) => m.id === id);
}

export function getLatestMatches(n: number): Match[] {
  return getMatches().slice(0, n);
}

export function getRatings(): Rating[] {
  return readData<Rating[]>("ratings.json");
}

export function getBenchmark(): BenchmarkRow[] {
  return readData<BenchmarkRow[]>("benchmark.json");
}

const SAFE_ID = /^[a-z0-9-]+$/;

export function getHands(matchId: string): Hand[] {
  if (!SAFE_ID.test(matchId)) return [];
  const file = `hands/${matchId}.json`;
  if (!existsSync(path.join(DATA_DIR, file))) return [];
  return readData<CompactHand[]>(file).map((c) => decodeHand(c, matchId));
}

export function getHand(matchId: string, index: number): Hand | undefined {
  return getHands(matchId).find((h) => h.index === index);
}

/** Bot ids by seat for a hand of this match. */
export function seatBots(match: Match, session: number): string[] {
  return Array.from({ length: 6 }, (_, seat) => match.seats[botAtSeat(seat, session)].botId);
}

export function getHandSummaries(match: Match): HandSummary[] {
  return getHands(match.id).map((h) => {
    const bots = seatBots(match, h.session);
    return {
      index: h.index,
      session: h.session,
      pot: h.result.reduce((a, r) => a + r.won, 0),
      showdown: h.result.some((r) => r.handName),
      winners: h.result.map((r) => ({ seat: r.seat, botId: bots[r.seat], won: r.won, handName: r.handName })),
    };
  });
}

/** Matches a bot played, newest first. */
export function getBotMatches(botId: string): Match[] {
  return getMatches().filter((m) => m.seats.some((s) => s.botId === botId));
}
