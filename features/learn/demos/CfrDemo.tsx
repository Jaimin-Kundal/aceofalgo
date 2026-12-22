"use client";

import { useRef, useState } from "react";
import { Button } from "@/components/ui";
import { KuhnCfr } from "./kuhn";
import s from "../learn.module.css";

const CARDS = ["Jack", "Queen", "King"];
const ROWS = [
  { h: "", who: "Player 1, first to act", act: "bets" },
  { h: "p", who: "Player 2, after a check", act: "bets" },
  { h: "b", who: "Player 2, facing a bet", act: "calls" },
  { h: "pb", who: "Player 1, after check then bet", act: "calls" },
];
const TARGET = -1 / 18;

/** Step through CFR iterations and watch the strategy converge. */
export function CfrDemo() {
  const solver = useRef<KuhnCfr>(new KuhnCfr());
  const [, force] = useState(0);
  const [trail, setTrail] = useState<{ it: number; v: number }[]>([]);
  const cfr = solver.current;

  const step = (n: number) => {
    // Grow in slices so the curve has points to draw.
    const slices = Math.min(n, 20);
    const per = Math.ceil(n / slices);
    const pts: { it: number; v: number }[] = [];
    for (let i = 0; i < slices; i++) {
      cfr.run(per);
      pts.push({ it: cfr.iterations, v: cfr.value() });
    }
    setTrail((t) => [...t, ...pts].slice(-400));
    force((x) => x + 1);
  };
  const reset = () => {
    solver.current = new KuhnCfr();
    setTrail([]);
    force((x) => x + 1);
  };

  const W = 340;
  const H = 120;
  const maxIt = Math.max(10, trail[trail.length - 1]?.it ?? 10);
  const lx = (it: number) => (Math.log10(it) / Math.log10(maxIt)) * W;
  const ly = (v: number) => H / 2 - (v - TARGET) * 300;
  const line = trail.map((p) => `${lx(p.it).toFixed(1)},${Math.max(0, Math.min(H, ly(p.v))).toFixed(1)}`).join(" ");
  const value = cfr.iterations ? cfr.value() : null;

  return (
    <section className={s.demo} aria-labelledby="cfr-title">
      <h3 id="cfr-title" className={s.demoTitle}>
        Try it: run CFR on Kuhn poker
      </h3>
      <div className={s.presets} role="group" aria-label="Iterations">
        <Button size="sm" variant="primary" onClick={() => step(1)}>
          +1 iteration
        </Button>
        <Button size="sm" onClick={() => step(10)}>
          +10
        </Button>
        <Button size="sm" onClick={() => step(100)}>
          +100
        </Button>
        <Button size="sm" onClick={() => step(1000)}>
          +1,000
        </Button>
        <Button size="sm" variant="quiet" icon="reset" onClick={reset}>
          Reset
        </Button>
      </div>
      <p className={s.demoMeta} aria-live="polite">
        {cfr.iterations.toLocaleString("en-IN")} iterations
        {value !== null ? ` · player 1 expects ${value.toFixed(4)} chips a hand (theory: −0.0556)` : " · every strategy starts at 50%"}
      </p>
      <div className={s.tableScroll}>
        <table className={s.cfrTable}>
          <caption className="visually-hidden">Average strategy at each decision, by card</caption>
          <thead>
            <tr>
              <th scope="col">Decision</th>
              {CARDS.map((c) => (
                <th key={c} scope="col">
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {ROWS.map((r) => (
              <tr key={r.h}>
                <th scope="row">
                  {r.who}: <em>{r.act}</em>
                </th>
                {[0, 1, 2].map((card) => {
                  const p = cfr.average(card + r.h);
                  return (
                    <td key={card}>
                      <span className={s.prob}>
                        <span className={s.probBar} style={{ transform: `scaleX(${p})` }} aria-hidden="true" />
                        <span className="num">{Math.round(p * 100)}%</span>
                      </span>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {trail.length > 1 ? (
        <svg viewBox={`0 0 ${W} ${H}`} className={s.eqChart} role="img" aria-label="Player 1's expected value approaching minus one eighteenth as iterations grow">
          <line x1="0" x2={W} y1={H / 2} y2={H / 2} className={s.eqGuide} />
          <text x="4" y={H / 2 - 6} className={s.chartNote}>
            −1/18
          </text>
          <polyline points={line} className={s.eqLine} />
        </svg>
      ) : null}
      <p className={s.demoNote}>
        Watch the King: it learns to bet and call every time. The Jack learns to bluff sometimes, and the Queen mostly checks and calls only some of the time.
      </p>
    </section>
  );
}
