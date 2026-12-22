import { cardSpoken, type Suit } from "@/lib/poker/cards";
import { SUIT_PATHS } from "./suits";
import s from "./cards.module.css";

type Props = {
  card?: string | null;
  faceDown?: boolean;
  className?: string;
  style?: React.CSSProperties;
  /** Hide from screen readers when the surrounding text already says it. */
  decorative?: boolean;
};

const RANK_LABEL: Record<string, string> = { T: "10" };

/** One of our own cards: condensed index, drawn pips, chip-red lattice back. */
export function Card({ card, faceDown, className, style, decorative }: Props) {
  const down = faceDown || !card;
  const label = down ? "face-down card" : cardSpoken(card!);
  const a11y = decorative ? { "aria-hidden": true as const } : { role: "img" as const, "aria-label": label };
  if (down) {
    return (
      <span className={[s.card, s.back, className].filter(Boolean).join(" ")} style={style} {...a11y}>
        <span className={s.backFrame} />
      </span>
    );
  }
  const rank = RANK_LABEL[card![0]] ?? card![0];
  const suit = card![1] as Suit;
  return (
    <span className={[s.card, s.face, className].filter(Boolean).join(" ")} style={{ ...style, ["--suit" as string]: `var(--suit-${suit})` }} data-suit={suit} {...a11y}>
      <span className={s.index}>
        <span className={s.rank} data-wide={rank === "10" || undefined}>
          {rank}
        </span>
        <svg viewBox="0 0 20 20" className={s.pipSmall} aria-hidden="true">
          <path d={SUIT_PATHS[suit]} />
        </svg>
      </span>
      <svg viewBox="0 0 20 20" className={s.pipBig} aria-hidden="true">
        <path d={SUIT_PATHS[suit]} />
      </svg>
    </span>
  );
}

/** A card that can turn from its back to its face (board cards, reveals). */
export function FlipCard({ card, up, className, style }: { card: string | null; up: boolean; className?: string; style?: React.CSSProperties }) {
  return (
    <span className={[s.flip, className].filter(Boolean).join(" ")} data-up={up || undefined} style={style} role="img" aria-label={up && card ? cardSpoken(card) : "face-down card"}>
      <span className={s.flipInner}>
        <Card faceDown decorative className={s.flipBack} />
        <Card card={card ?? "As"} decorative className={s.flipFront} />
      </span>
    </span>
  );
}
