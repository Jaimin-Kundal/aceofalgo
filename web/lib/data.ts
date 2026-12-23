/** The only module pages use to load league data. Server-side only. */
import type { Bot, Hand, HandSummary, LeagueMeta, Match, Rating } from "./types";
import { decodeHand } from "./poker/encode";
import { botAtSeat } from "./poker/match";
import { HOUSE_BOTS } from "./poker/roster";
import { store } from "./server/store";
import { NEW_LEAGUE, type League, type Player } from "./server/types";

/** During a build the database may be out of reach; pages then start empty. */
async function orAtBuild<T>(load: Promise<T>, fallback: T): Promise<T> {
  if (process.env.NEXT_PHASE !== "phase-production-build") return load;
  return load.catch((e) => {
    console.warn("League data not available during the build:", e instanceof Error ? e.message : e);
    return fallback;
  });
}

const league = (): Promise<League> => orAtBuild(store.getLeague(), NEW_LEAGUE);

export async function getMeta(): Promise<LeagueMeta> {
  const l = await league();
  return { updatedAt: l.lastRoundAt, rounds: l.round, state: l.state, season: l.season, nextRoundAt: l.nextRoundAt, roundMinutes: l.roundMinutes, uploadsOpen: l.uploadsOpen };
}

function playerBot(p: Player): Bot {
  return { id: p.id, name: p.botName, owner: p.name, style: p.style, isHouse: false, isPlayer: true, icon: "hex", avatar: p.avatar, ...(p.activeVersion ? { version: p.activeVersion } : {}) };
}

const allPlayers = (): Promise<Player[]> => orAtBuild(store.listPlayers(), []);

/** Registered players in the pool, newest first. Never includes their email. */
export async function getPlayers(): Promise<Bot[]> {
  return (await allPlayers()).filter((p) => p.inPool).map(playerBot).reverse();
}

/** Every bot that can appear in a match, also players who have left the pool since. */
export async function getBots(): Promise<Bot[]> {
  return [...HOUSE_BOTS, ...(await allPlayers()).map(playerBot)];
}

export async function getBot(id: string): Promise<Bot | undefined> {
  return (await getBots()).find((b) => b.id === id);
}

export async function getBotMap(): Promise<Record<string, Bot>> {
  const [bots, ratings] = await Promise.all([getBots(), orAtBuild(store.listRatings(), [])]);
  // A deleted account leaves its matches behind, in the history of the bots it met.
  const gone = ratings.map((r): Bot => ({ id: r.botId, name: "Removed bot", owner: "Former player", style: "", isHouse: false, icon: "hex" }));
  return Object.fromEntries([...gone, ...bots].map((b) => [b.id, b]));
}

/** Newest first; the live league lists its latest 120. */
export async function getMatches(limit = 120): Promise<Match[]> {
  return orAtBuild(store.listMatches(limit), []);
}

export async function getMatch(id: string): Promise<Match | undefined> {
  if (!SAFE_ID.test(id)) return undefined;
  return (await store.getMatch(id)) ?? undefined;
}

export async function getRatings(): Promise<Rating[]> {
  const [all, players] = await Promise.all([orAtBuild(store.listRatings(), []), allPlayers()]);
  const out = new Set(players.filter((p) => !p.inPool).map((p) => p.id));
  const known = new Set([...players, ...HOUSE_BOTS].map((b) => b.id));
  const live = all.filter((r) => known.has(r.botId) && !out.has(r.botId));
  return live.map(({ bb: _bb, hands: _hands, ...r }) => ({ ...r, rating: Math.round(r.rating * 10) / 10 })).sort((a, b) => b.cautious - a.cautious);
}

const SAFE_ID = /^[a-z0-9-]+$/;

export async function getHands(matchId: string): Promise<Hand[]> {
  if (!SAFE_ID.test(matchId)) return [];
  const hands = await store.getHands(matchId);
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
