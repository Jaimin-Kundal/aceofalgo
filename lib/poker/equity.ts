import { cardIndex } from "./cards";
import { evaluateIdx } from "./evaluator";
import type { Rng } from "./rng";

/**
 * Win odds for seats whose cards are all known (the Arena's "Show all cards"
 * view). Ties count as a share. Turn and river are exact; earlier streets use
 * Monte Carlo deals.
 */
export function tableEquity(
  hands: ([string, string] | null)[],
  board: string[],
  samples = 2000,
  rng: Rng = Math.random,
): (number | null)[] {
  const seats = hands.map((h, i) => (h ? i : -1)).filter((i) => i >= 0);
  const out: (number | null)[] = hands.map(() => null);
  if (seats.length === 0) return out;
  if (seats.length === 1) {
    out[seats[0]] = 1;
    return out;
  }
  const holes = seats.map((i) => hands[i]!.map(cardIndex));
  const boardIdx = board.map(cardIndex);
  const used = new Set<number>([...boardIdx, ...holes.flat()]);
  const rest: number[] = [];
  for (let c = 0; c < 52; c++) if (!used.has(c)) rest.push(c);
  const need = 5 - boardIdx.length;
  const wins = new Array<number>(seats.length).fill(0);
  let total = 0;

  const score = (full: number[]) => {
    let best = -1;
    let count = 0;
    const scores = holes.map((h) => evaluateIdx([...h, ...full]));
    for (const s of scores) {
      if (s > best) {
        best = s;
        count = 1;
      } else if (s === best) count++;
    }
    scores.forEach((s, k) => {
      if (s === best) wins[k] += 1 / count;
    });
    total++;
  };

  if (need === 0) {
    score(boardIdx);
  } else if (need === 1) {
    for (const c of rest) score([...boardIdx, c]);
  } else if (need === 2 && rest.length * (rest.length - 1) / 2 <= samples) {
    for (let a = 0; a < rest.length; a++)
      for (let b = a + 1; b < rest.length; b++) score([...boardIdx, rest[a], rest[b]]);
  } else {
    const pool = rest.slice();
    for (let n = 0; n < samples; n++) {
      // Partial Fisher-Yates: draw `need` cards.
      for (let k = 0; k < need; k++) {
        const j = k + Math.floor(rng() * (pool.length - k));
        [pool[k], pool[j]] = [pool[j], pool[k]];
      }
      score([...boardIdx, ...pool.slice(0, need)]);
    }
  }
  seats.forEach((seat, k) => (out[seat] = wins[k] / total));
  return out;
}

/**
 * A bot's own chance of winning against `opponents` unknown hands, as the
 * Shark and the Learn demo estimate it.
 */
export function heroEquity(
  hole: string[],
  board: string[],
  opponents: number,
  samples: number,
  rng: Rng = Math.random,
): number {
  const h = hole.map(cardIndex);
  const b = board.map(cardIndex);
  const used = new Set([...h, ...b]);
  const pool: number[] = [];
  for (let c = 0; c < 52; c++) if (!used.has(c)) pool.push(c);
  const needBoard = 5 - b.length;
  const draw = needBoard + opponents * 2;
  let wins = 0;
  for (let n = 0; n < samples; n++) {
    for (let k = 0; k < draw; k++) {
      const j = k + Math.floor(rng() * (pool.length - k));
      [pool[k], pool[j]] = [pool[j], pool[k]];
    }
    const full = b.concat(pool.slice(0, needBoard));
    const mine = evaluateIdx(h.concat(full));
    let best = true;
    let ties = 1;
    for (let o = 0; o < opponents; o++) {
      const off = needBoard + o * 2;
      const theirs = evaluateIdx([pool[off], pool[off + 1], ...full]);
      if (theirs > mine) {
        best = false;
        break;
      }
      if (theirs === mine) ties++;
    }
    if (best) wins += 1 / ties;
  }
  return wins / samples;
}

/** Chen-style preflop strength, 0 (worst) to 1 (aces). Cheap, no simulation. */
export function preflopStrength(hole: string[]): number {
  const RANKS = "23456789TJQKA";
  const a = RANKS.indexOf(hole[0][0]);
  const b = RANKS.indexOf(hole[1][0]);
  const hi = Math.max(a, b);
  const lo = Math.min(a, b);
  const suited = hole[0][1] === hole[1][1];
  const base = [1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5, 6, 7, 8, 10][hi];
  let score: number;
  if (a === b) score = Math.max(5, base * 2);
  else {
    score = base;
    if (suited) score += 2;
    const gap = hi - lo - 1;
    score -= [0, 1, 2, 4, 5][Math.min(gap, 4)];
    if (gap <= 1 && hi < 10) score += 1;
  }
  return Math.max(0, Math.min(1, (score + 1) / 21));
}
