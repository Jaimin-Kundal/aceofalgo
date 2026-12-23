"use client";

import { Card } from "@/components/cards/Card";
import { gsap, useGsap } from "./motion";
import s from "./landing.module.css";

const ROYAL = ["Ts", "Js", "Qs", "Ks", "As"];

/** Five cards fly in from around the reader and land as a royal flush. */
export function RoyalFan() {
  const ref = useGsap((root) => {
    const cards = root.querySelectorAll<HTMLElement>("[data-fly]");
    gsap.fromTo(
      cards,
      {
        x: (i) => (i - 2) * 420,
        y: (i) => [-520, 460, -680, 520, -420][i],
        z: (i) => 300 + i * 90,
        rotationX: (i) => [160, -120, 200, -170, 140][i],
        rotationY: (i) => [-200, 160, -150, 210, -180][i],
        rotationZ: (i) => (i - 2) * 50,
      },
      { x: 0, y: 0, z: 0, rotationX: 0, rotationY: 0, rotationZ: 0, ease: "power2.out", stagger: 0.12, scrollTrigger: { trigger: root, start: "top 85%", end: "top 5%", scrub: 0.8 } },
    );
  });
  return (
    <div ref={ref as React.RefObject<HTMLDivElement>} className={s.royal} aria-hidden="true">
      {ROYAL.map((c, i) => (
        <span key={c} className={s.royalSlot} style={{ ["--i" as string]: i - 2 }}>
          <span data-fly className={s.royalCard}>
            <Card card={c} decorative />
            <Card faceDown decorative className={s.royalBack} />
          </span>
        </span>
      ))}
    </div>
  );
}
