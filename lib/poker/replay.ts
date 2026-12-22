import type { Action, ActionKind, Hand, HandResult, Street } from "@/lib/types";
import { act, decisionFor, newHand, SEATS, type HandState } from "./game";
import { cardText } from "./cards";

/** One moment of a hand, as the table component draws it. */
export type SeatFrame = {
  stack: number;
  bet: number;
  contrib: number;
  folded: boolean;
  allin: boolean;
  /** opened: the first bet of a street ("bets 8" rather than "raises to 8"). */
  last?: { kind: ActionKind; amount: number; street: Street; opened?: boolean };
};

export type TableFrame = {
  /** Index of the last action applied (the two blinds are 0 and 1). */
  actionIndex: number;
  street: Street;
  board: string[];
  seats: SeatFrame[];
  button: number;
  /** Chips already gathered in the middle (not counting bets in front of seats). */
  potMiddle: number;
  potTotal: number;
  toAct: number;
  done: boolean;
  showdown: boolean;
  result: HandResult[];
};

function snapshot(s: HandState, actionIndex: number, last: (SeatFrame["last"] | undefined)[]): TableFrame {
  const potTotal = s.contrib.reduce((a, b) => a + b, 0);
  const bets = s.done ? 0 : s.bets.reduce((a, b) => a + b, 0);
  return {
    actionIndex,
    street: s.street,
    board: s.board.slice(),
    seats: Array.from({ length: SEATS }, (_, i) => ({
      stack: s.stacks[i],
      bet: s.done ? 0 : s.bets[i],
      contrib: s.contrib[i],
      folded: s.folded[i],
      allin: s.allin[i],
      last: last[i],
    })),
    button: s.deal.button,
    potMiddle: potTotal - bets,
    potTotal,
    toAct: s.toAct,
    done: s.done,
    showdown: s.showdown,
    result: s.result.slice(),
  };
}

export class ReplayError extends Error {}

/**
 * Re-run a recorded hand through the engine and return one frame per action,
 * starting after the blinds. Throws if the log does not match the rules.
 */
export function buildFrames(hand: Hand): TableFrame[] {
  const s = newHand({ button: hand.button, holeCards: hand.holeCards, board: hand.board });
  const last: (SeatFrame["last"] | undefined)[] = new Array(SEATS).fill(undefined);
  const posts = hand.actions.filter((a) => a.kind === "post");
  posts.forEach((a) => (last[a.seat] = { kind: "post", amount: a.amount, street: "preflop" }));
  const frames: TableFrame[] = [snapshot(s, posts.length - 1, last)];
  hand.actions.slice(posts.length).forEach((a, k) => {
    if (s.done) throw new ReplayError(`Action after the hand ended (#${k})`);
    if (s.toAct !== a.seat) throw new ReplayError(`Seat ${a.seat} acted out of turn; seat ${s.toAct} was to act`);
    const opened = s.currentBet === 0;
    const got = act(s, decisionFor(a));
    if (got.kind !== a.kind || got.amount !== a.amount) {
      throw new ReplayError(`Action mismatch at #${k}: logged ${a.kind} ${a.amount}, engine ${got.kind} ${got.amount}`);
    }
    last[a.seat] = { kind: a.kind, amount: a.amount, street: a.street, opened: opened && a.kind === "raise" };
    frames.push(snapshot(s, posts.length + k, last));
  });
  return frames;
}

/** Check a hand replays to its recorded result. */
export function verifyHand(hand: Hand): boolean {
  const frames = buildFrames(hand);
  const end = frames[frames.length - 1];
  if (!end.done) return false;
  const a = end.result.map((r) => `${r.seat}:${r.won}`).sort().join(",");
  const b = hand.result.map((r) => `${r.seat}:${r.won}`).sort().join(",");
  return a === b;
}

const STREET_LABEL: Record<Street, string> = { preflop: "Preflop", flop: "Flop", turn: "Turn", river: "River" };

/** Hand-history words for one action: "Seat 4 raises to 12", or "bets 8" when it opens a street. */
export function actionText(a: Action, name = `Seat ${a.seat + 1}`, opened = false): string {
  if (opened && a.kind === "raise") return `${name} bets ${a.amount}`;
  switch (a.kind) {
    case "post":
      return `${name} posts ${a.amount}`;
    case "fold":
      return `${name} folds`;
    case "check":
      return `${name} checks`;
    case "call":
      return `${name} calls ${a.amount}`;
    case "raise":
      return `${name} raises to ${a.amount}`;
    case "allin":
      return `${name} is all-in for ${a.amount}`;
  }
}

/** Short bubble text for a seat: "Raise to 12", or "Bet 8" when it opened the street. */
export function bubbleText(kind: ActionKind, amount: number, opened = false): string {
  if (opened && kind === "raise") return `Bet ${amount}`;
  switch (kind) {
    case "post":
      return `Blind ${amount}`;
    case "fold":
      return "Fold";
    case "check":
      return "Check";
    case "call":
      return `Call ${amount}`;
    case "raise":
      return `Raise to ${amount}`;
    case "allin":
      return `All-in ${amount}`;
  }
}

export type LogLine = { key: string; text: string; actionIndex: number; kind: "street" | "action" | "result" };

/** The hand as log lines, with street headers such as "Flop: A♠ 7♦ 2♣". */
export function handLog(hand: Hand, nameOf: (seat: number) => string = (s) => `Seat ${s + 1}`): LogLine[] {
  const lines: LogLine[] = [];
  let street: Street | null = null;
  let streetBet = 0;
  hand.actions.forEach((a, i) => {
    if (a.street !== street) {
      street = a.street;
      streetBet = 0;
      if (a.street !== "preflop") {
        const n = a.street === "flop" ? 3 : a.street === "turn" ? 4 : 5;
        lines.push({
          key: `st-${a.street}`,
          text: `${STREET_LABEL[a.street]}: ${hand.board.slice(0, n).map(cardText).join(" ")}`,
          actionIndex: i - 1,
          kind: "street",
        });
      } else {
        lines.push({ key: "st-preflop", text: "Preflop", actionIndex: -1, kind: "street" });
      }
    }
    lines.push({ key: `a-${i}`, text: actionText(a, nameOf(a.seat), streetBet === 0), actionIndex: i, kind: "action" });
    streetBet = Math.max(streetBet, a.amount);
  });
  // Board cards dealt after the last action (an all-in run-out).
  const lastStreet = street ?? "preflop";
  const dealtIdx = ["preflop", "flop", "turn", "river"].indexOf(lastStreet);
  const runout: [Street, number][] = [["flop", 3], ["turn", 4], ["river", 5]];
  for (const [st, n] of runout) {
    if (["preflop", "flop", "turn", "river"].indexOf(st) > dealtIdx && hand.board.length >= n) {
      lines.push({ key: `st-${st}`, text: `${STREET_LABEL[st]}: ${hand.board.slice(0, n).map(cardText).join(" ")}`, actionIndex: hand.actions.length - 1, kind: "street" });
    }
  }
  for (const r of hand.result) {
    lines.push({
      key: `r-${r.seat}`,
      text: `${nameOf(r.seat)} wins ${r.won}${r.handName ? ` with ${r.handName}` : ""}`,
      actionIndex: hand.actions.length - 1,
      kind: "result",
    });
  }
  return lines;
}

/** Plain-text hand history for "Copy hand history". */
export function handHistoryText(hand: Hand, title: string, nameOf: (seat: number) => string): string {
  const out: string[] = [];
  out.push(`${title}`);
  out.push(`Hold'em No Limit (1/2) - 6 seats, 200 chips each - Seat ${hand.button + 1} is the button`);
  hand.holeCards.forEach((h, i) => out.push(`Seat ${i + 1}: ${nameOf(i)} [${h.map(cardText).join(" ")}]`));
  let street: Street | null = null;
  let streetBet = 0;
  hand.actions.forEach((a) => {
    if (a.street !== street) {
      street = a.street;
      streetBet = 0;
      const n = a.street === "flop" ? 3 : a.street === "turn" ? 4 : a.street === "river" ? 5 : 0;
      out.push(a.street === "preflop" ? "*** HOLE CARDS ***" : `*** ${a.street.toUpperCase()} *** [${hand.board.slice(0, n).map(cardText).join(" ")}]`);
    }
    out.push(actionText(a, nameOf(a.seat), streetBet === 0));
    streetBet = Math.max(streetBet, a.amount);
  });
  if (hand.board.length) out.push(`*** BOARD *** [${hand.board.map(cardText).join(" ")}]`);
  out.push("*** SUMMARY ***");
  for (const r of hand.result) out.push(`${nameOf(r.seat)} wins ${r.won}${r.handName ? ` with ${r.handName}` : ""}`);
  return out.join("\n");
}
