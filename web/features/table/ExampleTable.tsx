"use client";

import { useMemo } from "react";
import { PokerTable } from "@/components/table/PokerTable";
import { findShowcaseHand } from "@/lib/poker/exhibition";
import { buildFrames } from "@/lib/poker/replay";
import { HOUSE_LINEUP, houseBot, numbered } from "@/lib/poker/roster";
import type { Bot } from "@/lib/types";
import { seatInfo } from "./seatInfo";

/** A finished hand between house bots, standing still: shows what a replay looks like. */
export function ExampleTable() {
  const { bots, hand, last } = useMemo(() => {
    const bots = numbered(HOUSE_LINEUP.map(houseBot)) as Bot[];
    const hand = findShowcaseHand(bots);
    return { bots, hand, last: buildFrames(hand).at(-1)! };
  }, []);
  return <PokerTable handKey="example" frame={last} holeCards={hand.holeCards} seats={bots.map(seatInfo)} reveal still sound={false} label="Example: a finished hand between house bots" />;
}
