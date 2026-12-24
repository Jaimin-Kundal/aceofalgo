import s from "./chips.module.css";

const DENOMS = [100, 25, 5, 1] as const;
const COLORS: Record<number, string> = { 100: "var(--chip-100)", 25: "var(--chip-25)", 5: "var(--chip-5)", 1: "var(--chip-1)" };

/** Split an amount into chip piles, at most `max` discs per pile. */
export function chipPiles(amount: number, max = 6): { denom: number; count: number }[] {
  const piles: { denom: number; count: number }[] = [];
  let left = Math.max(0, Math.round(amount));
  for (const d of DENOMS) {
    const n = Math.floor(left / d);
    if (n > 0) piles.push({ denom: d, count: Math.min(n, max) });
    left -= n * d;
  }
  return piles.slice(0, 3);
}

/** One chip, seen from above: six edge inserts and an inner ring. Points, not money. */
export function ChipDisc({ denom, className }: { denom: number; className?: string }) {
  const color = COLORS[denom];
  const light = denom === 1;
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <circle cx="12" cy="12" r="11" fill={color} />
      {[0, 60, 120, 180, 240, 300].map((a) => (
        <rect key={a} x="10.4" y="1.2" width="3.2" height="3.6" rx="0.6" fill={light ? "var(--chip-5)" : "var(--chip-insert)"} transform={`rotate(${a} 12 12)`} />
      ))}
      <circle cx="12" cy="12" r="6.6" fill="none" stroke={light ? "rgb(0 0 0 / 0.25)" : "rgb(255 246 228 / 0.55)"} strokeWidth="1" strokeDasharray="2 1.6" />
      <circle cx="12" cy="12" r="11" fill="none" stroke="rgb(0 0 0 / 0.3)" strokeWidth="0.8" />
    </svg>
  );
}

/** Stacked piles of chips for an amount, with the number beside them. */
export function ChipStack({ amount, label = true, className }: { amount: number; label?: boolean; className?: string }) {
  if (amount <= 0) return null;
  return (
    <span className={[s.stack, className].filter(Boolean).join(" ")}>
      <span className={s.piles} aria-hidden="true">
        {chipPiles(amount).map((p) => (
          <span key={p.denom} className={s.pile} style={{ ["--n" as string]: p.count }}>
            {Array.from({ length: p.count }, (_, i) => (
              <ChipDisc key={i} denom={p.denom} className={s.disc} />
            ))}
          </span>
        ))}
      </span>
      {label ? <span className={s.amount}>{amount}</span> : null}
    </span>
  );
}

export function DealerButton({ className, style }: { className?: string; style?: React.CSSProperties }) {
  return (
    <span className={[s.dealer, className].filter(Boolean).join(" ")} style={style} aria-label="Dealer button" role="img">
      D
    </span>
  );
}
