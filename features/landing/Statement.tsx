"use client";

import { gsap, useGsap } from "./motion";
import { findShowcaseHand } from "@/lib/poker/exhibition";
import { buildFrames } from "@/lib/poker/replay";
import { useMemo } from "react";
import { LANDING_LINEUP } from "./LiveHand";
import { useFeed } from "./Stage";
import s from "./landing.module.css";

const TEXT = "Your bot sees two cards, five strangers and a pot. It has a tenth of a second to decide. No tells, no second chances.";

/** Words light up one by one as the reader scrolls. */
export function Statement() {
  // The view from the winner's chair, at the flop.
  const feed = useMemo(() => {
    const hand = findShowcaseHand(LANDING_LINEUP);
    const frames = buildFrames(hand);
    const frame = frames.find((f) => f.street === "flop") ?? frames[0];
    return { key: "pov", frame, holeCards: hand.holeCards, povSeat: hand.result[0].seat };
  }, []);
  useFeed("pov", feed);
  const ref = useGsap((root) => {
    const words = root.querySelectorAll("[data-w]");
    gsap.fromTo(
      words,
      { opacity: 0.2 },
      {
        opacity: 1,
        ease: "none",
        stagger: 0.08,
        scrollTrigger: { trigger: root, start: "top 45%", end: "bottom 105%", scrub: 0.6 },
      },
    );
  });

  return (
    <section ref={ref as React.RefObject<HTMLElement>} className={s.statement} data-view="pov" aria-label="What a bot faces">
      <div className="wrap">
        <p className={s.statementText}>
          {TEXT.split(" ").map((w, i) => (
            <span key={i} data-w className={/second|tenth|No/.test(w) ? s.statementKey : undefined}>
              {w}{" "}
            </span>
          ))}
        </p>
      </div>
    </section>
  );
}
