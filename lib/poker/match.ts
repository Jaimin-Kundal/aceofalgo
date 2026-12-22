import type { Bot, Hand } from "@/lib/types";
import { fullDeck } from "./cards";
import { act, newHand, netChips, observe, SEATS, type Deal, type HandState } from "./game";
import { makeBot, type PokerBot } from "./bots";
import { makeRng, seedFrom, shuffle, type Rng } from "./rng";

/** The 100 deals of a match: the cards and button for every seat. */
export function generateDeals(seed: number, count = 100): Deal[] {
  const rng = makeRng(seed);
  const deals: Deal[] = [];
  for (let i = 0; i < count; i++) {
    const deck = shuffle(fullDeck(), rng);
    const holeCards: [string, string][] = [];
    for (let s = 0; s < SEATS; s++) holeCards.push([deck[s * 2], deck[s * 2 + 1]]);
    deals.push({ button: i % SEATS, holeCards, board: deck.slice(12, 17) });
  }
  return deals;
}

/** Seat of the bot at session-1 seat `j` during session `session` (1-based). */
export function seatInSession(j: number, session: number): number {
  return (j + session - 1) % SEATS;
}

/** The bot index (into Match.seats) sitting at `seat` during `session`. */
export function botAtSeat(seat: number, session: number): number {
  return (seat - (session - 1) + SEATS * 2) % SEATS;
}

export function botFromRoster(bot: Bot, rng: Rng): PokerBot {
  return makeBot(bot.base ?? "station", rng, bot.params ?? {});
}

/** Play one hand with a bot object per seat. */
export function playHand(deal: Deal, bots: PokerBot[], handNo = 0): HandState {
  const s = newHand(deal);
  let guard = 0;
  while (!s.done) {
    const obs = observe(s, handNo);
    let d;
    try {
      d = bots[s.toAct].act(obs);
    } catch {
      d = 1 as const; // the referee's fallback for a crashed answer
    }
    act(s, d);
    if (++guard > 500) throw new Error("Hand did not finish");
  }
  return s;
}

export function stateToHand(s: HandState, matchId: string, session: number, index: number): Hand {
  return {
    matchId,
    session,
    index,
    button: s.deal.button,
    holeCards: s.deal.holeCards,
    board: s.board.slice(),
    actions: s.actions.slice(),
    result: s.result.slice(),
  };
}

export type MatchRun = {
  hands: Hand[];
  /** Big blinds won by each bot (index into botIds), per session. */
  bbBySession: number[][];
  totalPot: number;
};

/**
 * Play a whole match: the same deals in every session, every bot moving one
 * seat along between sessions, and fresh bot objects each session.
 */
export function playMatch(matchId: string, botIds: Bot[], seed: number, deals = 100, sessions = 6): MatchRun {
  const dealList = generateDeals(seed, deals);
  const hands: Hand[] = [];
  const bbBySession = botIds.map(() => new Array<number>(sessions).fill(0));
  let totalPot = 0;
  let handNo = 0;
  for (let session = 1; session <= sessions; session++) {
    const bySeat: PokerBot[] = new Array(SEATS);
    botIds.forEach((bot, j) => {
      const rng = makeRng(seedFrom(`${matchId}:${bot.id}:${session}`));
      bySeat[seatInSession(j, session)] = botFromRoster(bot, rng);
    });
    for (const deal of dealList) {
      handNo++;
      const s = playHand(deal, bySeat, handNo);
      const net = netChips(s);
      totalPot += s.contrib.reduce((a, b) => a + b, 0);
      for (let seat = 0; seat < SEATS; seat++) {
        bbBySession[botAtSeat(seat, session)][session - 1] += net[seat] / s.cfg.bigBlind;
      }
      hands.push(stateToHand(s, matchId, session, handNo));
    }
  }
  return { hands, bbBySession, totalPot };
}

/** Places 1-6 from chips won; equal totals share a place. */
export function placements(totals: number[]): number[] {
  return totals.map((t) => 1 + totals.filter((o) => o > t + 1e-9).length);
}
