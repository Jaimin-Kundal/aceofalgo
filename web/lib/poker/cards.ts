export const RANKS = "23456789TJQKA";
export const SUITS = "shdc";

export type Suit = "s" | "h" | "d" | "c";

export const SUIT_NAMES: Record<Suit, string> = { s: "spades", h: "hearts", d: "diamonds", c: "clubs" };
export const SUIT_SYMBOLS: Record<Suit, string> = { s: "♠", h: "♥", d: "♦", c: "♣" };
export const RANK_NAMES: Record<string, string> = {
  "2": "two", "3": "three", "4": "four", "5": "five", "6": "six", "7": "seven", "8": "eight",
  "9": "nine", T: "ten", J: "jack", Q: "queen", K: "king", A: "ace",
};

/** Card index 0-51: rank * 4 + suit. */
export function cardIndex(card: string): number {
  const r = RANKS.indexOf(card[0]);
  const s = SUITS.indexOf(card[1]);
  if (r < 0 || s < 0 || card.length !== 2) throw new Error(`Bad card: ${card}`);
  return r * 4 + s;
}

export function cardFromIndex(i: number): string {
  return RANKS[i >> 2] + SUITS[i & 3];
}

export function fullDeck(): string[] {
  const d: string[] = [];
  for (let i = 0; i < 52; i++) d.push(cardFromIndex(i));
  return d;
}

/** "As" -> "A♠", used in hand-history text. */
export function cardText(card: string): string {
  const rank = card[0] === "T" ? "10" : card[0];
  return rank + SUIT_SYMBOLS[card[1] as Suit];
}

/** "As" -> "ace of spades", for screen readers. */
export function cardSpoken(card: string): string {
  return `${RANK_NAMES[card[0]]} of ${SUIT_NAMES[card[1] as Suit]}`;
}
