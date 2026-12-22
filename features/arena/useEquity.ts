"use client";

import { useEffect, useRef, useState } from "react";
import type { TableFrame } from "@/lib/poker/replay";
import { tableEquity } from "@/lib/poker/equity";

/**
 * Win odds for every seat still in the hand, recomputed each street by
 * Monte Carlo (about 2,000 deals) in a Web Worker so the page never freezes.
 */
export function useEquity(enabled: boolean, holeCards: ([string, string] | null)[] | null, frame: TableFrame | null, samples = 2000) {
  const [odds, setOdds] = useState<(number | null)[] | null>(null);
  const worker = useRef<Worker | null>(null);
  const reqId = useRef(0);

  useEffect(() => {
    if (!enabled) return;
    try {
      worker.current = new Worker(new URL("./equity.worker.ts", import.meta.url), { type: "module" });
      worker.current.onmessage = (e: MessageEvent<{ id: number; odds: (number | null)[] | null }>) => {
        if (e.data.id === reqId.current) setOdds(e.data.odds);
      };
    } catch {
      worker.current = null;
    }
    return () => {
      worker.current?.terminate();
      worker.current = null;
    };
  }, [enabled]);

  // Only the board and who is still in change the odds.
  const key = frame && holeCards ? `${frame.board.join("")}|${frame.seats.map((s) => (s.folded ? 0 : 1)).join("")}|${holeCards.map((h) => h?.join("")).join("")}` : "";

  useEffect(() => {
    if (!enabled || !frame || !holeCards) {
      setOdds(null);
      return;
    }
    const hands = holeCards.map((h, i) => (frame.seats[i].folded ? null : h));
    const id = ++reqId.current;
    if (worker.current) {
      worker.current.postMessage({ id, hands, board: frame.board, samples });
    } else {
      // No worker: compute after the frame paints, with fewer samples.
      const t = window.setTimeout(() => {
        if (id === reqId.current) setOdds(tableEquity(hands, frame.board, 600));
      }, 30);
      return () => window.clearTimeout(t);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, key]);

  return enabled ? odds : null;
}
