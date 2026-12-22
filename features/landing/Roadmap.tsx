"use client";

import { useReducedMotion } from "@/components/settings/SettingsProvider";
import { Card } from "@/components/cards/Card";
import { Icon } from "@/components/icons/Icon";
import { gsap, ScrollTrigger, useGsap } from "./motion";
import { SUIT_PATHS } from "@/components/cards/suits";
import { ROADMAP } from "./content";
import s from "./landing.module.css";

/** Scroll distance spent gathering the hand after the last step, in screen heights. */
const GATHER = 1.1;

/**
 * Five steps from idea to champion, dealt as 10 J Q K A of spades. Desktop: pinned,
 * scrolls sideways, then the steps gather into a royal flush. Phones: swipe with snap.
 */
export function Roadmap() {
  const reduced = useReducedMotion();
  const ref = useGsap((root) => {
    const mm = gsap.matchMedia();
    mm.add("(min-width: 900px)", () => {
      const track = root.querySelector<HTMLElement>("[data-track]")!;
      const list = track.firstElementChild as HTMLElement;
      const distance = () => Math.max(0, list.offsetWidth - track.clientWidth);
      const cards = gsap.utils.toArray<HTMLElement>("[data-step]", root);
      const pin = ScrollTrigger.create({
        trigger: root.querySelector("[data-pin]"),
        start: "top top",
        end: () => `+=${distance() + window.innerHeight * (GATHER + 0.35)}`,
        pin: true,
        invalidateOnRefresh: true,
        anticipatePin: 1,
      });
      const slide = gsap.to(list, {
        x: () => -distance(),
        ease: "none",
        scrollTrigger: {
          start: () => pin.start,
          end: () => pin.start + distance(),
          scrub: 0.6,
          invalidateOnRefresh: true,
        },
      });
      // Each card turns face up as it slides in.
      root.querySelectorAll<HTMLElement>("[data-turn]").forEach((el) => {
        gsap.fromTo(el, { rotationY: -180 }, { rotationY: 0, ease: "power1.inOut", scrollTrigger: { trigger: el.parentElement, containerAnimation: slide, start: "left 98%", end: () => `right ${window.innerWidth}px`, scrub: true } });
      });
      // The steps gather into one hand: a royal flush.
      const spot = (i: number) => {
        const c = cards[i];
        return distance() + window.innerWidth / 2 - (c.offsetLeft + c.offsetWidth / 2);
      };
      const gather = gsap.timeline({
        defaults: { ease: "power2.inOut" },
        scrollTrigger: { start: () => pin.start + distance() + 1, end: () => pin.start + distance() + window.innerHeight * GATHER, scrub: 0.6, invalidateOnRefresh: true },
      });
      gather
        .to(root.querySelectorAll("[data-copy]"), { opacity: 0, duration: 0.25 }, 0)
        .to(root.querySelectorAll("[data-pip]"), { opacity: 1, duration: 0.3 }, 0.2)
        .to(cards, { x: (i) => spot(i) + (i - 2) * cards[i].offsetWidth * 0.36, y: (i) => (i - 2) ** 2 * 13, rotation: (i) => (i - 2) * 9, scale: 0.84, duration: 0.8, stagger: 0.05 }, 0.05)
        .fromTo(root.querySelector("[data-flush]"), { opacity: 0, y: 24 }, { opacity: 1, y: 0, duration: 0.25, ease: "power2.out" }, 0.9);
    });
    return () => mm.revert();
  });

  return (
    <section ref={ref as React.RefObject<HTMLElement>} className={`night ${s.roadmap}`} data-still={reduced || undefined} aria-labelledby="road-title">
      <div data-pin className={s.roadPin}>
        <div className="wrap">
          <h2 id="road-title" className={s.h2}>
            From idea to champion
          </h2>
        </div>
        <div className={s.roadTrack} data-track>
          <ol className={s.roadList}>
            {ROADMAP.map((step) => (
              <li key={step.id} className={s.roadCard} data-step>
                <div className={s.roadInner} data-turn>
                  <div className={s.roadFace}>
                    <span className={s.roadNo} aria-hidden="true">
                      {step.card[0] === "T" ? "10" : step.card[0]}
                      <Spade />
                    </span>
                    <h3 data-copy>{step.title}</h3>
                    <span className={s.roadGlyph} aria-hidden="true" data-copy>
                      <Icon name={step.glyph} size={112} strokeWidth={1.1} />
                    </span>
                    <p data-copy>{step.text}</p>
                    <span className={s.roadPip} data-pip aria-hidden="true">
                      <Spade />
                    </span>
                  </div>
                  <Card faceDown decorative className={s.roadBack} />
                </div>
              </li>
            ))}
          </ol>
        </div>
        <p className={`wrap ${s.roadFlush}`} data-flush>
          Five steps make a royal flush.
        </p>
      </div>
    </section>
  );
}

function Spade() {
  return (
    <svg viewBox="0 0 20 20" fill="currentColor">
      <path d={SUIT_PATHS.s} />
    </svg>
  );
}
