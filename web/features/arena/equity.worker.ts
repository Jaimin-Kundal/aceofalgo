/// <reference lib="webworker" />
import { tableEquity } from "@/lib/poker/equity";

type Req = { id: number; hands: ([string, string] | null)[]; board: string[]; samples: number };

self.onmessage = (e: MessageEvent<Req>) => {
  const { id, hands, board, samples } = e.data;
  try {
    const odds = tableEquity(hands, board, samples);
    (self as unknown as Worker).postMessage({ id, odds });
  } catch (err) {
    (self as unknown as Worker).postMessage({ id, odds: null, error: String(err) });
  }
};
