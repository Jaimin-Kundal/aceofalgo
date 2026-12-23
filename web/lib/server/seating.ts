import type { Bot, Match } from "@/lib/types";
import { HOUSE_BOTS } from "@/lib/poker/roster";
import { event } from "@/config/event";

const SEATS = event.rules.seats;
/** How far apart, in rating points, two bots can be and still swap places in the seating order. */
const JITTER = 200;
/** The same group should not meet again within this many rounds. */
export const REPEAT_ROUNDS = 4;
const TRIES = 40;

function shuffled<T>(list: T[], random: () => number): T[] {
  return list
    .map((x) => ({ x, r: random() }))
    .sort((a, b) => a.r - b.r)
    .map((e) => e.x);
}

/**
 * Built-in bots only: bots with the fewest matches play first, ties at random,
 * then everyone drawn is shuffled across full tables.
 */
export function drawTables(bots: Bot[], played: (id: string) => number, random: () => number = Math.random): Bot[][] {
  const keyed = shuffled(bots, random).sort((x, y) => played(x.id) - played(y.id));
  const count = Math.floor(bots.length / SEATS);
  const field = shuffled(keyed.slice(0, count * SEATS), random);
  return Array.from({ length: count }, (_, t) => field.slice(t * SEATS, (t + 1) * SEATS));
}

/**
 * Seats every player once. Players of similar rating meet, in the fewest tables
 * that hold everyone and as even as possible, so nobody is left alone with the
 * house while others share a full table. House bots take the empty seats.
 */
export function seatPlayers(ids: string[], rating: (id: string) => number, recent: string[][], random: () => number = Math.random): string[][] {
  const count = Math.ceil(ids.length / SEATS);
  const met = (group: string[]) => recent.some((m) => group.every((id) => m.includes(id)));
  let best: string[][] = [];
  let fewest = Infinity;
  for (let i = 0; i < TRIES && fewest > 0; i++) {
    const order = ids.map((id) => ({ id, at: rating(id) + (random() - 0.5) * JITTER })).sort((a, b) => b.at - a.at);
    const groups = Array.from({ length: count }, (_, t) => order.slice(Math.ceil((t * ids.length) / count), Math.ceil(((t + 1) * ids.length) / count)).map((x) => x.id));
    const repeats = groups.filter(met).length;
    if (repeats < fewest) [best, fewest] = [groups, repeats];
  }
  return best.map((g) => shuffled([...g, ...shuffled(HOUSE_BOTS.map((b) => b.id), random).slice(0, SEATS - g.length)], random));
}

/** Who sat with whom lately, players only. */
export function recentGroups(matches: Match[], round: number, isPlayer: (id: string) => boolean): string[][] {
  return matches.filter((m) => (m.round ?? 0) >= round - REPEAT_ROUNDS).map((m) => m.seats.map((s) => s.botId).filter(isPlayer));
}
