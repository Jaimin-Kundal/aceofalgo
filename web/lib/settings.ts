export type Theme = "system" | "dark" | "light";
export type TableStyle = "house" | "blue" | "oxblood" | "slate";
export type Deck = "classic" | "four";
export type CardSize = "normal" | "large";
export type Speed = "slow" | "normal" | "fast" | "instant";
export type MotionPref = "system" | "full" | "reduced";

export type Settings = {
  v: 1;
  theme: Theme;
  table: TableStyle;
  deck: Deck;
  cardSize: CardSize;
  arenaSpeed: Speed;
  showAllCards: boolean;
  showOdds: boolean;
  saveExhibitions: boolean;
  motion: MotionPref;
  sounds: boolean;
};

export const DEFAULT_SETTINGS: Settings = {
  v: 1,
  theme: "system",
  table: "house",
  deck: "classic",
  cardSize: "normal",
  arenaSpeed: "normal",
  showAllCards: false,
  showOdds: true,
  saveExhibitions: true,
  motion: "system",
  sounds: false,
};

export const TABLE_STYLES: { id: TableStyle; label: string; felt: string; rail: string }[] = [
  { id: "house", label: "House felt", felt: "#0b7d55", rail: "#d11f47" },
  { id: "blue", label: "Night blue", felt: "#1c3a5a", rail: "#0a0f17" },
  { id: "oxblood", label: "Oxblood", felt: "#5a1f24", rail: "#140a0a" },
  { id: "slate", label: "Slate", felt: "#33393d", rail: "#0e1011" },
];

/** Milliseconds between actions at each Arena speed. */
export const SPEED_MS: Record<Speed, number> = { slow: 1500, normal: 850, fast: 380, instant: 0 };

/** Bring anything saved earlier up to the current shape. */
export function normalizeSettings(raw: unknown): Settings {
  const s = (raw && typeof raw === "object" ? raw : {}) as Partial<Settings>;
  const pick = <K extends keyof Settings>(k: K, allowed: readonly Settings[K][]): Settings[K] =>
    allowed.includes(s[k] as Settings[K]) ? (s[k] as Settings[K]) : DEFAULT_SETTINGS[k];
  const bool = (k: "showAllCards" | "showOdds" | "saveExhibitions" | "sounds") =>
    typeof s[k] === "boolean" ? (s[k] as boolean) : DEFAULT_SETTINGS[k];
  return {
    v: 1,
    theme: pick("theme", ["system", "dark", "light"]),
    table: pick("table", ["house", "blue", "oxblood", "slate"]),
    deck: pick("deck", ["classic", "four"]),
    cardSize: pick("cardSize", ["normal", "large"]),
    arenaSpeed: pick("arenaSpeed", ["slow", "normal", "fast", "instant"]),
    showAllCards: bool("showAllCards"),
    showOdds: bool("showOdds"),
    saveExhibitions: bool("saveExhibitions"),
    motion: pick("motion", ["system", "full", "reduced"]),
    sounds: bool("sounds"),
  };
}

/**
 * Runs in <head> before the page paints, so the saved theme, table and
 * motion level apply without a flash. Kept dependency-free.
 */
export const SETTINGS_BOOT_SCRIPT = `(function(){try{var s=JSON.parse(localStorage.getItem("aoa.settings")||"{}")||{};var d=document.documentElement;if(s.theme==="dark"||s.theme==="light")d.dataset.theme=s.theme;if(s.table&&s.table!=="house")d.dataset.table=s.table;if(s.deck==="four")d.dataset.deck="four";if(s.cardSize==="large")d.dataset.cards="large";var r=s.motion==="reduced"||(s.motion!=="full"&&window.matchMedia("(prefers-reduced-motion: reduce)").matches);if(r)d.classList.add("reduce-motion");if(s.motion==="full")d.classList.add("motion-full");}catch(e){}})();`;
