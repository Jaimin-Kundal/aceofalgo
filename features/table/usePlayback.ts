"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Hand } from "@/lib/types";
import { buildFrames, type TableFrame } from "@/lib/poker/replay";

type Options = {
  /** Milliseconds between actions while playing; 0 jumps straight to the end. */
  stepMs: number;
  autoplay?: boolean;
  /** Called once when playback reaches the last frame. */
  onEnd?: () => void;
  /** Start at the last frame (finished hands). */
  startAtEnd?: boolean;
};

/** Step through a hand's frames: play, pause, step, jump. */
export function usePlayback(hand: Hand | null, { stepMs, autoplay = false, onEnd, startAtEnd }: Options) {
  const frames: TableFrame[] = useMemo(() => (hand ? buildFrames(hand) : []), [hand]);
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(autoplay);
  const endRef = useRef(onEnd);
  endRef.current = onEnd;
  const endedFor = useRef<Hand | null>(null);

  useEffect(() => {
    setIndex(startAtEnd ? Math.max(0, frames.length - 1) : 0);
    endedFor.current = null;
  }, [frames, startAtEnd]);

  useEffect(() => {
    setPlaying(autoplay);
  }, [autoplay, hand]);

  const last = frames.length - 1;

  useEffect(() => {
    if (!playing || frames.length === 0) return;
    if (index >= last) {
      setPlaying(false);
      return;
    }
    if (stepMs <= 0) {
      setIndex(last);
      return;
    }
    // Pause a little longer when a street closes, so the board can land.
    const nextStreet = frames[index + 1]?.street !== frames[index].street;
    const t = window.setTimeout(() => setIndex((i) => Math.min(i + 1, last)), nextStreet ? stepMs * 1.15 : stepMs);
    return () => window.clearTimeout(t);
  }, [playing, index, last, stepMs, frames]);

  useEffect(() => {
    if (hand && frames.length && index === last && endedFor.current !== hand) {
      endedFor.current = hand;
      endRef.current?.();
    }
  }, [index, last, hand, frames.length]);

  const step = useCallback(() => setIndex((i) => Math.min(i + 1, last)), [last]);
  const back = useCallback(() => setIndex((i) => Math.max(i - 1, 0)), []);
  const toEnd = useCallback(() => setIndex(last), [last]);
  const toStart = useCallback(() => setIndex(0), []);
  const jump = useCallback((i: number) => setIndex(Math.max(0, Math.min(i, last))), [last]);

  return {
    frames,
    frame: frames[Math.min(index, last)] ?? null,
    index,
    last,
    playing,
    setPlaying,
    play: () => {
      if (index >= last) setIndex(0);
      setPlaying(true);
    },
    pause: () => setPlaying(false),
    step,
    back,
    toEnd,
    toStart,
    jump,
  };
}

/** Frame index after a given action index (the two blinds share frame 0). */
export function frameForAction(frames: TableFrame[], actionIndex: number): number {
  const i = frames.findIndex((f) => f.actionIndex >= actionIndex);
  return i < 0 ? frames.length - 1 : i;
}
