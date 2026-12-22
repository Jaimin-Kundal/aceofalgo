import type { Action, ActionKind, HandResult, Street } from "@/lib/types";
import { describe, evaluate } from "./evaluator";

/**
 * Six-player No-Limit Hold'em, league rules: blinds 1/2, every seat starts
 * every hand with 200 chips. Same rules as the league's Python engine.
 */

export const SEATS = 6;

export type TableConfig = { smallBlind: number; bigBlind: number; stack: number };
export const LEAGUE_CONFIG: TableConfig = { smallBlind: 1, bigBlind: 2, stack: 200 };

/** A bot's answer: 0 fold, 1 check/call, 2 half pot, 3 pot, 4 all-in, or an exact raise-to. */
export type Decision = 0 | 1 | 2 | 3 | 4 | ["raise", number];

export type Deal = {
  button: number;
  holeCards: [string, string][]; // by seat
  board: string[]; // all 5, revealed street by street
};

export type HandState = {
  cfg: TableConfig;
  deal: Deal;
  street: Street;
  board: string[]; // revealed so far
  stacks: number[]; // chips behind
  bets: number[]; // this street
  contrib: number[]; // whole hand, including this street
  folded: boolean[];
  allin: boolean[];
  pending: boolean[]; // still has to act this street
  actedSinceFullRaise: boolean[];
  currentBet: number;
  lastRaise: number;
  toAct: number; // -1 when the hand is over
  actions: Action[];
  done: boolean;
  result: HandResult[];
  showdown: boolean;
  handScores: (number | null)[];
};

const STREETS: Street[] = ["preflop", "flop", "turn", "river"];
const BOARD_SIZE: Record<Street, number> = { preflop: 0, flop: 3, turn: 4, river: 5 };

export function next(seat: number, n = 1): number {
  return (seat + n) % SEATS;
}

export function newHand(deal: Deal, cfg: TableConfig = LEAGUE_CONFIG, stacks?: number[]): HandState {
  const s: HandState = {
    cfg,
    deal,
    street: "preflop",
    board: [],
    stacks: stacks ? stacks.slice() : new Array(SEATS).fill(cfg.stack),
    bets: new Array(SEATS).fill(0),
    contrib: new Array(SEATS).fill(0),
    folded: new Array(SEATS).fill(false),
    allin: new Array(SEATS).fill(false),
    pending: new Array(SEATS).fill(true),
    actedSinceFullRaise: new Array(SEATS).fill(false),
    currentBet: 0,
    lastRaise: cfg.bigBlind,
    toAct: -1,
    actions: [],
    done: false,
    result: [],
    showdown: false,
    handScores: new Array(SEATS).fill(null),
  };
  const sb = next(deal.button, 1);
  const bb = next(deal.button, 2);
  post(s, sb, cfg.smallBlind);
  post(s, bb, cfg.bigBlind);
  s.currentBet = cfg.bigBlind;
  s.lastRaise = cfg.bigBlind;
  s.toAct = next(deal.button, 3);
  return s;
}

function post(s: HandState, seat: number, amount: number) {
  const a = Math.min(amount, s.stacks[seat]);
  s.stacks[seat] -= a;
  s.bets[seat] += a;
  s.contrib[seat] += a;
  if (s.stacks[seat] === 0) s.allin[seat] = true;
  s.actions.push({ seat, street: "preflop", kind: "post", amount: s.bets[seat] });
}

export function pot(s: HandState): number {
  return s.contrib.reduce((a, b) => a + b, 0);
}

export function toCall(s: HandState, seat = s.toAct): number {
  return Math.max(0, Math.min(s.currentBet - s.bets[seat], s.stacks[seat]));
}

export function canRaise(s: HandState, seat = s.toAct): boolean {
  return !s.actedSinceFullRaise[seat] && s.stacks[seat] > s.currentBet - s.bets[seat];
}

export function minRaiseTo(s: HandState, seat = s.toAct): number {
  return Math.min(s.currentBet + Math.max(s.lastRaise, s.cfg.bigBlind), maxRaiseTo(s, seat));
}

export function maxRaiseTo(s: HandState, seat = s.toAct): number {
  return s.bets[seat] + s.stacks[seat];
}

export function legalActions(s: HandState, seat = s.toAct): number[] {
  const out: number[] = [];
  if (s.currentBet - s.bets[seat] > 0) out.push(0);
  out.push(1);
  const raise = canRaise(s, seat);
  if (raise) out.push(2, 3);
  if (s.stacks[seat] > 0 && (raise || s.stacks[seat] <= s.currentBet - s.bets[seat])) out.push(4);
  return out;
}

/** Raise-to total for a fraction of the pot, per the league rules. */
export function potRaiseTo(s: HandState, fraction: number, seat = s.toAct): number {
  const call = s.currentBet - s.bets[seat];
  return s.currentBet + Math.floor(fraction * (pot(s) + call));
}

export type Resolved = { kind: ActionKind; to: number };

/** Turn any answer into a legal action, the way the referee does. */
export function resolve(s: HandState, d: Decision, seat = s.toAct): Resolved {
  const call = s.currentBet - s.bets[seat];
  const max = maxRaiseTo(s, seat);
  const callResolved = (): Resolved => {
    if (call <= 0) return { kind: "check", to: s.bets[seat] };
    if (s.stacks[seat] <= call) return { kind: "allin", to: max };
    return { kind: "call", to: s.currentBet };
  };
  const raiseResolved = (target: number): Resolved => {
    if (!canRaise(s, seat)) return callResolved();
    let to = Math.max(Math.floor(target), minRaiseTo(s, seat));
    if (to >= max) return { kind: "allin", to: max };
    return { kind: "raise", to };
  };

  if (Array.isArray(d)) {
    const amount = Number(d[1]);
    if (!Number.isFinite(amount)) return callResolved();
    return raiseResolved(amount);
  }
  switch (d) {
    case 0:
      return call <= 0 ? { kind: "check", to: s.bets[seat] } : { kind: "fold", to: s.bets[seat] };
    case 2:
      return raiseResolved(potRaiseTo(s, 0.5, seat));
    case 3:
      return raiseResolved(potRaiseTo(s, 1, seat));
    case 4: {
      // An all-in that would be a raise is only allowed when raising is.
      if (max > s.currentBet && !canRaise(s, seat)) return callResolved();
      return { kind: "allin", to: max };
    }
    case 1:
    default:
      return callResolved();
  }
}

/** Apply a decision for the seat to act. Returns the recorded action. */
export function act(s: HandState, d: Decision): Action {
  if (s.done) throw new Error("Hand is over");
  const seat = s.toAct;
  const r = resolve(s, d, seat);
  const add = r.to - s.bets[seat];

  if (r.kind === "fold") {
    s.folded[seat] = true;
  } else if (add > 0) {
    s.stacks[seat] -= add;
    s.bets[seat] += add;
    s.contrib[seat] += add;
    if (s.stacks[seat] === 0) s.allin[seat] = true;
  }

  s.pending[seat] = false;
  if (s.bets[seat] > s.currentBet) {
    const increment = s.bets[seat] - s.currentBet;
    const full = increment >= Math.max(s.lastRaise, s.cfg.bigBlind);
    s.currentBet = s.bets[seat];
    if (full) {
      s.lastRaise = increment;
      s.actedSinceFullRaise.fill(false);
    }
    for (let i = 0; i < SEATS; i++) {
      if (i !== seat && !s.folded[i] && !s.allin[i]) s.pending[i] = true;
    }
  }
  s.actedSinceFullRaise[seat] = true;

  const action: Action = { seat, street: s.street, kind: r.kind, amount: s.bets[seat] };
  s.actions.push(action);
  advance(s, seat);
  return action;
}

function inHand(s: HandState): number[] {
  const out: number[] = [];
  for (let i = 0; i < SEATS; i++) if (!s.folded[i]) out.push(i);
  return out;
}

function canAct(s: HandState, i: number): boolean {
  return !s.folded[i] && !s.allin[i];
}

function advance(s: HandState, from: number) {
  const live = inHand(s);
  if (live.length === 1) {
    finish(s, false);
    return;
  }
  for (let k = 1; k <= SEATS; k++) {
    const i = next(from, k);
    if (s.pending[i] && canAct(s, i)) {
      s.toAct = i;
      return;
    }
  }
  endStreet(s);
}

function endStreet(s: HandState) {
  while (true) {
    if (s.street === "river") {
      finish(s, true);
      return;
    }
    s.street = STREETS[STREETS.indexOf(s.street) + 1];
    s.board = s.deal.board.slice(0, BOARD_SIZE[s.street]);
    s.bets.fill(0);
    s.currentBet = 0;
    s.lastRaise = s.cfg.bigBlind;
    s.actedSinceFullRaise.fill(false);
    const able = inHand(s).filter((i) => canAct(s, i));
    if (able.length <= 1) {
      // Nobody left to bet against: run the board out.
      s.pending.fill(false);
      continue;
    }
    s.pending.fill(false);
    for (const i of able) s.pending[i] = true;
    for (let k = 1; k <= SEATS; k++) {
      const i = next(s.deal.button, k);
      if (s.pending[i]) {
        s.toAct = i;
        return;
      }
    }
  }
}

/** Split contributions into main and side pots, award them. */
function finish(s: HandState, showdown: boolean) {
  s.done = true;
  s.toAct = -1;
  const live = inHand(s);
  const won = new Array<number>(SEATS).fill(0);

  if (!showdown || live.length === 1) {
    const w = live[0];
    won[w] = pot(s);
    s.result = [{ seat: w, won: won[w] }];
    s.showdown = false;
    return;
  }

  s.showdown = true;
  s.board = s.deal.board.slice(0, 5);
  for (const i of live) s.handScores[i] = evaluate([...s.deal.holeCards[i], ...s.board]);

  const levels = Array.from(new Set(s.contrib.filter((c) => c > 0))).sort((a, b) => a - b);
  let prev = 0;
  for (const level of levels) {
    let amount = 0;
    for (let i = 0; i < SEATS; i++) amount += Math.max(0, Math.min(s.contrib[i], level) - prev);
    const eligible = live.filter((i) => s.contrib[i] >= level);
    prev = level;
    if (amount === 0) continue;
    // Chips above every live player's contribution go back to the top live contributor.
    const pool = eligible.length ? eligible : [live.reduce((a, b) => (s.contrib[a] >= s.contrib[b] ? a : b))];
    const best = Math.max(...pool.map((i) => s.handScores[i] ?? -1));
    const winners = pool.filter((i) => s.handScores[i] === best);
    const share = Math.floor(amount / winners.length);
    let odd = amount - share * winners.length;
    for (const w of winners) won[w] += share;
    // Odd chips go to the first winner left of the button.
    for (let k = 1; k <= SEATS && odd > 0; k++) {
      const i = next(s.deal.button, k);
      if (winners.includes(i)) {
        won[i] += 1;
        odd--;
      }
    }
  }

  s.result = [];
  for (let i = 0; i < SEATS; i++) {
    if (won[i] > 0) s.result.push({ seat: i, won: won[i], handName: describe(s.handScores[i]!) });
  }
}

/** Chips each seat won or lost in a finished hand. */
export function netChips(s: HandState): number[] {
  const net = s.contrib.map((c) => (c === 0 ? 0 : -c));
  for (const r of s.result) net[r.seat] += r.won;
  return net;
}

/** The decision that reproduces a recorded action. */
export function decisionFor(a: Action): Decision {
  switch (a.kind) {
    case "fold":
      return 0;
    case "check":
    case "call":
      return 1;
    case "allin":
      return 4;
    case "raise":
      return ["raise", a.amount];
    default:
      return 1;
  }
}

/** What a bot sees when it is asked to act, mirroring the Python obs object. */
export type Observation = {
  seat: number;
  button: number;
  hole_cards: [string, string];
  board: string[];
  street: Street;
  pot: number;
  to_call: number;
  stacks: number[];
  bets: number[];
  active: number[];
  min_raise_to: number;
  max_raise_to: number;
  legal: number[];
  history: Action[];
  hand_no: number;
  big_blind: number;
};

export function observe(s: HandState, handNo = 0): Observation {
  const seat = s.toAct;
  return {
    seat,
    button: s.deal.button,
    hole_cards: s.deal.holeCards[seat],
    board: s.board.slice(),
    street: s.street,
    pot: pot(s),
    to_call: toCall(s, seat),
    stacks: s.stacks.slice(),
    bets: s.bets.slice(),
    active: inHand(s),
    min_raise_to: minRaiseTo(s, seat),
    max_raise_to: maxRaiseTo(s, seat),
    legal: legalActions(s, seat),
    history: s.actions.slice(),
    hand_no: handNo,
    big_blind: s.cfg.bigBlind,
  };
}
