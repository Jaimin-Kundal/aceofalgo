/**
 * Our own suit shapes, drawn on a 20 x 20 grid. Every suit keeps its own
 * silhouette so it never depends on colour alone.
 */
import type { Suit } from "@/lib/poker/cards";

export const SUIT_PATHS: Record<Suit, string> = {
  s: "M10 1.6C7.2 5 2.6 7.6 2.6 11.3c0 2.2 1.7 3.7 3.7 3.7 1.3 0 2.4-.6 3-1.5-.2 1.9-1 3.4-2.4 4.7h6.2c-1.4-1.3-2.2-2.8-2.4-4.7.6.9 1.7 1.5 3 1.5 2 0 3.7-1.5 3.7-3.7C17.4 7.6 12.8 5 10 1.6z",
  h: "M10 17.6C6 14.4 2.2 11.3 2.2 7.2c0-2.6 1.9-4.4 4.1-4.4 1.6 0 3 .9 3.7 2.3.7-1.4 2.1-2.3 3.7-2.3 2.2 0 4.1 1.8 4.1 4.4 0 4.1-3.8 7.2-7.8 10.4z",
  d: "M10 1.6Q12.6 6.1 16.6 10Q12.6 13.9 10 18.4Q7.4 13.9 3.4 10Q7.4 6.1 10 1.6z",
  c: "M6.4 6a3.6 3.6 0 1 1 7.2 0a3.6 3.6 0 1 1-7.2 0zM2.3 11.3a3.6 3.6 0 1 1 7.2 0a3.6 3.6 0 1 1-7.2 0zM10.5 11.3a3.6 3.6 0 1 1 7.2 0a3.6 3.6 0 1 1-7.2 0zM9.1 9.5h1.8c.1 3.6.8 6.2 2.7 8.6H6.4c1.9-2.4 2.6-5 2.7-8.6z",
};

export function SuitGlyph({ suit, size = 14, className }: { suit: Suit; size?: number; className?: string }) {
  return (
    <svg viewBox="0 0 20 20" width={size} height={size} className={className} aria-hidden="true" focusable="false">
      <path d={SUIT_PATHS[suit]} fill={`var(--suit-${suit})`} />
    </svg>
  );
}
