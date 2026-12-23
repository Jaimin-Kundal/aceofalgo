import { CanvasTexture, RepeatWrapping, SRGBColorSpace, type Texture } from "three";
import { SUIT_PATHS } from "@/components/cards/suits";
import type { Suit } from "@/lib/poker/cards";

/** Every surface in the 3D scene is drawn here: no downloaded textures, no copied decks. */

const SUIT_COLOR: Record<Suit, string> = { s: "#1a1013", c: "#1a1013", h: "#b3152d", d: "#b3152d" };

function canvas(w: number, h: number) {
  const el = document.createElement("canvas");
  el.width = w;
  el.height = h;
  return [el, el.getContext("2d")!] as const;
}
function texture(el: HTMLCanvasElement): Texture {
  const t = new CanvasTexture(el);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
const displayFont = () => getComputedStyle(document.documentElement).getPropertyValue("--ff-display").trim() || "serif";

const W = 320;
const H = 448;

export function cardFace(card: string): Texture {
  const [el, g] = canvas(W, H);
  const suit = card[1] as Suit;
  const rank = card[0] === "T" ? "10" : card[0];
  g.fillStyle = "#fbf4e4";
  g.fillRect(0, 0, W, H);
  g.strokeStyle = "#cfa452";
  g.lineWidth = 3;
  g.strokeRect(11, 11, W - 22, H - 22);
  g.fillStyle = SUIT_COLOR[suit];
  const pip = (x: number, y: number, size: number) => {
    g.save();
    g.translate(x - size / 2, y - size / 2);
    g.scale(size / 20, size / 20);
    g.fill(new Path2D(SUIT_PATHS[suit]));
    g.restore();
  };
  g.font = `${rank === "10" ? 132 : 158}px ${displayFont()}`;
  g.textAlign = "center";
  g.textBaseline = "alphabetic";
  // The face has hairline strokes that vanish at table size (a 4 reads as a 1): thicken them.
  g.strokeStyle = SUIT_COLOR[suit];
  g.lineWidth = 9;
  g.lineJoin = "round";
  g.strokeText(rank, rank === "10" ? 92 : 80, 148);
  g.fillText(rank, rank === "10" ? 92 : 80, 148);
  pip(80, 206, 74);
  pip(212, 322, 178);
  return texture(el);
}

export function cardBack(): Texture {
  const [el, g] = canvas(W, H);
  g.fillStyle = "#8f1226";
  g.fillRect(0, 0, W, H);
  g.strokeStyle = "#e5b54b";
  g.lineWidth = 5;
  g.strokeRect(18, 18, W - 36, H - 36);
  g.save();
  g.beginPath();
  g.rect(28, 28, W - 56, H - 56);
  g.clip();
  g.lineWidth = 2;
  scallops(g, W, H, 44, "rgb(229 181 75 / 0.75)");
  g.restore();
  g.fillStyle = "#8f1226";
  g.beginPath();
  g.arc(W / 2, H / 2, 64, 0, Math.PI * 2);
  g.fill();
  g.lineWidth = 5;
  g.stroke();
  g.fillStyle = "#e5b54b";
  g.save();
  g.translate(W / 2 - 40, H / 2 - 41);
  g.scale(4, 4);
  g.fill(new Path2D(SUIT_PATHS.s));
  g.restore();
  return texture(el);
}

/** Overlapping fans: the league's deco pattern, on card backs and the carpet. */
function scallops(g: CanvasRenderingContext2D, w: number, h: number, r: number, color: string) {
  g.strokeStyle = color;
  for (let row = 0; row * (r / 2) < h + r * 2; row++) {
    for (let x = row % 2 ? 0 : -r; x < w + r * 2; x += r * 2) {
      for (const k of [1, 0.68, 0.36]) {
        g.beginPath();
        g.arc(x, row * (r / 2), r * k, Math.PI, Math.PI * 2);
        g.stroke();
      }
    }
  }
}

export function carpet(): Texture {
  const [el, g] = canvas(512, 512);
  g.fillStyle = "#2c0810";
  g.fillRect(0, 0, 512, 512);
  g.lineWidth = 3;
  scallops(g, 512, 512, 64, "rgb(200 130 60 / 0.2)");
  const t = texture(el);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.repeat.set(9, 9);
  return t;
}

/** White centre fading to black: the carpet dissolves into the dark room. */
export function fade(): Texture {
  const [el, g] = canvas(256, 256);
  const grad = g.createRadialGradient(128, 128, 20, 128, 128, 126);
  grad.addColorStop(0, "#fff");
  grad.addColorStop(0.45, "#8a8a8a");
  grad.addColorStop(1, "#000");
  g.fillStyle = grad;
  g.fillRect(0, 0, 256, 256);
  return new CanvasTexture(el);
}

/** The felt: woven noise, a brass betting line and the league's name. */
export function felt(name: string, colors: { base: string; line: string }): Texture {
  const w = 1536;
  const h = 928;
  const [el, g] = canvas(w, h);
  g.fillStyle = colors.base;
  g.fillRect(0, 0, w, h);
  const img = g.getImageData(0, 0, w, h);
  for (let i = 0; i < img.data.length; i += 4) {
    const n = (Math.random() - 0.5) * 16;
    img.data[i] += n;
    img.data[i + 1] += n;
    img.data[i + 2] += n;
  }
  g.putImageData(img, 0, 0);
  g.strokeStyle = colors.line;
  for (const [k, lw] of [
    [0.6, 5],
    [0.575, 2],
  ]) {
    g.lineWidth = lw;
    g.beginPath();
    g.ellipse(w / 2, h / 2, (w / 2) * k, (h / 2) * k, 0, 0, Math.PI * 2);
    g.stroke();
  }
  g.fillStyle = colors.line;
  g.font = `46px ${displayFont()}`;
  g.textAlign = "center";
  g.fillText(name, w / 2, h * 0.695);
  return texture(el);
}

export function chipFace(color: string, insert: string): Texture {
  const [el, g] = canvas(128, 128);
  g.fillStyle = color;
  g.fillRect(0, 0, 128, 128);
  g.translate(64, 64);
  g.fillStyle = insert;
  for (let i = 0; i < 6; i++) {
    g.rotate(Math.PI / 3);
    g.fillRect(-9, -64, 18, 20);
  }
  g.strokeStyle = insert;
  g.lineWidth = 3;
  g.beginPath();
  g.arc(0, 0, 36, 0, Math.PI * 2);
  g.stroke();
  return texture(el);
}

export function chipEdge(color: string, insert: string): Texture {
  const [el, g] = canvas(192, 8);
  g.fillStyle = color;
  g.fillRect(0, 0, 192, 8);
  g.fillStyle = insert;
  for (let i = 0; i < 6; i++) g.fillRect(i * 32 + 11, 0, 9, 8);
  return texture(el);
}
