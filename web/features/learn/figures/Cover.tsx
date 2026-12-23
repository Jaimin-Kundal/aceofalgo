import type { ReactNode } from "react";
import { SUIT_PATHS } from "@/components/cards/suits";
import { ChipDisc } from "@/components/table/Chips";
import type { Suit } from "@/lib/poker/cards";
import { Robot } from "./parts";
import s from "./figures.module.css";

/** A small playing card, centred on x, y. */
function Mini({ x, y, turn = 0, card, w = 38 }: { x: number; y: number; turn?: number; card: string; w?: number }) {
  const suit = card[1] as Suit;
  const k = w / 38;
  return (
    <g transform={`translate(${x} ${y}) rotate(${turn}) scale(${k})`}>
      <rect x="-19" y="-26.6" width="38" height="53.2" rx="4.6" className={s.coverCard} />
      <text x="-10.5" y="-9" textAnchor="middle" className={s.coverRank} fill={`var(--suit-${suit})`}>
        {card[0] === "T" ? "10" : card[0]}
      </text>
      <path d={SUIT_PATHS[suit]} transform="translate(-5 0) scale(1.05)" fill={`var(--suit-${suit})`} />
    </g>
  );
}

function Chip({ x, y, size, denom }: { x: number; y: number; size: number; denom: number }) {
  return (
    <svg x={x} y={y} width={size} height={size} viewBox="0 0 24 24">
      <ChipDisc denom={denom} />
    </svg>
  );
}

const NET = [[60, [26, 48, 70, 92]], [120, [20, 40, 60, 80, 100]], [180, [40, 60, 80]]] as const;

const ART: Record<string, { on: "felt" | "lacquer" | "rail"; art: ReactNode }> = {
  "poker-in-10-minutes": {
    on: "felt",
    art: ["Td", "Jc", "Qh", "Ks", "Ah"].map((c, i) => <Mini key={c} card={c} x={64 + i * 28} y={66 + Math.abs(i - 2) ** 2 * 3} turn={(i - 2) * 9} w={50} />),
  },
  "your-first-bot": {
    on: "lacquer",
    art: (
      <>
        <path d="M66 32L36 60L66 88M174 32L204 60L174 88" className={s.coverBrass} strokeWidth="9" />
        <Robot x={83} y={23} size={74} seed="house-shark" />
      </>
    ),
  },
  "odds-and-monte-carlo": {
    on: "rail",
    art: (
      <>
        <circle cx="158" cy="60" r="36" className={s.coverTrack} />
        <circle cx="158" cy="60" r="36" pathLength="100" strokeDasharray="36 100" transform="rotate(-90 158 60)" className={s.coverRing} />
        <Chip x={142} y={44} size={32} denom={5} />
        <Mini card="Ah" x={62} y={62} turn={-9} w={48} />
        <Mini card="Th" x={92} y={62} turn={8} w={48} />
      </>
    ),
  },
  "reading-opponents": {
    on: "felt",
    art: (
      <>
        <Robot x={24} y={36} size={52} seed="house-station" />
        <Robot x={164} y={36} size={52} seed="house-maniac" />
        <Robot x={89} y={26} size={62} seed="house-rock" />
        <circle cx="120" cy="57" r="43" className={s.coverBrass} strokeWidth="6" />
        <path d="M151 88L172 109" className={s.coverBrass} strokeWidth="11" />
      </>
    ),
  },
  "kuhn-poker-and-cfr": {
    on: "lacquer",
    art: (
      <>
        <path d="M120 14L56 52M120 14V52M120 14L184 52" className={s.coverBrass} strokeWidth="4" />
        <circle cx="120" cy="14" r="7" className={s.coverDot} />
        <Mini card="Jc" x={56} y={78} w={48} />
        <Mini card="Qd" x={120} y={78} w={48} />
        <Mini card="Ks" x={184} y={78} w={48} />
      </>
    ),
  },
  "rl-from-zero": {
    on: "rail",
    art: (
      <>
        <path d="M82 24A52 52 0 0 0 82 96M158 96A52 52 0 0 0 158 24" className={s.coverBrass} strokeWidth="5" />
        <path d="M70 96H83V83M170 24H157V37" className={s.coverBrass} strokeWidth="5" />
        <Robot x={91} y={31} size={58} seed="house-maniac" />
        <Chip x={22} y={46} size={28} denom={5} />
        <Chip x={190} y={46} size={28} denom={25} />
      </>
    ),
  },
  "deep-rl-and-self-play": {
    on: "felt",
    art: (
      <>
        <path d={NET.slice(0, 2).map(([x, ys], i) => ys.map((y) => NET[i + 1][1].map((y2) => `M${x} ${y}L${NET[i + 1][0]} ${y2}`).join("")).join("")).join("")} className={s.coverWires} />
        {NET.map(([x, ys], i) => ys.map((y) => <circle key={`${x}${y}`} cx={x} cy={y} r="8" className={i === 1 ? s.coverCream : s.coverDot} />))}
      </>
    ),
  },
  "test-like-the-arena": {
    on: "lacquer",
    art: (
      <>
        <path d="M120 8V20M108 8H132M155 28L162 21" className={s.coverBrass} strokeWidth="6" />
        <circle cx="120" cy="64" r="42" className={s.coverFace} />
        <path d="M101 65L115 79L141 51" className={s.coverCheck} />
      </>
    ),
  },
  "rules-and-submission": {
    on: "rail",
    art: (
      <>
        <path d="M94 66H146V120H94z" className={s.coverDot} />
        <path d="M40 82H92V120H40zM148 92H200V120H148z" className={s.coverStep} />
        <Robot x={99} y={22} size={42} seed="house-shark" />
        <Robot x={47} y={38} size={42} seed="house-rock" />
        <Robot x={155} y={48} size={42} seed="house-station" />
      </>
    ),
  },
};

export const COVERS = Object.keys(ART);

/** The picture on a lesson's card. Decorative: the title is right below it. */
export function Cover({ slug }: { slug: string }) {
  const c = ART[slug];
  if (!c) return null;
  return (
    <svg viewBox="0 0 240 120" className={s.cover} data-on={c.on} aria-hidden="true" preserveAspectRatio="xMidYMid slice">
      {c.art}
    </svg>
  );
}
