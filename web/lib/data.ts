/**
 * The only module pages use to load league data. Before the first live round it
 * serves the sample league in data/; after that, the real results. Server-side only.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import type { BenchmarkRow, Bot, Hand, HandSummary, LeagueMeta, Match, Rating } from "./types";
import { decodeHand, type CompactHand } from "./poker/encode";
import { botAtSeat } from "./poker/match";
import { store } from "./server/store";
import { NEW_LEAGUE, type League, type Player } from "./server/types";

const DATA_DIR = path.join(process.cwd(), "data");

const cache = new Map<string, unknown>();
function readData<T>(file: string): T {
  if (cache.has(file)) return cache.get(file) as T;
  const value = JSON.parse(readFileSync(path.join(DATA_DIR, file), "utf8")) as T;
  cache.set(file, value);
  return value;
}

/** During a build the database may be out of reach; pages then start from the sample league. */
async function orAtBuild<T>(load: Promise<T>, fallback: T): Promise<T> {
  if (process.env.NEXT_PHASE !== "phase-production-build") return load;
  return load.catch((e) => {
    console.warn("League data not available during the build:", e instanceof Error ? e.message : e);
    return fallback;
  });
}

const league = (): Promise<League> => orAtBuild(store.getLeague(), NEW_LEAGUE);

/** Real results exist once a round has finished. */
const isLive = async () => (await league()).lastRoundAt !== null;

export async function getMeta(): Promise<LeagueMeta> {
  const l = await league();
  const status = { state: l.state, season: l.season, nextRoundAt: l.nextRoundAt, roundMinutes: l.roundMinutes };
  if (l.lastRoundAt) return { updatedAt: l.lastRoundAt, rounds: l.round, sample: false, ...status };
  return { ...readData<{ updatedAt: string; rounds: number }>("meta.json"), sample: true, ...status };
}

/** The built-in bots: the house and the demo entries. */
export function getBuiltInBots(): Bot[] {
  return readData<Bot[]>("bots.json");
}

function playerBot(p: Player): Bot {
  return { id: p.id, name: p.botName, owner: p.name, style: p.style, isHouse: false, isPlayer: true, icon: "hex", avatar: p.avatar };
}

/** Registered players in the pool, newest first. Never includes their email. */
export async function getPlayers(): Promise<Bot[]> {
  const all = await orAtBuild(store.listPlayers(), []);
  return all.filter((p) => p.inPool).map(playerBot).reverse();
}

export async function getBots(): Promise<Bot[]> {
  return [...getBuiltInBots(), ...(await getPlayers())];
}

export async function getBot(id: string): Promise<Bot | undefined> {
  return (await getBots()).find((b) => b.id === id);
}

export async function getBotMap(): Promise<Record<string, Bot>> {
  return Object.fromEntries((await getBots()).map((b) => [b.id, b]));
}

const sampleMatches = () => readData<Match[]>("matches.json");

/** Newest first; the live league lists its latest 120. */
export async function getMatches(limit = 120): Promise<Match[]> {
  return (await isLive()) ? store.listMatches(limit) : sampleMatches().slice(0, limit);
}

export function getSampleMatchIds(): string[] {
  return sampleMatches().map((m) => m.id);
}

export async function getMatch(id: string): Promise<Match | undefined> {
  if (!SAFE_ID.test(id)) return undefined;
  return sampleMatches().find((m) => m.id === id) ?? (await store.getMatch(id)) ?? undefined;
}

export function isSampleMatch(id: string): boolean {
  return sampleMatches().some((m) => m.id === id);
}

export async function getRatings(): Promise<Rating[]> {
  if (!(await isLive())) return readData<Rating[]>("ratings.json");
  const live = await store.listRatings();
  return live.map(({ bb: _bb, hands: _hands, ...r }) => ({ ...r, rating: Math.round(r.rating * 10) / 10 })).sort((a, b) => b.cautious - a.cautious);
}

export function getBenchmark(): BenchmarkRow[] {
  return readData<BenchmarkRow[]>("benchmark.json");
}

const SAFE_ID = /^[a-z0-9-]+$/;

export async function getHands(matchId: string): Promise<Hand[]> {
  if (!SAFE_ID.test(matchId)) return [];
  const hands = isSampleMatch(matchId) ? readData<CompactHand[]>(`hands/${matchId}.json`) : await store.getHands(matchId);
  return hands.map((c) => decodeHand(c, matchId));
}

export async function getHand(matchId: string, index: number): Promise<Hand | undefined> {
  return (await getHands(matchId)).find((h) => h.index === index);
}

/** Bot ids by seat for a hand of this match. */
export function seatBots(match: Match, session: number): string[] {
  return Array.from({ length: 6 }, (_, seat) => match.seats[botAtSeat(seat, session)].botId);
}

export async function getHandSummaries(match: Match): Promise<HandSummary[]> {
  return (await getHands(match.id)).map((h) => {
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
export async function getBotMatches(botId: string): Promise<Match[]> {
  return (await getMatches()).filter((m) => m.seats.some((s) => s.botId === botId));
}
