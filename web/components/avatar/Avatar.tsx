import { AVATAR_COLORS, avatarFromSeed, type AvatarConfig } from "@/lib/avatar";
import { SUIT_PATHS } from "@/components/cards/suits";
import s from "./avatar.module.css";

const DARK = "#2a1a1e";
const LIGHT = "#fff3dc";
/** Light features on dark heads, dark on the rest. */
const onHead = (c: AvatarConfig["headColor"]) => (c === "ink" || c === "crimson" || c === "emerald" ? LIGHT : DARK);

function Pattern({ a }: { a: AvatarConfig }) {
  const fill = a.bgColor === "ink" || a.bgColor === "crimson" || a.bgColor === "emerald" ? "rgb(255 243 220 / 0.2)" : "rgb(42 26 30 / 0.15)";
  if (a.pattern === "suit") return <path d={SUIT_PATHS[a.suit]} transform="translate(-6 -8) scale(3.8)" fill={fill} />;
  if (a.pattern === "stripes") return <path d="M-4 20L20 -4h9L-4 29zM-4 44L44 -4h9L-4 53zM2 66L66 2v9L11 66zM26 66l40-40v9L35 66zM50 66l16-16v9l-7 7z" fill={fill} />;
  if (a.pattern === "chip") return <circle cx="32" cy="32" r="27" fill="none" stroke={fill} strokeWidth="8" strokeDasharray="14.1 14.1" />;
  return null;
}

function Outfit({ a }: { a: AvatarConfig }) {
  const c = AVATAR_COLORS[a.outfitColor];
  const trim = a.outfitColor === "ink" || a.outfitColor === "crimson" || a.outfitColor === "emerald" ? LIGHT : DARK;
  return (
    <>
      <path d="M10 66c0-11 9-15.5 22-15.5S54 55 54 66z" fill={c} />
      {a.outfit === "bowtie" ? <path d="M32 54.5l-7-3.6v7.2zM32 54.5l7-3.6v7.2z" fill={trim} /> : null}
      {a.outfit === "tie" ? <path d="M29.8 51h4.4l-1 3 2.2 9.5h-6.8L30.8 54z" fill={trim} /> : null}
      {a.outfit === "hoodie" ? <path d="M18.5 55c2.5-5.5 24.5-5.5 27 0-4.5 4.6-22.5 4.6-27 0zM28 58v6M36 58v6" fill="none" stroke={trim} strokeWidth="2" strokeLinecap="round" /> : null}
      {a.outfit === "scarf" ? <path d="M20 50.5h24v5.5H20zM37 55h6v10h-6z" fill={trim} /> : null}
    </>
  );
}

function Head({ a }: { a: AvatarConfig }) {
  const fill = AVATAR_COLORS[a.headColor];
  switch (a.head) {
    case "block":
      return <rect x="17" y="18" width="30" height="31" rx="6" fill={fill} />;
    case "tall":
      return <rect x="19.5" y="15" width="25" height="35" rx="12.5" fill={fill} />;
    case "hex":
      return <path d="M32 15.5l15.5 8.6v17.2L32 49.9l-15.5-8.6V24.1z" fill={fill} stroke={fill} strokeWidth="2" strokeLinejoin="round" />;
    case "shield":
      return <path d="M17 18.5c9 1.5 21 1.5 30 0 1 15-1.5 26-15 31.5C18.5 44.5 16 33.5 17 18.5z" fill={fill} stroke={fill} strokeWidth="2" strokeLinejoin="round" />;
    case "chip":
      return (
        <>
          <circle cx="32" cy="33" r="17" fill={fill} />
          <circle cx="32" cy="33" r="15.2" fill="none" stroke={onHead(a.headColor)} strokeOpacity="0.55" strokeWidth="3.6" strokeDasharray="6 9.920" />
        </>
      );
    default:
      return <circle cx="32" cy="33" r="16.5" fill={fill} />;
  }
}

function Eyes({ a }: { a: AvatarConfig }) {
  const c = onHead(a.headColor);
  const line = { fill: "none", stroke: c, strokeWidth: 2.4, strokeLinecap: "round" as const };
  switch (a.eyes) {
    case "visor":
      return (
        <>
          <rect x="20.5" y="26.5" width="23" height="8" rx="4" fill={c} />
          <path d="M24.5 30.5h6" stroke={AVATAR_COLORS[a.headColor]} strokeWidth="2.2" strokeLinecap="round" />
        </>
      );
    case "sleepy":
      return <path d="M23.5 30.5c1.5 2 4.5 2 6 0M34.5 30.5c1.5 2 4.5 2 6 0" {...line} />;
    case "wink":
      return (
        <>
          <circle cx="26.5" cy="30.5" r="2.6" fill={c} />
          <path d="M34.5 31c1.5-2 4.5-2 6 0" {...line} />
        </>
      );
    case "sharp":
      return <path d="M22.5 26.5l7.5 3.5-1 4h-4.5zM41.5 26.5L34 30l1 4h4.5z" fill={c} />;
    case "monocle":
      return (
        <>
          <circle cx="26.5" cy="30.5" r="2.4" fill={c} />
          <circle cx="37.5" cy="30.5" r="2.4" fill={c} />
          <circle cx="37.5" cy="30.5" r="5.6" fill="none" stroke={c} strokeWidth="1.8" />
          <path d="M42.5 33.5c1.5 3 1.5 6 .5 9" fill="none" stroke={c} strokeWidth="1.4" strokeLinecap="round" />
        </>
      );
    case "bars":
      return <path d="M24 27.5v6M28.5 27.5v6M35.5 27.5v6M40 27.5v6" {...line} />;
    case "wide":
      return (
        <>
          <circle cx="26" cy="30.5" r="4.4" fill={c} />
          <circle cx="38" cy="30.5" r="4.4" fill={c} />
          <circle cx="27.3" cy="29.2" r="1.5" fill={AVATAR_COLORS[a.headColor]} />
          <circle cx="39.3" cy="29.2" r="1.5" fill={AVATAR_COLORS[a.headColor]} />
        </>
      );
    default:
      return (
        <>
          <circle cx="26.5" cy="30.5" r="2.6" fill={c} />
          <circle cx="37.5" cy="30.5" r="2.6" fill={c} />
        </>
      );
  }
}

function Mouth({ a }: { a: AvatarConfig }) {
  const c = onHead(a.headColor);
  const line = { fill: "none", stroke: c, strokeWidth: 2.2, strokeLinecap: "round" as const };
  switch (a.mouth) {
    case "flat":
      return <path d="M28 40.5h8" {...line} />;
    case "smirk":
      return <path d="M28 41c3 .8 6 .2 8.5-2.5" {...line} />;
    case "grin":
      return <path d="M26.5 38.5h11c0 3.8-2.2 5.8-5.5 5.8s-5.5-2-5.5-5.8z" fill={c} />;
    case "moustache":
      return <path d="M32 39.5c-1.5-2-5-2-6.5.3-.8 1.2-2 1.4-3 .9 1 3.3 7.5 3.5 9.5.5 2 3 8.5 2.8 9.5-.5-1 .5-2.2.3-3-.9-1.5-2.3-5-2.3-6.5-.3z" fill={c} />;
    case "surprised":
      return <circle cx="32" cy="41" r="2.5" fill={c} />;
    default:
      return <path d="M27 39.5c2 3.5 8 3.5 10 0" {...line} />;
  }
}

function Hat({ a }: { a: AvatarConfig }) {
  const c = AVATAR_COLORS[a.hatColor];
  const trim = a.hatColor === "ink" || a.hatColor === "crimson" || a.hatColor === "emerald" ? LIGHT : DARK;
  // A hat in the head's own colour, or the card's, needs an outline to be seen.
  const edge = a.hatColor === a.headColor || a.hatColor === a.bgColor ? (a.hatColor === "ink" ? "#8d7a74" : DARK) : c;
  switch (a.hat) {
    case "crown":
      return (
        <>
          <path d="M19.5 21.5L18 8l7.5 5.5L32 5l6.5 8.5L46 8l-1.5 13.5z" fill={c} stroke={edge} strokeWidth="1.5" strokeLinejoin="round" />
          <path d="M21 18.5h22" stroke={trim} strokeOpacity="0.6" strokeWidth="1.8" />
        </>
      );
    case "tophat":
      return (
        <>
          <path d="M22 20V5.5c0-1 .8-1.5 1.7-1.5h16.6c.9 0 1.7.5 1.7 1.5V20z" fill={c} stroke={edge} strokeWidth="1.2" />
          <rect x="22" y="14" width="20" height="3.6" fill={trim} fillOpacity="0.75" />
          <rect x="15" y="18.5" width="34" height="3.6" rx="1.8" fill={c} stroke={edge} strokeWidth="1.2" />
        </>
      );
    case "visor":
      return (
        <>
          <path d="M16 21.5C17.5 13 24 10.5 32 10.5S46.5 13 48 21.5z" fill={c} stroke={edge} strokeWidth="1.2" />
          <path d="M12 23c8-5 32-5 40 0-9 2.8-31 2.8-40 0z" fill={c} stroke={trim} strokeOpacity="0.35" strokeWidth="1" />
        </>
      );
    case "antenna":
      return (
        <>
          <path d="M32 18V9" stroke={c} strokeWidth="2.6" strokeLinecap="round" />
          <circle cx="32" cy="7" r="3.6" fill={c} stroke={edge} strokeWidth="1.2" />
        </>
      );
    case "beanie":
      return (
        <>
          <path d="M17 21C17 11 24 8.5 32 8.5S47 11 47 21z" fill={c} stroke={edge} strokeWidth="1.2" />
          <rect x="15.5" y="18.5" width="33" height="5" rx="2.5" fill={trim} fillOpacity="0.8" />
          <circle cx="32" cy="7.5" r="3" fill={trim} />
        </>
      );
    case "bow":
      return (
        <>
          <path d="M41 16.5l-9-5v10zM41 16.5l9-5v10z" fill={c} stroke={edge} strokeWidth="1.5" strokeLinejoin="round" />
          <circle cx="41" cy="16.5" r="2.6" fill={trim} />
        </>
      );
    default:
      return null;
  }
}

/** A player's robot. Decorative: their name is always written next to it. */
export function Avatar({ config, seed, size = 32, className, bare }: { config?: AvatarConfig | null; seed: string; size?: number; className?: string; /** Just the robot, without its card. */ bare?: boolean }) {
  const a = config ?? avatarFromSeed(seed);
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} className={[s.avatar, className].filter(Boolean).join(" ")} aria-hidden="true" focusable="false">
      {bare ? null : (
        <>
          <rect width="64" height="64" fill={AVATAR_COLORS[a.bgColor]} />
          <Pattern a={a} />
        </>
      )}
      <Outfit a={a} />
      <Head a={a} />
      <Eyes a={a} />
      <Mouth a={a} />
      <Hat a={a} />
    </svg>
  );
}
