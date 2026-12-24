/**
 * The site's own icon set: 24-unit grid, 1.75 stroke, round caps.
 * UI icons and the bot icons share one drawing style.
 */

type Shape = string | { circle: [number, number, number]; fill?: boolean } | { rect: [number, number, number, number, number] };

const UI: Record<string, Shape[]> = {
  menu: ["M4 7h16M4 12h16M4 17h16"],
  close: ["M6 6l12 12M18 6L6 18"],
  play: ["M8 5.5v13l10.5-6.5z"],
  pause: ["M8.5 5.5v13M15.5 5.5v13"],
  step: ["M7 5.5v13", "M11 5.5l8 6.5-8 6.5z"],
  "next-hand": ["M5 6l7 6-7 6z", "M12 6l7 6-7 6z"],
  first: ["M6 5v14", "M18 6l-8 6 8 6z"],
  last: ["M18 5v14", "M6 6l8 6-8 6z"],
  prev: ["M15 6l-6 6 6 6"],
  next: ["M9 6l6 6-6 6"],
  "chevron-down": ["M6 9l6 6 6-6"],
  copy: [{ rect: [8, 8, 12, 12, 2] }, "M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"],
  check: ["M5 12.5l4.5 4.5L19 7.5"],
  search: [{ circle: [11, 11, 6.5] }, "M16 16l4.5 4.5"],
  external: ["M14 4h6v6M20 4l-9 9", "M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"],
  "arrow-right": ["M4 12h15M13 6l6 6-6 6"],
  shuffle: ["M4 7h3c4 0 6 10 10 10h3M4 17h3c1.6 0 2.8-1.6 3.8-3.4M13.2 10.4C14.2 8.6 15.4 7 17 7h3", "M17 4l3 3-3 3M17 14l3 3-3 3"],
  eye: ["M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z", { circle: [12, 12, 3] }],
  trash: ["M4 7h16M9 7V4.5h6V7M6.5 7l1 12.5h9l1-12.5"],
  sun: [{ circle: [12, 12, 4] }, "M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"],
  moon: ["M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"],
  monitor: [{ rect: [3, 4.5, 18, 12, 2] }, "M8 20h8M12 16.5V20"],
  volume: ["M4 9.5h3.5L12 6v12l-4.5-3.5H4z", "M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"],
  reset: ["M4 12a8 8 0 1 0 2.4-5.7", "M4 4.5V9h4.5"],
  info: [{ circle: [12, 12, 8.5] }, "M12 11v5M12 8h.01"],
  link: ["M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1", "M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"],
  clock: [{ circle: [12, 12, 8.5] }, "M12 7.5V12l3 2"],
  badge: ["M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6z", "M9 12l2 2 4-4"],
  house: ["M4 11l8-7 8 7", "M6 9.5V20h12V9.5"],
  book: ["M4 5.5A1.5 1.5 0 0 1 5.5 4H11v16H5.5A1.5 1.5 0 0 1 4 18.5z", "M20 5.5A1.5 1.5 0 0 0 18.5 4H13v16h5.5a1.5 1.5 0 0 0 1.5-1.5z"],
  table: ["M12 4c5 0 9 3.6 9 8s-4 8-9 8-9-3.6-9-8 4-8 9-8z", { circle: [12, 12, 3] }],
  history: ["M4 12a8 8 0 1 0 2.4-5.7", "M4 4.5V9h4.5", "M12 8v4.5l3 1.5"],
  ladder: ["M7 3v18M17 3v18M7 7h10M7 12h10M7 17h10"],
  gear: [{ circle: [12, 12, 3] }, "M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1"],
  sliders: ["M4 7h8M18 7h2M4 17h2M12 17h8", { circle: [15, 7, 2.6] }, { circle: [9, 17, 2.6] }],
  plus: ["M12 5v14M5 12h14"],
  minus: ["M5 12h14"],
};

const BOTS: Record<string, Shape[]> = {
  dice: [{ rect: [4, 4, 16, 16, 3] }, { circle: [8.5, 8.5, 1.3], fill: true }, { circle: [12, 12, 1.3], fill: true }, { circle: [15.5, 15.5, 1.3], fill: true }],
  phone: ["M6.5 4.5h3l1.5 4-2 1.5a10 10 0 0 0 5 5l1.5-2 4 1.5v3a2 2 0 0 1-2 2A15 15 0 0 1 4.5 6.5a2 2 0 0 1 2-2z"],
  rock: ["M3.5 18.5l3-7 4-4.5 5 1.5 3.5 5 1.5 5z", "M10.5 7l1.5 5 4 1.5"],
  flame: ["M12 3c1 3.5 5 5.5 5 10a5 5 0 0 1-10 0c0-2.5 1.5-3.8 2.5-5 .3 1.8 1 2.7 2 3.2C11 8.5 11.3 5.5 12 3z"],
  fin: ["M3 19h18", "M5.5 19C8 12.5 11.5 6.5 17.5 5c-1.5 4-1.5 9.5 1 14"],
  eye: ["M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z", { circle: [12, 12, 2.6], fill: true }],
  stack: ["M5 7c0-1.4 3.1-2.5 7-2.5s7 1.1 7 2.5-3.1 2.5-7 2.5S5 8.4 5 7z", "M5 7v4c0 1.4 3.1 2.5 7 2.5s7-1.1 7-2.5V7", "M5 11v4c0 1.4 3.1 2.5 7 2.5s7-1.1 7-2.5v-4", "M5 15v2.5C5 18.9 8.1 20 12 20s7-1.1 7-2.5V15"],
  anchor: [{ circle: [12, 5.5, 2] }, "M12 7.5V20M8 11h8", "M5 13.5a7 7 0 0 0 14 0"],
  comet: [{ circle: [16, 8, 3.5] }, "M13.5 10.5L4 20M12 7L5 14M17 12.5L10.5 19"],
  owl: ["M6 5l2.5 2h7L18 5v9a6 6 0 0 1-12 0z", { circle: [9.5, 11, 1.6] }, { circle: [14.5, 11, 1.6] }, "M11 14.5l1 1.2 1-1.2"],
  key: [{ circle: [8, 15, 4] }, "M11 12l8-8M16 7l2.5 2.5M14 9l2 2"],
  spiral: ["M12 12a1.5 1.5 0 0 1 3 0a3 3 0 0 1-6 0a4.5 4.5 0 0 1 9 0a6 6 0 0 1-12 0"],
  bolt: ["M13 3L5 13.5h6L10 21l9-11h-6z"],
  leaf: ["M5 19C5 10 10 5 19 5c0 9-5 14-14 14z", "M5 19l9-9"],
  moon: ["M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"],
  fox: ["M4 4l4 5h8l4-5v8l-8 8-8-8z", "M9.5 12.5h.01M14.5 12.5h.01"],
  wave: ["M3 9c3 0 3-3 6-3s3 3 6 3 3-3 6-3", "M3 15c3 0 3-3 6-3s3 3 6 3 3-3 6-3", "M3 21c3 0 3-3 6-3s3 3 6 3 3-3 6-3"],
  hex: ["M12 3l7.8 4.5v9L12 21l-7.8-4.5v-9z", "M12 8l3.5 2v4L12 16l-3.5-2v-4z"],
};

function render(shapes: Shape[]) {
  return shapes.map((s, i) => {
    if (typeof s === "string") return <path key={i} d={s} />;
    if ("circle" in s) {
      const [cx, cy, r] = s.circle;
      return <circle key={i} cx={cx} cy={cy} r={r} fill={s.fill ? "currentColor" : "none"} stroke={s.fill ? "none" : undefined} />;
    }
    const [x, y, w, h, rx] = s.rect;
    return <rect key={i} x={x} y={y} width={w} height={h} rx={rx} />;
  });
}

type Props = { name: string; size?: number; className?: string; title?: string; strokeWidth?: number };

export function Icon({ name, size = 20, className, title, strokeWidth = 1.75 }: Props) {
  const shapes = UI[name] ?? BOTS[name] ?? UI.info;
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden={title ? undefined : true}
      role={title ? "img" : undefined}
      focusable="false"
    >
      {title ? <title>{title}</title> : null}
      {render(shapes)}
    </svg>
  );
}

export const BOT_ICON_NAMES = Object.keys(BOTS);
