/**
 * League Elo. After each match, rank the six bots by chips won. For each pair,
 * score 1 for finishing above, 0.5 for a tie and 0 for finishing below.
 *   E = 1 / (1 + 10^((R_opp - R_you) / 400))
 *   ΔR = (K / 5) * Σ over 5 opponents (S - E)
 */

export const ELO_K = 32;
export const ELO_START = 1000;
export const CAUTIOUS_SIGMA = 350;

export function expected(you: number, opp: number): number {
  return 1 / (1 + Math.pow(10, (opp - you) / 400));
}

/** Rating change for every bot at one table, from pre-match ratings and chips won. */
export function eloDeltas(ratings: number[], chipsWon: number[], k = ELO_K): number[] {
  const n = ratings.length;
  const opponents = n - 1;
  return ratings.map((r, i) => {
    let sum = 0;
    for (let j = 0; j < n; j++) {
      if (j === i) continue;
      const s = chipsWon[i] > chipsWon[j] ? 1 : chipsWon[i] === chipsWon[j] ? 0.5 : 0;
      sum += s - expected(r, ratings[j]);
    }
    return (k / opponents) * sum;
  });
}

/** The leaderboard's sort key: rating - 2 * 350 / sqrt(1 + matches). */
export function cautiousRating(rating: number, matches: number): number {
  return rating - (2 * CAUTIOUS_SIGMA) / Math.sqrt(1 + matches);
}
