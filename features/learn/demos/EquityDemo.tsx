"use client";

import { useEffect, useRef, useState } from "react";
import { Card } from "@/components/cards/Card";
import { Button, uiStyles } from "@/components/ui";
import { cardText, fullDeck, SUIT_NAMES, type Suit } from "@/lib/poker/cards";
import { heroEquity } from "@/lib/poker/equity";
import s from "../learn.module.css";

const DECK = fullDeck();
const TARGET = 3000;
const BATCH = 60;

const PRESETS: { label: string; hole: [string, string]; board: string[] }[] = [
  { label: "Pocket aces", hole: ["As", "Ah"], board: [] },
  { label: "Seven-two", hole: ["7d", "2c"], board: [] },
  { label: "Flush draw", hole: ["Ah", "Th"], board: ["Kh", "7h", "2c"] },
  { label: "Top pair", hole: ["Kd", "Qs"], board: ["Kc", "8h", "3d", "5s"] },
];

function CardSelect({ value, onChange, label, used, optional }: { value: string; onChange: (v: string) => void; label: string; used: Set<string>; optional?: boolean }) {
  return (
    <label className={s.cardSelect}>
      <span>{label}</span>
      <select className={uiStyles.select} value={value} onChange={(e) => onChange(e.target.value)}>
        {optional ? <option value="">None</option> : null}
        {(["s", "h", "d", "c"] as Suit[]).map((suit) => (
          <optgroup key={suit} label={SUIT_NAMES[suit]}>
            {DECK.filter((c) => c[1] === suit).map((c) => (
              <option key={c} value={c} disabled={used.has(c) && c !== value}>
                {cardText(c)}
              </option>
            ))}
          </optgroup>
        ))}
      </select>
    </label>
  );
}

/** Pick two cards and a board, then watch the win percentage settle as simulated deals run. */
export function EquityDemo() {
  const [hole, setHole] = useState<[string, string]>(["Ah", "Th"]);
  const [board, setBoard] = useState<string[]>(["Kh", "7h", "2c", "", ""]);
  const [opponents, setOpponents] = useState(2);
  const [samples, setSamples] = useState(0);
  const [estimate, setEstimate] = useState<number | null>(null);
  const [path, setPath] = useState<number[]>([]);
  const raf = useRef<number | null>(null);

  const realBoard = board.filter(Boolean);
  const boardOk = [0, 3, 4, 5].includes(realBoard.length) && board.slice(0, realBoard.length).every(Boolean);
  const used = new Set([...hole, ...realBoard]);

  const stop = () => {
    if (raf.current) cancelAnimationFrame(raf.current);
    raf.current = null;
  };
  useEffect(() => stop, []);

  const run = () => {
    stop();
    let wins = 0;
    let n = 0;
    const trail: number[] = [];
    setPath([]);
    const tick = () => {
      // One batch per frame keeps the page responsive.
      wins += heroEquity(hole, realBoard, opponents, BATCH) * BATCH;
      n += BATCH;
      const est = wins / n;
      trail.push(est);
      setSamples(n);
      setEstimate(est);
      setPath(trail.slice());
      if (n < TARGET) raf.current = requestAnimationFrame(tick);
      else raf.current = null;
    };
    raf.current = requestAnimationFrame(tick);
  };

  const setPreset = (p: (typeof PRESETS)[number]) => {
    stop();
    setHole(p.hole);
    setBoard([...p.board, "", "", "", "", ""].slice(0, 5));
    setEstimate(null);
    setSamples(0);
    setPath([]);
  };

  const W = 320;
  const H = 90;
  const pts = path.map((v, i) => `${(i / Math.max(1, TARGET / BATCH - 1)) * W},${H - v * H}`).join(" ");

  return (
    <section className={s.demo} aria-labelledby="eq-title">
      <h3 id="eq-title" className={s.demoTitle}>
        Try it: how often do these cards win?
      </h3>
      <div className={s.presets} role="group" aria-label="Examples">
        {PRESETS.map((p) => (
          <Button key={p.label} size="sm" onClick={() => setPreset(p)}>
            {p.label}
          </Button>
        ))}
      </div>
      <div className={s.eqGrid}>
        <fieldset className={s.eqField}>
          <legend>Your cards</legend>
          <CardSelect label="Card 1" value={hole[0]} used={used} onChange={(v) => setHole([v, hole[1]])} />
          <CardSelect label="Card 2" value={hole[1]} used={used} onChange={(v) => setHole([hole[0], v])} />
        </fieldset>
        <fieldset className={s.eqField}>
          <legend>Board (0, 3, 4 or 5 cards)</legend>
          {board.map((c, i) => (
            <CardSelect key={i} label={i < 3 ? `Flop ${i + 1}` : i === 3 ? "Turn" : "River"} value={c} optional used={used} onChange={(v) => setBoard(board.map((x, j) => (j === i ? v : x)))} />
          ))}
        </fieldset>
        <label className={s.cardSelect}>
          <span>Opponents</span>
          <select className={uiStyles.select} value={opponents} onChange={(e) => setOpponents(Number(e.target.value))}>
            {[1, 2, 3, 4, 5].map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className={s.cardRow} aria-hidden="true">
        <Card card={hole[0]} />
        <Card card={hole[1]} />
        <span className={s.cardGap} />
        {board.map((c, i) => (c ? <Card key={i} card={c} /> : <span key={i} className={s.emptyCard} />))}
      </div>
      {!boardOk ? <p className={s.warn}>Fill the board from the left: 3 cards for the flop, then the turn, then the river.</p> : null}
      <div className={s.eqRun}>
        <Button variant="primary" onClick={run} disabled={!boardOk}>
          Deal {TARGET.toLocaleString("en-IN")} times
        </Button>
        <div className={s.eqResult} aria-live="polite">
          <span className={s.eqBig}>{estimate === null ? "–" : `${(estimate * 100).toFixed(1)}%`}</span>
          <span>{samples ? `after ${samples.toLocaleString("en-IN")} simulated deals against ${opponents} random hand${opponents > 1 ? "s" : ""}` : "Press the button to start"}</span>
        </div>
      </div>
      {path.length > 1 ? (
        <svg viewBox={`0 0 ${W} ${H}`} className={s.eqChart} role="img" aria-label={`The estimate moves around early, then settles near ${(estimate! * 100).toFixed(0)}%`}>
          <line x1="0" x2={W} y1={H - estimate! * H} y2={H - estimate! * H} className={s.eqGuide} />
          <polyline points={pts} className={s.eqLine} />
        </svg>
      ) : null}
    </section>
  );
}
