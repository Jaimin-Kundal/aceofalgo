"use client";

import { useReducedMotion } from "@/components/settings/SettingsProvider";
import { Card } from "@/components/cards/Card";
import { Icon } from "@/components/icons/Icon";
import { gsap, useGsap } from "./motion";
import { ROADMAP } from "./content";
import s from "./landing.module.css";

/** Five steps from idea to final. Desktop: pinned, scrolls sideways. Phones: swipe with snap. */
export function Roadmap() {
  const reduced = useReducedMotion();
  const ref = useGsap((root) => {
    const mm = gsap.matchMedia();
    mm.add("(min-width: 900px)", () => {
      const track = root.querySelector<HTMLElement>("[data-track]")!;
      const distance = () => Math.max(0, track.scrollWidth - track.clientWidth);
      const slide = gsap.to(track.firstElementChild, {
        x: () => -distance(),
        ease: "none",
        scrollTrigger: {
          trigger: root.querySelector("[data-pin]"),
          start: "top top",
          end: () => `+=${distance() + window.innerHeight * 0.4}`,
          pin: true,
          scrub: 0.6,
          invalidateOnRefresh: true,
          anticipatePin: 1,
        },
      });
      // Each card turns face up as it slides in.
      root.querySelectorAll<HTMLElement>("[data-turn]").forEach((el) => {
        gsap.fromTo(el, { rotationY: -180 }, { rotationY: 0, ease: "power1.inOut", scrollTrigger: { trigger: el.parentElement, containerAnimation: slide, start: "left 98%", end: "left 58%", scrub: true } });
      });
    });
    return () => mm.revert();
  });

  return (
    <section ref={ref as React.RefObject<HTMLElement>} className={`night ${s.roadmap}`} data-still={reduced || undefined} aria-labelledby="road-title">
      <div data-pin className={s.roadPin}>
        <div className="wrap">
          <h2 id="road-title" className={s.h2}>
            From idea to finals
          </h2>
        </div>
        <div className={s.roadTrack} data-track>
          <ol className={s.roadList}>
            {ROADMAP.map((step, i) => (
              <li key={step.id} className={s.roadCard}>
                <div className={s.roadInner} data-turn>
                  <div className={s.roadFace}>
                    <span className={s.roadNo} aria-hidden="true">
                      {i + 1}
                    </span>
                    <h3>{step.title}</h3>
                    <span className={s.roadGlyph} aria-hidden="true">
                      <Icon name={step.glyph} size={112} strokeWidth={1.1} />
                    </span>
                    <p>{step.text}</p>
                  </div>
                  <Card faceDown decorative className={s.roadBack} />
                </div>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}
