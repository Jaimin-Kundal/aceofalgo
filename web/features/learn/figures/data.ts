/** What the lesson illustrations show. Numbers come from the league's own engine and rules where they can. */
import { event } from "@/config/event";
import { fullDeck } from "@/lib/poker/cards";
import { heroEquity } from "@/lib/poker/equity";
import { categoryOf, CATEGORY, evaluate } from "@/lib/poker/evaluator";
import { playExhibitionHand, sessionBots } from "@/lib/poker/exhibition";
import { makeRng } from "@/lib/poker/rng";
import { HOUSE_BOTS, HOUSE_LINEUP, houseBot } from "@/lib/poker/roster";

/** Best to worst. The first `made` cards make the hand; the rest are kickers. */
export const HAND_RANKS = [
  { name: "Straight flush", cards: ["9h", "8h", "7h", "6h", "5h"], made: 5, means: "Five in a row, all one suit. The best is A-K-Q-J-10, the royal flush" },
  { name: "Four of a kind", cards: ["Qc", "Qd", "Qh", "Qs", "3d"], made: 4, means: "Four cards of one rank" },
  { name: "Full house", cards: ["Jc", "Jd", "Jh", "4s", "4c"], made: 5, means: "Three of one rank and two of another" },
  { name: "Flush", cards: ["Ad", "9d", "7d", "4d", "2d"], made: 5, means: "Five of one suit, not in a row" },
  { name: "Straight", cards: ["Tc", "9d", "8h", "7s", "6c"], made: 5, means: "Five in a row, mixed suits. A-2-3-4-5 is the lowest straight" },
  { name: "Three of a kind", cards: ["8c", "8d", "8h", "Ks", "4c"], made: 3, means: "Three cards of one rank" },
  { name: "Two pair", cards: ["Kc", "Kd", "7h", "7s", "2c"], made: 4, means: "Two pairs" },
  { name: "One pair", cards: ["Ac", "Ad", "7h", "5s", "2c"], made: 2, means: "Two cards of one rank" },
  { name: "High card", cards: ["Ac", "Jd", "7h", "5s", "2c"], made: 1, means: "None of the above: your highest card plays" },
];

/** Two private cards, five shared ones, and the best five of the seven. */
export const SEVEN = { hole: ["As", "9s"], board: ["Ks", "9d", "4s", "2h", "7s"], best: ["As", "Ks", "9s", "7s", "4s"] };

/** The flush draw used through the odds lesson. */
export const DRAW = { hole: ["Ah", "Th"], board: ["Kh", "7h", "2c"] };

/** Every unseen card that turns the draw into a flush, highest first. */
export function flushOuts(): string[] {
  const seen = [...DRAW.hole, ...DRAW.board];
  return fullDeck()
    .filter((c) => !seen.includes(c) && categoryOf(evaluate([...seen, c])) === CATEGORY.FLUSH)
    .reverse();
}

/** Real simulated deals of the flush draw against one unknown hand: 1 win, 0.5 split, 0 loss. */
export function sampleDeals(n: number, seed = 8): number[] {
  const rng = makeRng(seed);
  return Array.from({ length: n }, () => heroEquity(DRAW.hole, DRAW.board, 1, 1, rng));
}

/** The lesson's raise example: 10 in the pot, the player before you bets 5. */
export const BET = 5;
const AFTER_CALL = 10 + BET + BET;
export const RAISES = [
  { name: "Minimum raise", code: '("raise", 10)', raise: BET },
  { name: "Half pot", code: "2", raise: AFTER_CALL / 2 },
  { name: "Full pot", code: "3", raise: AFTER_CALL },
].map((r) => ({ ...r, total: BET + r.raise }));

/** The lesson's blended estimate: a default of 0.4 that counts like 20 actions. */
export const blend = (seen: number, real: number, prior = 0.4, weight = 20) => (seen * real + prior * weight) / (seen + weight);

export type Habit = { id: string; name: string; loose: number; aggressive: number };

/** How the house bots really play, counted over 600 hands at one table. */
export function houseHabits(hands: number = event.rules.handsPerMatch): Habit[] {
  const count = Object.fromEntries(HOUSE_BOTS.map((b) => [b.id, { hands: 0, played: 0, raises: 0, calls: 0 }]));
  const players = sessionBots(HOUSE_LINEUP.map((id) => houseBot(id)!), 5);
  for (let i = 0; i < hands; i++) {
    const hand = playExhibitionHand("habits", players, 1000 + i, i % 6, i);
    const played = new Set<number>();
    let street = "";
    let top = 0;
    for (const a of hand.actions) {
      if (a.street !== street) [street, top] = [a.street, 0];
      const c = count[HOUSE_LINEUP[a.seat]];
      if (a.kind === "call" || a.kind === "raise" || a.kind === "allin") {
        if (a.street === "preflop") played.add(a.seat);
        // An all-in that does not go above the bet is only a call.
        if (a.amount > top) c.raises++;
        else c.calls++;
      }
      if (a.kind !== "fold") top = Math.max(top, a.amount);
    }
    HOUSE_LINEUP.forEach((id, seat) => {
      count[id].hands++;
      if (played.has(seat)) count[id].played++;
    });
  }
  return HOUSE_BOTS.map((b) => {
    const c = count[b.id];
    return { id: b.id, name: b.name, loose: c.played / c.hands, aggressive: c.raises / Math.max(1, c.raises + c.calls) };
  });
}
