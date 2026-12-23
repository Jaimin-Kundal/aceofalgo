"use client";

import { useMemo, useRef, useState } from "react";
import s from "./chart.module.css";

export type Series = { id: string; label: string; points: { round: number; rating: number }[]; muted?: boolean };

type Props = {
  series: Series[];
  highlight: string | null;
  onHighlight?: (id: string | null) => void;
  /** Rank of a bot at a round, for the crosshair. */
  rankAt?: (id: string, round: number) => number | null;
  height?: number;
  label: string;
};

const PAD = { l: 44, r: 128, t: 16, b: 30 };

/** Every bot's rating after each round. One highlighted line, the rest muted. */
export function RatingChart({ series, highlight, onHighlight, rankAt, height = 340, label }: Props) {
  const [hoverRound, setHoverRound] = useState<number | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const W = 960;
  const H = height;

  const { minR, maxR, rounds, ticks } = useMemo(() => {
    const all = series.flatMap((x) => x.points);
    const lo = Math.min(...all.map((p) => p.rating), 1000);
    const hi = Math.max(...all.map((p) => p.rating), 1000);
    const minR = Math.floor((lo - 10) / 50) * 50;
    const maxR = Math.ceil((hi + 10) / 50) * 50;
    const rounds = Math.max(...all.map((p) => p.round), 1);
    const ticks: number[] = [];
    const step = maxR - minR > 300 ? 100 : 50;
    for (let v = minR; v <= maxR; v += step) ticks.push(v);
    return { minR, maxR, rounds, ticks };
  }, [series]);

  const x = (round: number) => PAD.l + ((round - 1) / Math.max(1, rounds - 1)) * (W - PAD.l - PAD.r);
  const y = (rating: number) => PAD.t + (1 - (rating - minR) / (maxR - minR)) * (H - PAD.t - PAD.b);
  const path = (pts: Series["points"]) => pts.map((p, i) => `${i ? "L" : "M"}${x(p.round).toFixed(1)} ${y(p.rating).toFixed(1)}`).join(" ");

  const hl = series.find((x) => x.id === highlight) ?? null;
  const ordered = [...series].sort((a, b) => (a.id === highlight ? 1 : b.id === highlight ? -1 : 0));
  const hlPoint = hl && hoverRound ? hl.points.find((p) => p.round === hoverRound) : null;
  const end = hl?.points[hl.points.length - 1];

  const onMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const svg = svgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    const px = ((e.clientX - rect.left) / rect.width) * W;
    const r = Math.round(((px - PAD.l) / (W - PAD.l - PAD.r)) * (rounds - 1)) + 1;
    setHoverRound(r >= 1 && r <= rounds ? r : null);
  };

  return (
    <figure className={s.figure}>
      <svg
        ref={svgRef}
        viewBox={`0 0 ${W} ${H}`}
        className={s.svg}
        role="img"
        aria-label={label}
        onPointerMove={onMove}
        onPointerLeave={() => setHoverRound(null)}
      >
        {ticks.map((t) => (
          <g key={t}>
            <line x1={PAD.l} x2={W - PAD.r} y1={y(t)} y2={y(t)} className={t === 1000 ? s.gridStart : s.grid} />
            <text x={PAD.l - 8} y={y(t) + 4} className={s.axis} textAnchor="end">
              {t}
            </text>
          </g>
        ))}
        {Array.from({ length: rounds }, (_, i) => i + 1)
          .filter((r) => r === 1 || r === rounds || r % 2 === 0)
          .map((r) => (
            <text key={r} x={x(r)} y={H - 8} className={s.axis} textAnchor="middle">
              {r === 1 ? "Round 1" : r}
            </text>
          ))}

        {ordered.map((ser) => {
          const isHl = ser.id === highlight;
          return (
            <g key={ser.id}>
              <path d={path(ser.points)} pathLength={isHl ? 1 : undefined} className={isHl ? s.lineHl : ser.muted ? s.lineHouse : s.line} />
              {onHighlight ? (
                <path
                  d={path(ser.points)}
                  className={s.hit}
                  onPointerEnter={() => onHighlight(ser.id)}
                  onClick={() => onHighlight(ser.id)}
                >
                  <title>{ser.label}</title>
                </path>
              ) : null}
            </g>
          );
        })}

        {hl && end ? (
          <g className={s.endLabel}>
            <circle cx={x(end.round)} cy={y(end.rating)} r={4.5} className={s.dot} />
            <text x={x(end.round) + 10} y={y(end.rating) - 2} className={s.endName}>
              {hl.label}
            </text>
            <text x={x(end.round) + 10} y={y(end.rating) + 15} className={s.endValue}>
              {Math.round(end.rating)}
            </text>
          </g>
        ) : null}

        {hoverRound ? (
          <g pointerEvents="none">
            <line x1={x(hoverRound)} x2={x(hoverRound)} y1={PAD.t} y2={H - PAD.b} className={s.cross} />
            {hlPoint && hl ? (
              <>
                <circle cx={x(hoverRound)} cy={y(hlPoint.rating)} r={5} className={s.dot} />
                <g transform={`translate(${Math.min(x(hoverRound) + 10, W - PAD.r - 150)} ${Math.max(PAD.t + 4, y(hlPoint.rating) - 44)})`}>
                  <rect width="150" height="40" rx="6" className={s.tip} />
                  <text x="10" y="17" className={s.tipText}>
                    Round {hoverRound}: {Math.round(hlPoint.rating)}
                  </text>
                  <text x="10" y="32" className={s.tipSub}>
                    {rankAt ? `Rank ${rankAt(hl.id, hoverRound) ?? "–"}` : hl.label}
                  </text>
                </g>
              </>
            ) : null}
          </g>
        ) : null}
      </svg>
    </figure>
  );
}
