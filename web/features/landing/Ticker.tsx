"use client";

import { useEffect, useRef } from "react";
import { gsap, ScrollTrigger, useGsap } from "./motion";
import { useLiveHand } from "./LiveHand";
import s from "./landing.module.css";

/**
 * A strip of the live hand's actions. It drifts sideways on its own and
 * speeds up and leans with the speed of the scroll.
 */
export function Ticker() {
  const { log, playback, still } = useLiveHand();
  const current = playback.frame?.actionIndex ?? -1;
  const done = playback.frame?.done ?? false;
  const tween = useRef<gsap.core.Tween | null>(null);

  const ref = useGsap(
    (root) => {
      const track = root.querySelector<HTMLElement>("[data-track]");
      if (!track) return;
      tween.current = gsap.to(track, { xPercent: -50, duration: 48, ease: "none", repeat: -1 });
      const lean = gsap.quickTo(track, "skewX", { duration: 0.4, ease: "power3.out" });
      let settle: gsap.core.Tween | null = null;
      ScrollTrigger.create({
        trigger: root,
        start: "top bottom",
        end: "bottom top",
        onUpdate(self) {
          const v = self.getVelocity();
          const speed = 1 + Math.min(Math.abs(v) / 300, 5);
          tween.current?.timeScale(speed * (v < 0 ? -1 : 1));
          lean(gsap.utils.clamp(-8, 8, -v / 220));
          settle?.kill();
          settle = gsap.to(tween.current, { timeScale: 1, duration: 1.2, delay: 0.15, ease: "power2.out" });
          gsap.delayedCall(0.18, () => lean(0));
        },
      });
      return () => tween.current?.kill();
    },
    [],
  );

  // Restart the drift from the start when a new hand begins.
  useEffect(() => {
    tween.current?.progress(0);
  }, [log]);

  const lines = log.filter((l) => l.kind !== "street" || l.actionIndex >= 0);
  // Short hands repeat so each half of the strip is wider than the screen.
  const reps = Math.max(1, Math.ceil(28 / Math.max(1, lines.length)));
  const filled = Array.from({ length: reps }, (_, r) => lines.map((l) => ({ ...l, key: `${r}-${l.key}` }))).flat();
  const row = (copy: number) =>
    filled.map((l) => (
      <span
        key={`${copy}-${l.key}`}
        className={s.tick}
        data-kind={l.kind}
        data-played={done || l.actionIndex <= current || undefined}
      >
        {l.text}
      </span>
    ));

  return (
    <section ref={ref as React.RefObject<HTMLElement>} className={`night ${s.ticker}`} aria-hidden="true">
      {still ? (
        <p className={s.tickerStill}>{lines.slice(0, 7).map((l) => l.text).join(" · ")}</p>
      ) : (
        <div className={s.tickerTrack} data-track aria-hidden="true">
          <span className={s.tickRow}>{row(0)}</span>
          <span className={s.tickRow}>{row(1)}</span>
        </div>
      )}
    </section>
  );
}
