/** Player avatars: a small robot built from parts. Stored as this plain object. */

export const AVATAR_COLORS = {
  cream: "#fff3dc",
  brass: "#e5b54b",
  crimson: "#c4213d",
  emerald: "#1d8a61",
  sky: "#7db4e6",
  lilac: "#b79be0",
  steel: "#aab3ba",
  ink: "#2a1a1e",
} as const;
export type AvatarColor = keyof typeof AVATAR_COLORS;
export const COLOR_NAMES = Object.keys(AVATAR_COLORS) as AvatarColor[];

export const AVATAR_PARTS = {
  head: ["round", "block", "chip", "hex", "tall", "shield"],
  eyes: ["dots", "visor", "sleepy", "wink", "sharp", "monocle", "bars", "wide"],
  mouth: ["smile", "flat", "smirk", "grin", "moustache", "surprised"],
  hat: ["none", "crown", "tophat", "visor", "antenna", "beanie", "bow"],
  outfit: ["tee", "bowtie", "tie", "hoodie", "scarf"],
  pattern: ["plain", "suit", "stripes", "chip"],
  suit: ["s", "h", "d", "c"],
} as const;
type Parts = typeof AVATAR_PARTS;
type Part = keyof Parts;

export type AvatarConfig = { [K in Part]: Parts[K][number] } & { headColor: AvatarColor; hatColor: AvatarColor; outfitColor: AvatarColor; bgColor: AvatarColor };

const COLOR_KEYS = ["headColor", "hatColor", "outfitColor", "bgColor"] as const;

function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** The same seed always gives the same avatar. */
export function avatarFromSeed(seed: string): AvatarConfig {
  let n = hash(seed) || 1;
  const next = (max: number) => {
    n ^= n << 13;
    n ^= n >>> 17;
    n ^= n << 5;
    return (n >>> 0) % max;
  };
  const pick = <T,>(list: readonly T[]) => list[next(list.length)];
  const bgColor = pick(COLOR_NAMES);
  const headColor = pick(COLOR_NAMES.filter((c) => c !== bgColor && c !== "ink"));
  return {
    head: pick(AVATAR_PARTS.head),
    eyes: pick(AVATAR_PARTS.eyes),
    mouth: pick(AVATAR_PARTS.mouth),
    hat: pick(AVATAR_PARTS.hat),
    outfit: pick(AVATAR_PARTS.outfit),
    pattern: pick(AVATAR_PARTS.pattern),
    suit: pick(AVATAR_PARTS.suit),
    bgColor,
    headColor,
    hatColor: pick(COLOR_NAMES.filter((c) => c !== bgColor)),
    outfitColor: pick(COLOR_NAMES.filter((c) => c !== bgColor && c !== headColor)),
  };
}

/** Keeps only known parts, so nothing a browser sends is stored or drawn unchecked. */
export function cleanAvatar(input: unknown, seed: string): AvatarConfig {
  const out = avatarFromSeed(seed);
  if (typeof input !== "object" || input === null) return out;
  const src = input as Record<string, unknown>;
  for (const k of Object.keys(AVATAR_PARTS) as Part[]) {
    if ((AVATAR_PARTS[k] as readonly unknown[]).includes(src[k])) (out as Record<string, unknown>)[k] = src[k];
  }
  for (const k of COLOR_KEYS) if (COLOR_NAMES.includes(src[k] as AvatarColor)) out[k] = src[k] as AvatarColor;
  return out;
}
