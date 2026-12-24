"use client";

import { useId, useState } from "react";
import { Avatar } from "@/components/avatar/Avatar";
import { CopyButton } from "@/components/code/CopyButton";
import { HOUSE_BOTS } from "@/lib/poker/roster";
import type { HouseStyle } from "@/lib/types";
import s from "./house.module.css";

/** How to beat each one, in line with how lib/poker/bots plays it. */
const TIPS: Record<HouseStyle, string> = {
  random: "It cannot tell a good hand from a bad one. Bet your strong hands, fold the rest, and you are ahead.",
  station: "It never folds, so never bluff it. Raise when you are ahead and it pays you every time.",
  rock: "When it raises, believe it. Fold your weak hands and take the blinds while it waits.",
  maniac: "Many of its raises are bluffs. Call with decent hands and let it do the betting.",
  shark: "It weighs its odds against the price of every call. Beat it with better odds, or by learning how it plays.",
};

/** The five house bots as a hand of cards: pick one to see how it plays and how to play it. */
export function HouseBots({ initial = "shark" }: { initial?: HouseStyle }) {
  const start = HOUSE_BOTS.findIndex((b) => b.base === initial);
  const [at, setAt] = useState(start < 0 ? 0 : start);
  const id = useId();
  const bot = HOUSE_BOTS[at];
  const style = bot.base as HouseStyle;
  const cmd = `aceofalgo play my_bot.py --vs ${style}`;

  const onKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const n = HOUSE_BOTS.length;
    const next = { ArrowRight: (at + 1) % n, ArrowLeft: (at + n - 1) % n, Home: 0, End: n - 1 }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    setAt(next);
    e.currentTarget.querySelectorAll<HTMLElement>("[role=tab]")[next]?.focus();
  };

  return (
    <div className={s.house}>
      <div role="tablist" aria-label="House bots, weakest to strongest" className={s.hand} onKeyDown={onKeyDown}>
        {HOUSE_BOTS.map((b, i) => (
          <button
            key={b.id}
            type="button"
            role="tab"
            id={`${id}-tab-${i}`}
            aria-selected={i === at}
            aria-controls={`${id}-panel`}
            tabIndex={i === at ? 0 : -1}
            className={s.card}
            onClick={() => setAt(i)}
          >
            <Avatar config={b.avatar} seed={b.id} size={96} />
            <span className={s.name}>{b.name}</span>
          </button>
        ))}
      </div>
      <p className={s.scale} aria-hidden="true">
        <span>Weakest</span>
        <span>Strongest</span>
      </p>
      <div role="tabpanel" id={`${id}-panel`} aria-labelledby={`${id}-tab-${at}`} className={s.panel}>
        <div className={s.about}>
          <h3>{bot.name}</h3>
          <p className={s.style}>{bot.style}.</p>
        </div>
        <div className={s.beat}>
          <p>{TIPS[style]}</p>
          <div className={s.cmd}>
            <code>{cmd}</code>
            <CopyButton key={cmd} text={cmd} />
          </div>
        </div>
      </div>
    </div>
  );
}
