"use client";

import { useState } from "react";
import { useReducedMotion } from "@/components/settings/SettingsProvider";
import { Card } from "@/components/cards/Card";
import { Icon } from "@/components/icons/Icon";
import { CopyButton } from "@/components/code/CopyButton";
import codeStyles from "@/components/code/code.module.css";
import { ScrollTrigger, useGsap } from "./motion";
import s from "./landing.module.css";

type Part = { id: string; title: string; glyph: string; text: string; code: string; html: string };

function Snippet({ part }: { part: Part }) {
  return (
    <figure className={codeStyles.block}>
      <figcaption className={codeStyles.bar}>
        <span className={codeStyles.lang}>bot.py · {part.title.toLowerCase()}</span>
        <CopyButton text={part.code} />
      </figcaption>
      <div className={codeStyles.code} dangerouslySetInnerHTML={{ __html: part.html }} />
    </figure>
  );
}

/** A bot as a fanned hand of four cards; the current part lifts and its code slides in. */
export function InsideBotClient({ parts }: { parts: Part[] }) {
  const [active, setActive] = useState(0);
  const still = useReducedMotion();

  const ref = useGsap((root) => {
    root.querySelectorAll<HTMLElement>("[data-step]").forEach((el, i) => {
      ScrollTrigger.create({
        trigger: el,
        start: "top 55%",
        end: "bottom 55%",
        onToggle: (self) => self.isActive && setActive(i),
      });
    });
  });

  return (
    <section ref={ref as React.RefObject<HTMLElement>} className={`night ${s.inside}`} data-cover data-still={still || undefined} aria-labelledby="inside-title">
      <div className={`wrap ${s.insideGrid}`}>
        <div className={s.insideSticky}>
          <h2 id="inside-title" className={s.h2}>
            What’s inside a bot
          </h2>
          <div className={s.fan} aria-hidden="true">
            {parts.map((p, i) => (
              <span key={p.id} className={s.fanCard} data-i={i} data-active={i === active || undefined} data-up={still || i <= active || undefined}>
                <span className={s.fanInner}>
                  <span className={s.fanFace}>
                    <Icon name={p.glyph} size={52} strokeWidth={1.4} />
                    <span className={s.fanTitle}>{p.title}</span>
                  </span>
                  <Card faceDown decorative className={s.fanBack} />
                </span>
              </span>
            ))}
          </div>
          <div className={s.codeStage}>
            {parts.map((p, i) => (
              <div key={p.id} className={s.codeSlide} data-active={i === active || undefined} inert={i !== active}>
                <Snippet part={p} />
              </div>
            ))}
          </div>
        </div>
        <ol className={s.steps}>
          {parts.map((p, i) => (
            <li key={p.id} data-step className={s.step} data-active={i === active || undefined}>
              <h3 className={s.stepTitle}>
                {p.title}
              </h3>
              <p>{p.text}</p>
              <div className={s.stepCode}>
                <Snippet part={p} />
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
