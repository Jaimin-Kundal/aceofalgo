import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import type { Match, Rating } from "@/lib/types";
import { decodeHand, type CompactHand } from "@/lib/poker/encode";
import { verifyHand } from "@/lib/poker/replay";
import { botAtSeat } from "@/lib/poker/match";
import { netChips, newHand, act, decisionFor } from "@/lib/poker/game";
import { cautiousRating, eloDeltas, ELO_START } from "@/lib/elo";

const DATA = path.resolve(import.meta.dirname, "../data");
const read = <T,>(f: string): T => JSON.parse(readFileSync(path.join(DATA, f), "utf8"));
const matches = read<Match[]>("matches.json");
const ratings = read<Rating[]>("ratings.json");

describe("sample data", () => {
  it("replays every sample hand to its recorded chips and match totals", () => {
    const files = readdirSync(path.join(DATA, "hands"));
    expect(files.length).toBe(matches.length);
    for (const m of matches) {
      const hands = read<CompactHand[]>(`hands/${m.id}.json`).map((c) => decodeHand(c, m.id));
      expect(hands.length).toBe(m.handCount);
      const bb = m.seats.map(() => 0);
      for (const h of hands) {
        expect(verifyHand(h)).toBe(true);
        const s = newHand({ button: h.button, holeCards: h.holeCards, board: h.board });
        for (const a of h.actions.slice(2)) act(s, decisionFor(a));
        netChips(s).forEach((n, seat) => (bb[botAtSeat(seat, h.session)] += n / 2));
      }
      m.seats.forEach((seat, j) => expect(bb[j]).toBeCloseTo(seat.bbWon, 6));
    }
  }, 120_000);

  it("has ratings that match a recomputation from the matches", () => {
    const rating = new Map<string, number>();
    const count = new Map<string, number>();
    const rounds = [...new Set(matches.map((m) => m.round!))].sort((a, b) => a - b);
    for (const r of rounds) {
      const tables = matches.filter((m) => m.round === r);
      const pre = new Map(rating);
      for (const m of tables) {
        const ids = m.seats.map((s) => s.botId);
        const d = eloDeltas(ids.map((id) => pre.get(id) ?? ELO_START), m.seats.map((s) => s.bbWon));
        ids.forEach((id, j) => {
          rating.set(id, (rating.get(id) ?? ELO_START) + d[j]);
          count.set(id, (count.get(id) ?? 0) + 1);
        });
      }
    }
    for (const r of ratings) {
      expect(r.rating).toBeCloseTo(rating.get(r.botId)!, 0);
      expect(r.matches).toBe(count.get(r.botId));
      expect(r.cautious).toBeCloseTo(cautiousRating(rating.get(r.botId)!, r.matches), 0);
    }
  });
});
