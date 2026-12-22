"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { Hand } from "@/lib/types";
import { botById } from "@/lib/poker/roster";
import { playExhibitionHand, sessionBots, findShowcaseHand } from "@/lib/poker/exhibition";
import { handLog, type LogLine } from "@/lib/poker/replay";
import { usePlayback } from "@/features/table/usePlayback";
import { useReducedMotion } from "@/components/settings/SettingsProvider";
import { usePageVisible } from "./motion";

/** The demo bots at the landing page's table: house bots and sample bots. */
export const LANDING_LINEUP = ["house-shark", "bluff-stack", "house-rock", "monte", "house-maniac", "tight-lines"].map((id) => botById(id)!);

type LiveHandValue = {
  hand: Hand;
  playback: ReturnType<typeof usePlayback>;
  log: LogLine[];
  paused: boolean;
  setPaused: (p: boolean) => void;
  setOnScreen: (on: boolean) => void;
  handNo: number;
  still: boolean;
};

const Ctx = createContext<LiveHandValue | null>(null);
export const useLiveHand = () => {
  const v = useContext(Ctx);
  if (!v) throw new Error("useLiveHand outside LiveHandProvider");
  return v;
};

const names = (seat: number) => LANDING_LINEUP[seat].name;

/** Loops real hands between the demo bots, pausing off screen or when asked. */
export function LiveHandProvider({ children }: { children: React.ReactNode }) {
  const reduced = useReducedMotion();
  const visible = usePageVisible();
  const players = useMemo(() => sessionBots(LANDING_LINEUP, 2027), []);
  const showcase = useMemo(() => findShowcaseHand(LANDING_LINEUP), []);
  const [handNo, setHandNo] = useState(0);
  const [paused, setPaused] = useState(false);
  const [onScreen, setOnScreen] = useState(true);
  const timer = useRef<number | null>(null);

  // Hand 0 is the showcase hand, so the first look is always a full hand.
  const hand = useMemo(
    () => (handNo === 0 ? showcase : playExhibitionHand("landing", players, 9000 + handNo * 131, (showcase.button + handNo) % 6, handNo + 1)),
    [handNo, players, showcase],
  );

  const running = !reduced && !paused && onScreen && visible;
  const onEnd = useCallback(() => {
    timer.current = window.setTimeout(() => setHandNo((n) => n + 1), 2600);
  }, []);
  const playback = usePlayback(hand, { stepMs: 820, autoplay: running, onEnd });

  useEffect(() => () => {
    if (timer.current) window.clearTimeout(timer.current);
  }, []);

  // Reduced motion: a still table mid-hand (the flop of the showcase hand).
  const { jump, frames } = playback;
  useEffect(() => {
    if (!reduced || frames.length === 0) return;
    const i = frames.findIndex((f) => f.street === "flop" && f.seats.some((x) => x.bet > 0));
    jump(i < 0 ? Math.floor(frames.length / 2) : i);
  }, [reduced, frames, jump]);

  const log = useMemo(() => handLog(hand, names), [hand]);
  const value = { hand, playback, log, paused, setPaused, setOnScreen, handNo, still: reduced };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const lineupName = names;
