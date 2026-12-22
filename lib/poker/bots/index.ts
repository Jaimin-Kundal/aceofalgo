import type { Decision, Observation } from "../game";
import { heroEquity, preflopStrength } from "../equity";
import type { Rng } from "../rng";
import type { HouseStyle } from "@/lib/types";

/**
 * The league's house bots, levels 0-4. Sample bots are the same styles with
 * their own settings. Each bot is a small object with act(obs), like the
 * Python Bot class.
 */

export type BotParams = {
  /** Rock: minimum preflop strength to play. */
  tight?: number;
  /** Maniac/Shark: how often to bluff, 0-1. */
  bluff?: number;
  /** Maniac: share of hands it raises preflop. */
  aggression?: number;
  /** Shark: Monte Carlo samples per decision. */
  samples?: number;
  /** Shark: equity margin over pot odds before it calls. */
  margin?: number;
};

export interface PokerBot {
  act(obs: Observation): Decision;
}

export const HOUSE_LEVELS: { level: number; style: HouseStyle; name: string; how: string }[] = [
  { level: 0, style: "random", name: "Random", how: "Random legal actions" },
  { level: 1, style: "station", name: "Calling Station", how: "Always checks or calls" },
  { level: 2, style: "rock", name: "Rock", how: "Plays only strong starting hands, raises them hard" },
  { level: 3, style: "maniac", name: "Maniac", how: "Raises most hands, bluffs a lot" },
  { level: 4, style: "shark", name: "Shark", how: "Uses win odds and seat position, bluffs sometimes" },
];

function pick<T>(items: T[], rng: Rng): T {
  return items[Math.floor(rng() * items.length)];
}

/** Level 0: any legal action, weighted so it does not shove every hand. */
export function randomBot(rng: Rng): PokerBot {
  return {
    act(obs) {
      const weights: Record<number, number> = { 0: 3, 1: 4, 2: 2, 3: 1, 4: 0.3 };
      const legal = obs.legal;
      const total = legal.reduce((a, l) => a + weights[l], 0);
      let r = rng() * total;
      for (const l of legal) {
        r -= weights[l];
        if (r <= 0) return l as Decision;
      }
      return 1;
    },
  };
}

/** Level 1: always checks or calls. */
export function stationBot(): PokerBot {
  return { act: () => 1 };
}

/** Level 2: plays only strong starting hands, raises them hard. */
export function rockBot(rng: Rng, p: BotParams = {}): PokerBot {
  const tight = p.tight ?? 0.55;
  return {
    act(obs) {
      const pre = preflopStrength(obs.hole_cards);
      if (obs.street === "preflop") {
        if (pre < tight) return obs.to_call > 0 ? 0 : 1;
        return pre > tight + 0.2 ? 3 : 2;
      }
      const eq = heroEquity(obs.hole_cards, obs.board, Math.max(1, obs.active.length - 1), 120, rng);
      if (eq > 0.6) return 3;
      if (eq > 0.35) return 1;
      return obs.to_call > 0 ? 0 : 1;
    },
  };
}

/** Level 3: raises most hands, bluffs a lot. */
export function maniacBot(rng: Rng, p: BotParams = {}): PokerBot {
  const aggression = p.aggression ?? 0.75;
  const bluff = p.bluff ?? 0.45;
  return {
    act(obs) {
      const canRaise = obs.legal.includes(2);
      if (obs.street === "preflop") {
        if (canRaise && rng() < aggression) return rng() < 0.7 ? 2 : 3;
        return obs.to_call > obs.big_blind * 6 && preflopStrength(obs.hole_cards) < 0.3 ? 0 : 1;
      }
      if (canRaise && rng() < bluff) return rng() < 0.5 ? 2 : 3;
      if (rng() < 0.04 && obs.legal.includes(4)) return 4;
      if (obs.to_call > obs.pot * 0.8 && rng() < 0.35) return 0;
      return 1;
    },
  };
}

/** Level 4: uses win odds and seat position, bluffs sometimes. */
export function sharkBot(rng: Rng, p: BotParams = {}): PokerBot {
  const samples = p.samples ?? 220;
  const bluff = p.bluff ?? 0.12;
  const margin = p.margin ?? 0.04;
  return {
    act(obs) {
      const opponents = Math.max(1, obs.active.length - 1);
      // Late position (button and cutoff) plays a wider range.
      const fromButton = (obs.seat - obs.button + 6) % 6;
      const late = fromButton === 0 || fromButton === 5;
      const canRaise = obs.legal.includes(2);

      if (obs.street === "preflop") {
        const pre = preflopStrength(obs.hole_cards);
        const open = late ? 0.42 : 0.5;
        if (pre > 0.78 && canRaise) return 3;
        if (pre > open && canRaise && obs.to_call <= obs.big_blind) return 2;
        if (pre > open - 0.06 && obs.to_call <= obs.big_blind * 4) return 1;
        if (late && canRaise && obs.to_call <= obs.big_blind && rng() < bluff) return 2;
        return obs.to_call > 0 ? 0 : 1;
      }

      const eq = heroEquity(obs.hole_cards, obs.board, opponents, samples, rng);
      const potOdds = obs.to_call / (obs.pot + obs.to_call || 1);
      const strong = 1 / (opponents + 1) + 0.25;
      if (eq > strong + 0.15 && canRaise) return 3;
      if (eq > strong && canRaise) return 2;
      if (obs.to_call === 0) {
        if (canRaise && rng() < bluff * (late ? 1.6 : 1)) return 2;
        return 1;
      }
      if (eq > potOdds + margin) return 1;
      return 0;
    },
  };
}

export function makeBot(style: HouseStyle, rng: Rng, params: BotParams = {}): PokerBot {
  switch (style) {
    case "random":
      return randomBot(rng);
    case "station":
      return stationBot();
    case "rock":
      return rockBot(rng, params);
    case "maniac":
      return maniacBot(rng, params);
    case "shark":
      return sharkBot(rng, params);
  }
}

export { pick };
