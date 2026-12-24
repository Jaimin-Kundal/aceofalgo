"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { PokerTable } from "@/components/table/PokerTable";
import { buildFrames, type TableFrame } from "@/lib/poker/replay";
import { findShowcaseHand } from "@/lib/poker/exhibition";
import { seatInfo } from "@/features/table/seatInfo";
import { useReducedMotion } from "@/components/settings/SettingsProvider";
import { ScrollTrigger, useGsap } from "./motion";
import { LANDING_LINEUP } from "./LiveHand";
import { useFeed, useStage } from "./Stage";
import s from "./landing.module.css";

const SEATS = LANDING_LINEUP.map(seatInfo);

const STAGES = [
  { id: "blinds", title: "Blinds", text: "The two seats left of the button post 1 and 2 chips, so every pot starts with something to fight for." },
  { id: "preflop", title: "Deal", text: "Each bot gets two private cards. Betting starts left of the big blind: fold, call or raise." },
  { id: "flop", title: "Flop", text: "Three shared cards land face up, and a new round of betting starts left of the button." },
  { id: "turn", title: "Turn", text: "A fourth shared card and another round. Bots that missed usually let go here." },
  { id: "river", title: "River", text: "The fifth and last card. The final bets are the biggest, so this is where bluffs live." },
  { id: "showdown", title: "Showdown", text: "The best five of seven cards wins the pot. If everyone else had folded, the last bot would win without showing." },
] as const;

function targetFrame(frames: TableFrame[], stage: number): number {
  const id = STAGES[stage].id;
  if (id === "blinds") return 0;
  if (id === "showdown") return frames.length - 1;
  let idx = 0;
  frames.forEach((f, i) => {
    if (f.street === id && !f.done) idx = i;
  });
  return idx;
}

export function HandWalkthrough() {
  const reduced = useReducedMotion();
  const hand = useMemo(() => findShowcaseHand(LANDING_LINEUP), []);
  const frames = useMemo(() => buildFrames(hand), [hand]);
  const [stage, setStage] = useState(0);
  const [index, setIndex] = useState(0);
  const stageRef = useRef(0);

  // Walk forward one action at a time so chips and cards really move.
  useEffect(() => {
    const target = targetFrame(frames, stage);
    if (target <= index) {
      setIndex(target);
      return;
    }
    const t = window.setTimeout(() => setIndex((i) => Math.min(i + 1, target)), 150);
    return () => window.clearTimeout(t);
  }, [stage, index, frames]);

  const ref = useGsap((root) => {
    const pin = root.querySelector<HTMLElement>("[data-pin]");
    ScrollTrigger.create({
      trigger: pin,
      start: "top top",
      end: () => `+=${window.innerHeight * 1.8}`,
      pin: true,
      anticipatePin: 1,
      onUpdate(self) {
        const next = Math.min(STAGES.length - 1, Math.floor(self.progress * STAGES.length));
        if (next !== stageRef.current) {
          stageRef.current = next;
          setStage(next);
        }
      },
    });
  });

  const { mode } = useStage();
  const frame = frames[Math.min(index, frames.length - 1)];
  useFeed("walk", useMemo(() => ({ key: "walkthrough", frame, holeCards: hand.holeCards, undealt: stage === 0 }), [frame, hand, stage]));

  if (reduced) {
    const stills = [1, 2, 3, 4, 5];
    return (
      <section className={s.walk} aria-labelledby="walk-title">
        <div className="wrap">
          <h2 id="walk-title" className={s.h2}>
            How a hand is played
          </h2>
          <ol className={s.stills}>
            {stills.map((st) => {
              const f = frames[targetFrame(frames, st)];
              return (
                <li key={st}>
                  <PokerTable handKey={`still-${st}`} frame={f} holeCards={hand.holeCards} seats={SEATS} reveal still sound={false} label={`${STAGES[st].title}: example table`} />
                  <h3>{STAGES[st].title}</h3>
                  <p>{STAGES[st].text}</p>
                </li>
              );
            })}
          </ol>
        </div>
      </section>
    );
  }

  return (
    <section ref={ref as React.RefObject<HTMLElement>} className={s.walk} data-view="walk" aria-labelledby="walk-title">
      <div data-pin className={s.walkPin}>
        <div className={`wrap ${s.walkGrid}`}>
          <div className={s.walkCopy}>
            <h2 id="walk-title" className={s.h2}>
              How a hand is played
            </h2>
            <ol className={s.stageList}>
              {STAGES.map((st, i) => (
                <li key={st.id} data-active={i === stage || undefined} data-past={i < stage || undefined}>
                  <span className={s.stageName}>{st.title}</span>
                  <p className={s.stageText} aria-hidden={i !== stage}>
                    {st.text}
                  </p>
                </li>
              ))}
            </ol>
            <p className={s.walkHint}>Keep scrolling: each step deals the next street.</p>
          </div>
          <div className={s.walkTable}>
            {mode === "2d" ? <PokerTable
              handKey="walkthrough"
              frame={frame}
              holeCards={hand.holeCards}
              seats={SEATS}
              reveal
              undealt={stage === 0}
              sound={false}
              label={`Example hand, ${STAGES[stage].title}`}
            /> : null}
            <p className={s.walkCaption}>{STAGES[stage].text}</p>
          </div>
        </div>
      </div>
    </section>
  );
}
