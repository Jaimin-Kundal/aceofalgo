import type { ReactNode } from "react";
import { Avatar } from "@/components/avatar/Avatar";
import { Card } from "@/components/cards/Card";
import s from "./figures.module.css";

/**
 * An illustration in a lesson. `alt` says in words everything the drawing
 * shows, so the drawing itself is one image to a screen reader.
 */
export function Figure({ alt, caption, felt, children }: { alt: string; caption: ReactNode; felt?: boolean; children: ReactNode }) {
  return (
    <figure className={s.figure}>
      <div className={s.art} data-on-felt={felt || undefined} role="img" aria-label={alt}>
        {children}
      </div>
      <figcaption>{caption}</figcaption>
    </figure>
  );
}

/** A drawing 400 units wide, so 14.5-unit text stays readable on a phone. `top` crops empty space. */
export function Draw({ h, top = 0, children }: { h: number; top?: number; children: ReactNode }) {
  return (
    <svg viewBox={`0 ${top} 400 ${h - top}`} className={s.draw} aria-hidden="true">
      {children}
    </svg>
  );
}

export function Cards({ cards, dim = [] }: { cards: string[]; dim?: string[] }) {
  return (
    <span className={s.cards}>
      {cards.map((c) => (
        <Card key={c} card={c} decorative className={dim.includes(c) ? s.dim : undefined} />
      ))}
    </span>
  );
}

/** A straight arrow, drawn without markers so it needs no ids. */
export function Arrow({ from, to, className }: { from: [number, number]; to: [number, number]; className?: string }) {
  const angle = (Math.atan2(to[1] - from[1], to[0] - from[0]) * 180) / Math.PI;
  return (
    <g className={className ?? s.arrow}>
      <path d={`M${from}L${to}`} />
      <path d="M-8 -5L0 0L-8 5" transform={`translate(${to}) rotate(${angle})`} />
    </g>
  );
}

/** A robot inside a drawing. The same size always makes the same clip, so repeated ids are harmless. */
export function Robot({ x, y, size, seed }: { x: number; y: number; size: number; seed: string }) {
  return (
    <g transform={`translate(${x} ${y})`} clipPath={`url(#robot-${size})`}>
      <clipPath id={`robot-${size}`}>
        <rect width={size} height={size} rx={size * 0.22} />
      </clipPath>
      <Avatar seed={seed} size={size} />
    </g>
  );
}

/** Steps in a row, or in a column on phones, joined by arrows. */
export function Steps({ steps }: { steps: { title: string; code?: boolean; text: string }[] }) {
  return (
    <span className={s.steps}>
      {steps.map((x) => (
        <span key={x.title} className={s.step}>
          {x.code ? <code>{x.title}</code> : <b>{x.title}</b>}
          <span>{x.text}</span>
        </span>
      ))}
    </span>
  );
}
