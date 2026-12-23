/**
 * Counterfactual regret minimisation on Kuhn poker: three cards (J, Q, K),
 * one card each, ante 1, one bet of 1. Actions: p (check/fold), b (bet/call).
 * Every iteration walks all six deals, so the curve is smooth.
 */

type Node = { regret: [number, number]; stratSum: [number, number] };

export class KuhnCfr {
  nodes = new Map<string, Node>();
  iterations = 0;

  private node(key: string): Node {
    let n = this.nodes.get(key);
    if (!n) {
      n = { regret: [0, 0], stratSum: [0, 0] };
      this.nodes.set(key, n);
    }
    return n;
  }

  private strategy(n: Node, weight: number): [number, number] {
    const a = Math.max(n.regret[0], 0);
    const b = Math.max(n.regret[1], 0);
    const sum = a + b;
    const st: [number, number] = sum > 0 ? [a / sum, b / sum] : [0.5, 0.5];
    n.stratSum[0] += weight * st[0];
    n.stratSum[1] += weight * st[1];
    return st;
  }

  static terminal(cards: number[], h: string): number | null {
    const plays = h.length;
    if (plays < 2) return null;
    const player = plays % 2;
    const higher = cards[player] > cards[1 - player];
    if (h.endsWith("p")) {
      if (h === "pp") return higher ? 1 : -1;
      return 1; // the other player folded
    }
    if (h.endsWith("bb")) return higher ? 2 : -2;
    return null;
  }

  private cfr(cards: number[], h: string, p0: number, p1: number): number {
    const t = KuhnCfr.terminal(cards, h);
    if (t !== null) return t;
    const player = h.length % 2;
    const n = this.node(cards[player] + h);
    const st = this.strategy(n, player === 0 ? p0 : p1);
    const util: [number, number] = [0, 0];
    let nodeUtil = 0;
    for (let a = 0; a < 2; a++) {
      const next = h + (a === 0 ? "p" : "b");
      util[a] = player === 0 ? -this.cfr(cards, next, p0 * st[a], p1) : -this.cfr(cards, next, p0, p1 * st[a]);
      nodeUtil += st[a] * util[a];
    }
    for (let a = 0; a < 2; a++) n.regret[a] += (player === 0 ? p1 : p0) * (util[a] - nodeUtil);
    return nodeUtil;
  }

  run(iterations: number) {
    const deals = [[0, 1], [0, 2], [1, 0], [1, 2], [2, 0], [2, 1]];
    for (let i = 0; i < iterations; i++) {
      for (const d of deals) this.cfr(d, "", 1, 1);
      this.iterations++;
    }
  }

  /** Average strategy: probability of b (bet or call) at an information set. */
  average(key: string): number {
    const n = this.nodes.get(key);
    if (!n) return 0.5;
    const sum = n.stratSum[0] + n.stratSum[1];
    return sum > 0 ? n.stratSum[1] / sum : 0.5;
  }

  /** First player's expected winnings per hand when both use the average strategy. */
  value(): number {
    const deals = [[0, 1], [0, 2], [1, 0], [1, 2], [2, 0], [2, 1]];
    const ev = (cards: number[], h: string): number => {
      const t = KuhnCfr.terminal(cards, h);
      if (t !== null) return t;
      const player = h.length % 2;
      const pb = this.average(cards[player] + h);
      return -((1 - pb) * ev(cards, h + "p") + pb * ev(cards, h + "b"));
    };
    return deals.reduce((a, d) => a + ev(d, ""), 0) / deals.length;
  }
}
