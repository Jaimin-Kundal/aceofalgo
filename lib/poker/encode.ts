import type { Action, ActionKind, Hand, HandResult, Street } from "@/lib/types";

/**
 * Compact text form of a hand for the JSON files in data/hands. Decoding gives
 * back the full Hand shape from lib/types.ts.
 *
 *   [session, index, button, "AsKdQhQc…" (12 hole cards by seat), "board",
 *    "0p1 1p2 2f2 3c2|1x0 3r8 1c8|…", "seat:won:hand name;…"]
 */
export type CompactHand = [number, number, number, string, string, string, string];

const KIND_TO_CHAR: Record<ActionKind, string> = { post: "p", fold: "f", check: "x", call: "c", raise: "r", allin: "a" };
const CHAR_TO_KIND: Record<string, ActionKind> = { p: "post", f: "fold", x: "check", c: "call", r: "raise", a: "allin" };
const STREETS: Street[] = ["preflop", "flop", "turn", "river"];

export function encodeHand(h: Hand): CompactHand {
  const streets: string[][] = [[], [], [], []];
  for (const a of h.actions) streets[STREETS.indexOf(a.street)].push(`${a.seat}${KIND_TO_CHAR[a.kind]}${a.amount}`);
  while (streets.length > 1 && streets[streets.length - 1].length === 0) streets.pop();
  return [
    h.session,
    h.index,
    h.button,
    h.holeCards.map((c) => c[0] + c[1]).join(""),
    h.board.join(""),
    streets.map((s) => s.join(" ")).join("|"),
    h.result.map((r) => `${r.seat}:${r.won}${r.handName ? ":" + r.handName : ""}`).join(";"),
  ];
}

function pairs(text: string): string[] {
  const out: string[] = [];
  for (let i = 0; i < text.length; i += 2) out.push(text.slice(i, i + 2));
  return out;
}

export function decodeHand(c: CompactHand, matchId: string): Hand {
  const [session, index, button, holes, board, actionText, resultText] = c;
  const cards = pairs(holes);
  const holeCards: [string, string][] = [];
  for (let i = 0; i < cards.length; i += 2) holeCards.push([cards[i], cards[i + 1]]);
  const actions: Action[] = [];
  actionText.split("|").forEach((part, si) => {
    if (!part) return;
    for (const tok of part.split(" ")) {
      const m = /^(\d)([pfxcra])(\d+)$/.exec(tok);
      if (!m) continue;
      actions.push({ seat: Number(m[1]), street: STREETS[si], kind: CHAR_TO_KIND[m[2]], amount: Number(m[3]) });
    }
  });
  const result: HandResult[] = resultText
    ? resultText.split(";").map((r) => {
        const [seat, won, ...name] = r.split(":");
        return { seat: Number(seat), won: Number(won), ...(name.length ? { handName: name.join(":") } : {}) };
      })
    : [];
  return { matchId, session, index, button, holeCards, board: pairs(board), actions, result };
}
