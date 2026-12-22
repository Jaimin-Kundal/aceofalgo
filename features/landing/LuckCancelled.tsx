"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Card } from "@/components/cards/Card";
import { Icon } from "@/components/icons/Icon";
import { findShowcaseHand } from "@/lib/poker/exhibition";
import { useReducedMotion } from "@/components/settings/SettingsProvider";
import { event } from "@/config/event";
import { ScrollTrigger, useGsap } from "./motion";
import { LANDING_LINEUP } from "./LiveHand";
import { buildFrames } from "@/lib/poker/replay";
import { useFeed, useStage } from "./Stage";
import s from "./landing.module.css";

const SESSIONS = event.rules.sessionsPerMatch;

/** Angle of a seat on the ring: seat 0 at the bottom, clockwise. */
const angle = (seat: number) => 90 + seat * 60;

export function LuckCancelled() {
  const reduced = useReducedMotion();
  const hand = useMemo(() => findShowcaseHand(LANDING_LINEUP), []);
  const [session, setSession] = useState(1);
  const ref0 = useRef(1);

  const ref = useGsap((root) => {
    ScrollTrigger.create({
      trigger: root.querySelector("[data-pin]"),
      start: "top top",
      end: () => `+=${window.innerHeight * 2.6}`,
      pin: true,
      anticipatePin: 1,
      onUpdate(self) {
        const n = Math.min(SESSIONS, 1 + Math.floor(self.progress * SESSIONS));
        if (n !== ref0.current) {
          ref0.current = n;
          setSession(n);
        }
      },
    });
  });

  const { mode, setRotation } = useStage();
  useFeed("luck", useMemo(() => ({ key: "luck", frame: buildFrames(hand)[0], holeCards: hand.holeCards }), [hand]));
  useEffect(() => setRotation(session - 1), [session, setRotation, mode]);

  // Total rotation so tokens keep travelling clockwise.
  const turn = (session - 1) * 60;

  const ring = (
    <div className={s.ring} data-still={reduced || undefined}>
      <svg viewBox="-100 -100 200 200" className={s.ringLines} aria-hidden="true">
        <circle r="62" fill="none" stroke="currentColor" strokeOpacity="0.18" strokeDasharray="2 4" />
        {reduced
          ? [0, 1, 2, 3, 4, 5].map((i) => {
              const a1 = ((angle(i) + 12) * Math.PI) / 180;
              const a2 = ((angle(i) + 48) * Math.PI) / 180;
              const r = 84;
              return (
                <path
                  key={i}
                  d={`M${r * Math.cos(a1)} ${r * Math.sin(a1)} A${r} ${r} 0 0 1 ${r * Math.cos(a2)} ${r * Math.sin(a2)}`}
                  fill="none"
                  stroke="var(--accent-text)"
                  strokeWidth="1.6"
                  markerEnd="url(#arrow)"
                />
              );
            })
          : null}
        <defs>
          <marker id="arrow" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
            <path d="M0 0L10 5L0 10z" fill="var(--accent-text)" />
          </marker>
        </defs>
      </svg>
      {hand.holeCards.map((cards, seat) => (
        <div key={seat} className={s.ringSeat} style={{ ["--a" as string]: `${angle(seat)}deg` }}>
          <div className={s.ringSeatInner}>
            <span className={s.ringCards}>
              <Card card={cards[0]} decorative />
              <Card card={cards[1]} decorative />
            </span>
            <span className={s.ringSeatNo}>Seat {seat + 1}</span>
          </div>
        </div>
      ))}
      {LANDING_LINEUP.map((bot, j) => (
        <div key={bot.id} className={s.token} data-lead={j === 0 || undefined} style={{ ["--a" as string]: `${angle(j) + turn}deg` }}>
          <span className={s.tokenInner}>
            <Icon name={bot.icon} size={16} />
            {bot.name}
          </span>
        </div>
      ))}
      <div className={s.ringCenter}>
        <span className={s.ringSession}>
          Session <strong>{reduced ? "1 → 6" : session}</strong>
          {reduced ? null : <> of {SESSIONS}</>}
        </span>
      </div>
    </div>
  );

  const copy = (
    <div className={s.luckCopy}>
      <h2 id="luck-title" className={s.h2}>
        Luck, cancelled
      </h2>
      <p>
        Every match plays the same {event.rules.dealsPerMatch} deals {SESSIONS} times. The cards stay where they are; between sessions every bot moves one seat along.
      </p>
      <p>
        After {SESSIONS} sessions each bot has played every seat’s cards from that seat, the button included. A bot that wins with cards another bot lost with is winning on skill.
      </p>
      <p className={s.luckStatus} aria-live="polite">
        {reduced
          ? "Each arrow is one move: after every session, every bot shifts one seat clockwise."
          : `Session ${session}: ${LANDING_LINEUP[0].name} sits in seat ${((session - 1) % 6) + 1}, holding that seat’s cards.`}
      </p>
    </div>
  );

  return (
    <section ref={ref as React.RefObject<HTMLElement>} className={s.luck} data-view="luck" aria-labelledby="luck-title">
      <div data-pin className={reduced ? undefined : s.luckPin}>
        <div className={`wrap ${s.luckGrid}`}>
          {copy}
          {mode === "2d" ? ring : null}
        </div>
      </div>
    </section>
  );
}
