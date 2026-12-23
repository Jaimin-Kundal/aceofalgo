import { cardIndex } from "./cards";

/**
 * 7-card hand evaluator. Returns a score where a bigger number is a better
 * hand: category in bits 20-23, then up to five kicker ranks (0-12) in 4-bit
 * slots. Works on 5, 6 or 7 cards.
 */

export const CATEGORY = {
  HIGH_CARD: 0,
  PAIR: 1,
  TWO_PAIR: 2,
  TRIPS: 3,
  STRAIGHT: 4,
  FLUSH: 5,
  FULL_HOUSE: 6,
  QUADS: 7,
  STRAIGHT_FLUSH: 8,
} as const;

export const CATEGORY_NAMES = [
  "high card",
  "a pair",
  "two pair",
  "three of a kind",
  "a straight",
  "a flush",
  "a full house",
  "four of a kind",
  "a straight flush",
];

const RANK_WORDS = ["twos", "threes", "fours", "fives", "sixes", "sevens", "eights", "nines", "tens", "jacks", "queens", "kings", "aces"];
const RANK_SINGLE = ["two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "jack", "queen", "king", "ace"];

function pack(cat: number, ranks: number[]): number {
  let s = cat;
  for (let i = 0; i < 5; i++) s = s * 16 + (ranks[i] ?? 0);
  return s;
}

/** Highest straight in a 13-bit rank mask, as the top rank, or -1. */
function straightHigh(mask: number): number {
  for (let hi = 12; hi >= 4; hi--) {
    const run = 0b11111 << (hi - 4);
    if ((mask & run) === run) return hi;
  }
  // Wheel: A-2-3-4-5
  if ((mask & 0b1000000001111) === 0b1000000001111) return 3;
  return -1;
}

function topBits(mask: number, n: number): number[] {
  const out: number[] = [];
  for (let r = 12; r >= 0 && out.length < n; r--) if (mask & (1 << r)) out.push(r);
  return out;
}

/** Evaluate card indices (0-51). */
export function evaluateIdx(cards: number[]): number {
  const counts = new Array<number>(13).fill(0);
  const suitMask = [0, 0, 0, 0];
  const suitCount = [0, 0, 0, 0];
  let rankMask = 0;
  for (const c of cards) {
    const r = c >> 2;
    const s = c & 3;
    counts[r]++;
    suitMask[s] |= 1 << r;
    suitCount[s]++;
    rankMask |= 1 << r;
  }

  let flushSuit = -1;
  for (let s = 0; s < 4; s++) if (suitCount[s] >= 5) flushSuit = s;
  if (flushSuit >= 0) {
    const sf = straightHigh(suitMask[flushSuit]);
    if (sf >= 0) return pack(CATEGORY.STRAIGHT_FLUSH, [sf]);
  }

  const quads: number[] = [];
  const trips: number[] = [];
  const pairs: number[] = [];
  for (let r = 12; r >= 0; r--) {
    if (counts[r] === 4) quads.push(r);
    else if (counts[r] === 3) trips.push(r);
    else if (counts[r] === 2) pairs.push(r);
  }

  if (quads.length) {
    const q = quads[0];
    const kicker = topBits(rankMask & ~(1 << q), 1);
    return pack(CATEGORY.QUADS, [q, ...kicker]);
  }
  if (trips.length && (trips.length > 1 || pairs.length)) {
    const t = trips[0];
    const p = Math.max(trips[1] ?? -1, pairs[0] ?? -1);
    return pack(CATEGORY.FULL_HOUSE, [t, p]);
  }
  if (flushSuit >= 0) return pack(CATEGORY.FLUSH, topBits(suitMask[flushSuit], 5));
  const st = straightHigh(rankMask);
  if (st >= 0) return pack(CATEGORY.STRAIGHT, [st]);
  if (trips.length) {
    const t = trips[0];
    return pack(CATEGORY.TRIPS, [t, ...topBits(rankMask & ~(1 << t), 2)]);
  }
  if (pairs.length >= 2) {
    const [a, b] = pairs;
    return pack(CATEGORY.TWO_PAIR, [a, b, ...topBits(rankMask & ~(1 << a) & ~(1 << b), 1)]);
  }
  if (pairs.length === 1) {
    const p = pairs[0];
    return pack(CATEGORY.PAIR, [p, ...topBits(rankMask & ~(1 << p), 3)]);
  }
  return pack(CATEGORY.HIGH_CARD, topBits(rankMask, 5));
}

export function evaluate(cards: string[]): number {
  return evaluateIdx(cards.map(cardIndex));
}

export function categoryOf(score: number): number {
  return Math.floor(score / 16 ** 5);
}

function rankAt(score: number, slot: number): number {
  return Math.floor(score / 16 ** (4 - slot)) % 16;
}

/** Plain-words name, e.g. "two pair, kings and sevens". */
export function describe(score: number): string {
  const cat = categoryOf(score);
  const r0 = rankAt(score, 0);
  const r1 = rankAt(score, 1);
  switch (cat) {
    case CATEGORY.STRAIGHT_FLUSH:
      return r0 === 12 ? "a royal flush" : `a straight flush, ${RANK_SINGLE[r0]} high`;
    case CATEGORY.QUADS:
      return `four ${RANK_WORDS[r0]}`;
    case CATEGORY.FULL_HOUSE:
      return `a full house, ${RANK_WORDS[r0]} full of ${RANK_WORDS[r1]}`;
    case CATEGORY.FLUSH:
      return `a flush, ${RANK_SINGLE[r0]} high`;
    case CATEGORY.STRAIGHT:
      return `a straight, ${RANK_SINGLE[r0]} high`;
    case CATEGORY.TRIPS:
      return `three ${RANK_WORDS[r0]}`;
    case CATEGORY.TWO_PAIR:
      return `two pair, ${RANK_WORDS[r0]} and ${RANK_WORDS[r1]}`;
    case CATEGORY.PAIR:
      return `a pair of ${RANK_WORDS[r0]}`;
    default:
      return `${RANK_SINGLE[r0]} high`;
  }
}

/** Short name for a category, e.g. "two pair". */
export function shortName(score: number): string {
  return CATEGORY_NAMES[categoryOf(score)].replace(/^an? /, "");
}
