import { describe, expect, it } from "vitest";
import { evaluate, describe as describeHand, categoryOf, CATEGORY } from "@/lib/poker/evaluator";
import { act, legalActions, minRaiseTo, newHand, netChips, potRaiseTo, toCall, type Deal } from "@/lib/poker/game";
import { eloDeltas, cautiousRating } from "@/lib/elo";
import { playMatch, placements, seatInSession, botAtSeat } from "@/lib/poker/match";
import { findShowcaseHand } from "@/lib/poker/exhibition";
import { HOUSE_BOTS, HOUSE_LINEUP, houseBot, numbered } from "@/lib/poker/roster";
import { decodeHand, encodeHand } from "@/lib/poker/encode";
import { buildFrames, verifyHand, handLog } from "@/lib/poker/replay";
import { tableEquity } from "@/lib/poker/equity";
import { makeRng } from "@/lib/poker/rng";

const ev = (s: string) => evaluate(s.split(" "));

describe("hand evaluator", () => {
  it("orders the hand categories", () => {
    const hands = [
      "As Ks Qs Js Ts 2d 3c", // royal flush
      "9h 8h 7h 6h 5h Ac Kd", // straight flush
      "Qc Qd Qh Qs 2c 3d 4h", // quads
      "Jc Jd Jh 4s 4c 2d 9h", // full house
      "Ad 9d 7d 4d 2d Kc Qh", // flush
      "Tc 9d 8h 7s 6c 2d 2h", // straight
      "8c 8d 8h Ks 4c 2d 3h", // trips
      "Kc Kd 7h 7s 2c 3d 9h", // two pair
      "Ac Ad 7h 5s 2c 3d 9h", // pair
      "Ac Jd 7h 5s 2c 3d 9h", // high card
    ].map(ev);
    for (let i = 1; i < hands.length; i++) expect(hands[i - 1]).toBeGreaterThan(hands[i]);
    expect(categoryOf(hands[0])).toBe(CATEGORY.STRAIGHT_FLUSH);
    expect(categoryOf(hands[9])).toBe(CATEGORY.HIGH_CARD);
  });

  it("knows the wheel is the lowest straight", () => {
    expect(ev("Ac 2d 3h 4s 5c Kd Qh")).toBeLessThan(ev("2d 3h 4s 5c 6c Kd Qh"));
    expect(describeHand(ev("Ac 2d 3h 4s 5c Kd Qh"))).toBe("a straight, five high");
    expect(categoryOf(ev("Ah 2h 3h 4h 5h Kd Qc"))).toBe(CATEGORY.STRAIGHT_FLUSH);
  });

  it("compares kickers", () => {
    expect(ev("Ac Ad Kh 5s 2c 3d 9h")).toBeGreaterThan(ev("Ac Ad Qh 5s 2c 3d 9h"));
    expect(ev("Kc Kd 7h 7s Ac 3d 2h")).toBeGreaterThan(ev("Kc Kd 7h 7s Qc 3d 2h"));
    // Best five only: the sixth and seventh cards do not count.
    expect(ev("Ac Kd Qh Js 9c 3d 2h")).toBe(ev("Ac Kd Qh Js 9c 4d 3h"));
    // A full house uses the higher of two trips.
    expect(describeHand(ev("Kc Kd Kh 7s 7c 7d 2h"))).toBe("a full house, kings full of sevens");
    // Three pairs: best two plus the best kicker.
    expect(ev("Kc Kd 7h 7s 4c 4d Ah")).toBe(ev("Kc Kd 7h 7s 2c 3d Ah"));
  });

  it("picks the best flush when there are six suited cards", () => {
    expect(ev("Ah Kh 9h 7h 4h 2h 3c")).toBeGreaterThan(ev("Ah Kh 9h 7h 3h 2h 3c"));
  });
});

/** Seat 0 is the button; seat 1 the small blind; seat 2 the big blind. */
function deal(holes: string[], board = "2c 7d 9h Js 3s"): Deal {
  return {
    button: 0,
    holeCards: holes.map((h) => h.split(" ") as [string, string]),
    board: board.split(" "),
  };
}
const RANDOM_HOLES = ["4c 5c", "6d 8d", "Th Qd", "Kc 2h", "3d 4h", "5s 6s"];

describe("betting", () => {
  it("posts blinds and starts left of the big blind", () => {
    const s = newHand(deal(RANDOM_HOLES));
    expect(s.bets).toEqual([0, 1, 2, 0, 0, 0]);
    expect(s.toAct).toBe(3);
    expect(toCall(s)).toBe(2);
  });

  it("sizes half-pot and pot raises as the problem statement does", () => {
    const s = newHand(deal(RANDOM_HOLES));
    // Three callers, button folds, small blind completes, big blind checks: pot 10.
    act(s, 1); act(s, 1); act(s, 1); act(s, 0); act(s, 1); act(s, 1);
    expect(s.street).toBe("flop");
    expect(s.toAct).toBe(1);
    act(s, ["raise", 5]); // bets 5: pot is now 15
    expect(s.toAct).toBe(2);
    expect(toCall(s)).toBe(5);
    expect(potRaiseTo(s, 1)).toBe(25);
    expect(potRaiseTo(s, 0.5)).toBe(15);
    expect(minRaiseTo(s)).toBe(10);
    const a = act(s, 3);
    expect(a).toMatchObject({ kind: "raise", amount: 25 });
  });

  it("raises a too-small raise to the minimum and a too-big one to all-in", () => {
    const s = newHand(deal(RANDOM_HOLES));
    expect(act(s, ["raise", 3])).toMatchObject({ kind: "raise", amount: 4 });
    expect(act(s, ["raise", 5])).toMatchObject({ kind: "raise", amount: 6 });
    expect(act(s, ["raise", 999])).toMatchObject({ kind: "allin", amount: 200 });
  });

  it("does not reopen the betting after a short all-in", () => {
    const stacks = [200, 200, 200, 200, 70, 200];
    const s = newHand(deal(RANDOM_HOLES), undefined, stacks);
    act(s, ["raise", 60]); // seat 3
    act(s, 4); // seat 4 all-in for 70: only 10 more
    act(s, 0); act(s, 0); act(s, 0); act(s, 0); // seats 5, 0, 1, 2 fold
    expect(s.toAct).toBe(3);
    expect(legalActions(s)).toEqual([0, 1]);
    expect(legalActions(s)).not.toContain(2);
    // A pot raise from seat 3 is treated as a call.
    expect(act(s, 3)).toMatchObject({ kind: "call", amount: 70 });
  });

  it("ends the hand when everyone folds to one player", () => {
    const s = newHand(deal(RANDOM_HOLES));
    for (let i = 0; i < 5; i++) act(s, 0);
    expect(s.done).toBe(true);
    expect(s.result).toEqual([{ seat: 2, won: 3 }]);
    expect(netChips(s)).toEqual([0, -1, 1, 0, 0, 0]);
  });
});

describe("pots", () => {
  it("splits a pot when the board plays", () => {
    const s = newHand(deal(["2c 3d", "4c 2h", "3h 2s", "Kc Qd", "Jd Qh", "Ah Ks"], "5c 6d 7h 8s 9c"));
    act(s, 0); act(s, 0); act(s, 0); act(s, 0); // seats 3, 4, 5, 0 fold
    act(s, 1); act(s, 1); // small blind completes, big blind checks
    for (let i = 0; i < 6; i++) act(s, 1);
    expect(s.done).toBe(true);
    expect(s.showdown).toBe(true);
    expect(s.result).toEqual([
      { seat: 1, won: 2, handName: "a straight, nine high" },
      { seat: 2, won: 2, handName: "a straight, nine high" },
    ]);
  });

  it("builds side pots from short stacks", () => {
    const stacks = [200, 50, 100, 200, 200, 200];
    const s = newHand(deal(["7c 8c", "Ac Ad", "Kc Kd", "Qc Qd", "4s 5d", "6h 2d"]), undefined, stacks);
    act(s, 4); // seat 3 all-in 200
    act(s, 0); act(s, 0); act(s, 0); // seats 4, 5, 0 fold
    act(s, 4); // seat 1 all-in 50
    act(s, 4); // seat 2 all-in 100
    expect(s.done).toBe(true);
    const won = Object.fromEntries(s.result.map((r) => [r.seat, r.won]));
    expect(won[1]).toBe(150); // main pot: 50 x 3
    expect(won[2]).toBe(100); // side pot: 50 x 2
    expect(won[3]).toBe(100); // uncalled chips come back
    expect(netChips(s).reduce((a, b) => a + b, 0)).toBe(0);
  });
});

describe("elo", () => {
  it("gives a 1000 bot that wins against 1200-800 sixteen points", () => {
    const d = eloDeltas([1000, 1200, 1100, 1000, 900, 800], [50, 40, 30, 20, 10, 0]);
    expect(d[0]).toBeCloseTo(16, 6);
  });

  it("is zero-sum for equal ratings and scores ties as half", () => {
    const d = eloDeltas([1000, 1000, 1000, 1000, 1000, 1000], [5, 5, 0, 0, 0, 0]);
    expect(d.reduce((a, b) => a + b, 0)).toBeCloseTo(0, 9);
    expect(d[0]).toBeCloseTo((32 / 5) * (0 + 4 * 0.5), 9);
  });

  it("computes the cautious rating", () => {
    expect(cautiousRating(1000, 0)).toBeCloseTo(300, 9);
    expect(cautiousRating(1100, 3)).toBeCloseTo(1100 - 350, 9);
  });
});

const SIX = [...HOUSE_BOTS, HOUSE_BOTS[4]];

describe("the site's own tables", () => {
  it("tells two copies of a bot apart and always finds a hand to show", () => {
    const line = numbered(HOUSE_LINEUP.map(houseBot));
    expect(line.map((b) => b!.name)).toEqual(["Shark", "Maniac", "Rock", "Shark 2", "Calling Station", "Random"]);
    expect(numbered([undefined, undefined])).toEqual([undefined, undefined]);
    const start = performance.now();
    expect(findShowcaseHand(HOUSE_LINEUP.map((id) => houseBot(id)!)).board).toHaveLength(5);
    expect(performance.now() - start).toBeLessThan(1500);
  });
});

describe("matches", () => {
  it("moves every bot one seat along per session", () => {
    expect(seatInSession(0, 1)).toBe(0);
    expect(seatInSession(0, 2)).toBe(1);
    expect(seatInSession(5, 2)).toBe(0);
    for (let s = 1; s <= 6; s++) for (let j = 0; j < 6; j++) expect(botAtSeat(seatInSession(j, s), s)).toBe(j);
  });

  it("plays a match whose every hand replays to its recorded chips", () => {
    const bots = SIX;
    const run = playMatch("test-match", bots, 1234, 20, 6);
    expect(run.hands).toHaveLength(120);
    // Chips are zero-sum across the table.
    const totals = run.bbBySession.map((s) => s.reduce((a, b) => a + b, 0));
    expect(totals.reduce((a, b) => a + b, 0)).toBeCloseTo(0, 9);
    for (const h of run.hands) {
      const round = decodeHand(encodeHand(h), h.matchId);
      expect(round).toEqual(h);
      expect(verifyHand(round)).toBe(true);
    }
    expect(placements([3, 1, 3, -2, 0, -5])).toEqual([1, 3, 1, 5, 4, 6]);
  });

  it("deals the same cards in every session", () => {
    const run = playMatch("same-deals", SIX, 99, 10, 6);
    for (let i = 0; i < 10; i++) {
      for (let s = 1; s < 6; s++) {
        expect(run.hands[s * 10 + i].holeCards).toEqual(run.hands[i].holeCards);
        expect(run.hands[s * 10 + i].button).toBe(run.hands[i].button);
      }
    }
  });

  it("builds frames and a readable log", () => {
    const run = playMatch("frames", SIX, 7, 5, 1);
    const h = run.hands[0];
    const frames = buildFrames(h);
    expect(frames[0].seats[1].bet).toBe(1);
    expect(frames[frames.length - 1].done).toBe(true);
    const log = handLog(h);
    expect(log[0].text).toBe("Preflop");
    expect(log.some((l) => l.kind === "result")).toBe(true);
  });
});

describe("equity", () => {
  it("is exact on the river and sums to one", () => {
    const eq = tableEquity([["As", "Ad"], ["Ks", "Kd"], null, null, null, null], ["2c", "7d", "9h", "Js", "3s"]);
    expect(eq[0]).toBe(1);
    expect(eq[1]).toBe(0);
  });

  it("estimates aces against kings preflop near 82%", () => {
    const eq = tableEquity([["As", "Ad"], ["Ks", "Kd"], null, null, null, null], [], 4000, makeRng(1));
    expect(eq[0]!).toBeGreaterThan(0.78);
    expect(eq[0]!).toBeLessThan(0.86);
    expect(eq[0]! + eq[1]!).toBeCloseTo(1, 9);
  });
});
