import { SUIT_PATHS } from "@/components/cards/suits";
import { event } from "@/config/event";
import s from "./nav.module.css";

/** The league mark: an ivory ace with a bracketed spade, beside the wordmark. */
export function Logo({ compact }: { compact?: boolean }) {
  return (
    <span className={s.logo}>
      <svg viewBox="0 0 28 36" width="22" height="28" aria-hidden="true" className={s.mark}>
        <rect x="1" y="1" width="26" height="34" rx="4" fill="var(--card-face)" stroke="var(--card-edge)" />
        <text x="5" y="13" fontFamily="var(--font-display)" fontSize="11" fill="#1f1230">
          A
        </text>
        <g transform="translate(7 14) scale(0.7)">
          <path d={SUIT_PATHS.s} fill="#1f1230" />
        </g>
        <path d="M6.5 15.5l-2 3.5 2 3.5M21.5 15.5l2 3.5-2 3.5" fill="none" stroke="#d11f47" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      {compact ? null : <span className={s.word}>{event.name}</span>}
    </span>
  );
}
