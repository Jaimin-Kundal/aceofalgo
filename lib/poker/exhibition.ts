import type { Bot, Hand } from "@/lib/types";
import { fullDeck } from "./cards";
import { SEATS, type Deal } from "./game";
import { botFromRoster, playHand, stateToHand } from "./match";
import { makeRng, seedFrom, shuffle } from "./rng";
import type { PokerBot } from "./bots";

/** A random deal with the button at `button`. */
export function randomDeal(seed: number, button: number): Deal {
  const deck = shuffle(fullDeck(), makeRng(seed));
  const holeCards: [string, string][] = [];
  for (let s = 0; s < SEATS; s++) holeCards.push([deck[s * 2], deck[s * 2 + 1]]);
  return { button, holeCards, board: deck.slice(12, 17) };
}

/** Bot objects for an exhibition session: one per seat, kept for the session. */
export function sessionBots(bots: Bot[], sessionSeed: number): PokerBot[] {
  return bots.map((b, i) => botFromRoster(b, makeRng(seedFrom(`${sessionSeed}:${b.id}:${i}`))));
}

/** Play one exhibition hand with the given bot objects. */
export function playExhibitionHand(matchId: string, players: PokerBot[], seed: number, button: number, index: number): Hand {
  const s = playHand(randomDeal(seed, button), players, index);
  return stateToHand(s, matchId, 1, index);
}

/**
 * Find a deterministic hand that shows every street: action on the flop,
 * turn and river, and a showdown. Used by the landing page's walkthrough.
 */
export function findShowcaseHand(bots: Bot[], start = 1): Hand {
  for (let seed = start; seed < start + 4000; seed++) {
    const players = sessionBots(bots, seed);
    const h = playExhibitionHand("showcase", players, seed * 7919, seed % SEATS, 1);
    const streets = new Set(h.actions.map((a) => a.street));
    const raises = h.actions.filter((a) => a.kind === "raise").length;
    const live = h.result.length > 0 && h.result.some((r) => r.handName);
    const folds = h.actions.filter((a) => a.kind === "fold").length;
    if (streets.size === 4 && live && raises >= 2 && folds >= 2 && folds <= 3 && h.actions.length <= 24) return h;
  }
  throw new Error("No showcase hand found");
}
