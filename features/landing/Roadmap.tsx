"use client";

import { event } from "@/config/event";
import { SUIT_PATHS } from "@/components/cards/suits";
import { gsap, useGsap } from "./motion";
import s from "./roadmap.module.css";

const clamp = gsap.utils.clamp(0, 1);

/** How far card i (0 to 4) has turned at scroll progress p: 0 is face down, 180 face up. */
const angle = (p: number, i: number) => 180 * clamp((p * 1.12 - i * 0.18) / 0.22);

/**
 * Five steps to a royal flush. Wide screens: the section stays put while
 * scrolling turns the cards over one by one. Phones and reduced motion: all
 * face up, which is also what the page shows before any script runs.
 */
export function Roadmap() {
  const ref = useGsap((root) => {
    const mm = gsap.matchMedia();
    mm.add("(min-width: 801px)", () => {
      const cards = gsap.utils.toArray<HTMLElement>("[data-flip]", root);
      const shown = { p: 0 };
      const turn = () => cards.forEach((el, i) => el.style.setProperty("--a", `${angle(shown.p, i).toFixed(2)}deg`));
      turn();
      gsap.to(shown, {
        p: 1,
        ease: "none",
        onUpdate: turn,
        scrollTrigger: {
          trigger: root,
          start: () => `top top+=${parseFloat(getComputedStyle(root.firstElementChild!).top) || 0}`,
          end: "bottom bottom",
          scrub: 0.3,
          invalidateOnRefresh: true,
        },
      });
      return () => cards.forEach((el) => el.style.removeProperty("--a"));
    });
    return () => mm.revert();
  });

  return (
    <section ref={ref as React.RefObject<HTMLElement>} className={`night ${s.section}`} aria-labelledby="road-title">
      <div className={s.stay}>
        <h2 id="road-title" className={`wrap ${s.title}`}>
          {event.season.heading}
        </h2>
        <ol className={`wrap ${s.row}`} data-lenis-prevent-touch>
          {event.season.steps.map((step) => (
            <li key={step.rank} className={s.card} data-flip>
              <div className={s.front}>
                <span className={s.rank} aria-hidden="true">
                  {step.rank}
                </span>
                <svg className={s.spade} viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" focusable="false">
                  <path d={SUIT_PATHS.s} />
                </svg>
                <div className={s.copy}>
                  <h3>{step.title}</h3>
                  <p>{step.text}</p>
                </div>
              </div>
              <div className={s.back} aria-hidden="true" />
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
