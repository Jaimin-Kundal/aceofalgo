import {
  ACESFilmicToneMapping, BufferGeometry, CatmullRomCurve3, CircleGeometry, CylinderGeometry, DirectionalLight, ExtrudeGeometry,
  Group, HemisphereLight, Mesh, MeshStandardMaterial, PCFShadowMap, PerspectiveCamera, PMREMGenerator, Quaternion, Scene,
  Shape, ShapeGeometry, SpotLight, TubeGeometry, Vector3, WebGLRenderer, Euler, type Material, type Object3D,
} from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { chipPiles } from "@/components/table/Chips";
import type { TableFrame } from "@/lib/poker/replay";
import * as tex from "./textures";

/**
 * The landing page's table in 3D. The scene owns every mesh and moves them
 * towards the state of the hand it is shown; the page only says which hand,
 * which moment and where the reader has scrolled to.
 */

export type View = "hero" | "pov" | "walk" | "luck";
export const VIEWS: View[] = ["hero", "pov", "walk", "luck"];

export type Feed = {
  key: string;
  frame: TableFrame;
  holeCards: [string, string][];
  /** Cards still in the deck (before the deal). */
  undealt?: boolean;
  /** Seat whose eyes the "pov" view uses. */
  povSeat?: number;
};

const A = 3.3; // table half-width
const B = 2.0; // table half-depth
const CARD_W = 0.62;
const CARD_H = 0.868;

const seatAngle = (seat: number) => ((90 + seat * 60) * Math.PI) / 180;
const onTable = (seat: number, k: number, y = 0, turn = 0) => {
  const a = seatAngle(seat) + turn;
  return new Vector3(Math.cos(a) * A * k, y, Math.sin(a) * B * k);
};

const easeOut = (t: number) => 1 - (1 - t) ** 4;
const easeInOut = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
const clamp01 = (t: number) => Math.min(1, Math.max(0, t));

type Tween = { p0: Vector3; p1: Vector3; q0: Quaternion; q1: Quaternion; t0: number; dur: number; arc: number; spin: number; done?: () => void };
type Movable = Object3D & { userData: { tween?: Tween; target?: string } };

const FLAT_UP = new Quaternion().setFromEuler(new Euler(-Math.PI / 2, 0, 0));
const FLAT_DOWN = new Quaternion().setFromEuler(new Euler(Math.PI / 2, 0, 0));

function ellipse(a: number, b: number, segments = 96) {
  const s = new Shape();
  for (let i = 0; i <= segments; i++) {
    const t = (i / segments) * Math.PI * 2;
    if (i === 0) s.moveTo(Math.cos(t) * a, Math.sin(t) * b);
    else s.lineTo(Math.cos(t) * a, Math.sin(t) * b);
  }
  return s;
}
function ellipseTube(a: number, b: number, r: number, y: number, squash = 1) {
  const pts = Array.from({ length: 64 }, (_, i) => new Vector3(Math.cos((i / 64) * Math.PI * 2) * a, 0, Math.sin((i / 64) * Math.PI * 2) * b));
  const g = new TubeGeometry(new CatmullRomCurve3(pts, true), 160, r, 14, true);
  g.scale(1, squash, 1);
  g.translate(0, y, 0);
  return g;
}
/** ShapeGeometry uses x and y as texture coordinates; stretch them over the whole shape. */
function fitUv(g: BufferGeometry, w: number, h: number) {
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / w + 0.5, uv.getY(i) / h + 0.5);
  return g;
}
function cardGeometry() {
  const w = CARD_W / 2;
  const h = CARD_H / 2;
  const r = 0.06;
  const s = new Shape();
  s.moveTo(-w + r, -h);
  s.lineTo(w - r, -h).quadraticCurveTo(w, -h, w, -h + r);
  s.lineTo(w, h - r).quadraticCurveTo(w, h, w - r, h);
  s.lineTo(-w + r, h).quadraticCurveTo(-w, h, -w, h - r);
  s.lineTo(-w, -h + r).quadraticCurveTo(-w, -h, -w + r, -h);
  return fitUv(new ShapeGeometry(s, 5), CARD_W, CARD_H);
}

type Pose = { pos: Vector3; look: Vector3; fov: number; ox: number; oy: number };

export class TableScene {
  private renderer: WebGLRenderer;
  private scene = new Scene();
  private camera = new PerspectiveCamera(34, 1, 0.1, 80);
  private hole: Movable[][] = [];
  private board: Movable[] = [];
  private bets: Movable[] = [];
  private betAmounts = new Array<number>(6).fill(0);
  private pot = new Group() as Movable;
  private potAmount = 0;
  private button: Movable;
  private tokens: Mesh[] = [];
  private faces = new Map<string, Material>();
  private chipMats = new Map<number, Material[]>();
  private cardGeo = cardGeometry();
  private chipGeo = new CylinderGeometry(0.135, 0.135, 0.042, 28);
  private movables: Movable[] = [];
  private disposables: { dispose(): void }[] = [];
  private feed: Feed | null = null;
  private view: View = "hero";
  private pending: { at: number; feed: Feed; view: View } | null = null;
  private now = 0;
  private turn = 0;
  private turnTarget = 0;
  private t = 0;
  private w = 1;
  private h = 1;
  private pointer = { x: 0, y: 0, sx: 0, sy: 0 };
  private slow = 0;
  private dpr = 1;
  private started = false;
  private heroShift: number | null = null;
  /** Phones show the table small, so its cards are drawn larger. */
  private cardScale = 1;

  constructor(canvas: HTMLCanvasElement, name: string) {
    this.renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
    const r = this.renderer;
    r.toneMapping = ACESFilmicToneMapping;
    r.toneMappingExposure = 1;
    r.shadowMap.enabled = true;
    r.shadowMap.type = PCFShadowMap;

    const pmrem = new PMREMGenerator(r);
    const env = pmrem.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = env.texture;
    this.scene.environmentIntensity = 0.32;
    pmrem.dispose();
    this.disposables.push(env);

    this.buildRoom(name);
    this.buildCards();
    for (let i = 0; i < 6; i++) this.bets.push(this.movable(new Group()));
    this.movable(this.pot);
    this.button = this.movable(this.buildButton());
    this.buildTokens();
  }

  /* ---------- Building ---------- */

  private own<T extends { dispose(): void }>(x: T): T {
    this.disposables.push(x);
    return x;
  }
  private movable<T extends Object3D>(o: T): Movable {
    if (!o.parent) this.scene.add(o);
    this.movables.push(o as unknown as Movable);
    return o as unknown as Movable;
  }
  private mesh(g: BufferGeometry, m: Material | Material[], cast = true, receive = true) {
    const mesh = new Mesh(this.own(g), m);
    mesh.castShadow = cast;
    mesh.receiveShadow = receive;
    this.scene.add(mesh);
    return mesh;
  }

  private buildRoom(name: string) {
    const brass = this.own(new MeshStandardMaterial({ color: "#ffb81f", metalness: 1, roughness: 0.24, envMapIntensity: 3.2 }));
    const leather = this.own(new MeshStandardMaterial({ color: "#d11f47", roughness: 0.42, metalness: 0.05, envMapIntensity: 1.6 }));
    const lacquer = this.own(new MeshStandardMaterial({ color: "#4a2a80", roughness: 0.22, metalness: 0.2, envMapIntensity: 1.8 }));

    const feltTex = this.own(tex.felt(name, { base: "#0c8a5c", line: "#ffc93d" }));
    const top = this.mesh(fitUv(new ShapeGeometry(ellipse(A, B)), A * 2, B * 2), this.own(new MeshStandardMaterial({ map: feltTex, roughness: 0.96, envMapIntensity: 0.5 })), false);
    top.rotation.x = -Math.PI / 2;

    this.mesh(ellipseTube(A + 0.2, B + 0.2, 0.24, 0.02, 0.72), leather);
    this.mesh(ellipseTube(A - 0.02, B - 0.02, 0.035, 0.05), brass);
    this.mesh(ellipseTube(A + 0.43, B + 0.43, 0.05, -0.06), brass);

    const skirt = this.mesh(new ExtrudeGeometry(ellipse(A + 0.36, B + 0.36), { depth: 0.55, bevelEnabled: false }), lacquer);
    skirt.rotation.x = Math.PI / 2;
    skirt.position.y = -0.06;
    this.mesh(ellipseTube(A + 0.37, B + 0.37, 0.03, -0.58), brass);
    const foot = this.mesh(new CylinderGeometry(0.95, 1.35, 1.7, 40), lacquer);
    foot.position.y = -1.4;
    foot.scale.x = 1.7;

    const floor = this.mesh(
      new CircleGeometry(15, 64),
      this.own(new MeshStandardMaterial({ map: this.own(tex.carpet()), alphaMap: this.own(tex.fade()), transparent: true, roughness: 1, envMapIntensity: 0.4 })),
      false,
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -2.25;

    // One warm lamp above the table, a cooler rim from behind.
    const lamp = new SpotLight("#fff1dc", 2.3, 0, 0.62, 0.75, 0);
    lamp.position.set(0.8, 9, 1.6);
    lamp.castShadow = true;
    lamp.shadow.mapSize.set(1024, 1024);
    lamp.shadow.radius = 5;
    lamp.shadow.bias = -0.0006;
    lamp.shadow.camera.near = 4;
    lamp.shadow.camera.far = 14;
    this.scene.add(lamp, lamp.target);
    const rim = new DirectionalLight("#e6d6ff", 0.8);
    rim.position.set(-6, 3, -7);
    this.scene.add(rim, new HemisphereLight("#ffffff", "#8f6be0", 0.62));
  }

  private faceMaterial(card: string) {
    let m = this.faces.get(card);
    if (!m) {
      const map = this.own(tex.cardFace(card));
      m = this.own(new MeshStandardMaterial({ map, emissiveMap: map, emissive: "#ffffff", emissiveIntensity: 0.22, roughness: 0.55, envMapIntensity: 0.6 }));
      this.faces.set(card, m);
    }
    return m;
  }
  private buildCards() {
    this.own(this.cardGeo);
    this.own(this.chipGeo);
    const back = this.own(new MeshStandardMaterial({ map: this.own(tex.cardBack()), roughness: 0.5, envMapIntensity: 0.6 }));
    const make = () => {
      const g = new Group();
      const front = new Mesh(this.cardGeo, back);
      front.position.z = 0.004;
      const rear = new Mesh(this.cardGeo, back);
      rear.rotation.y = Math.PI;
      rear.position.z = -0.004;
      front.castShadow = rear.castShadow = true;
      front.receiveShadow = rear.receiveShadow = true;
      g.add(front, rear);
      g.visible = false;
      return this.movable(g);
    };
    for (let s = 0; s < 6; s++) this.hole.push([make(), make()]);
    for (let i = 0; i < 5; i++) this.board.push(make());
  }
  private setFace(card: Movable, id: string) {
    (card.children[0] as Mesh).material = this.faceMaterial(id);
  }

  private chipMaterial(denom: number) {
    let mats = this.chipMats.get(denom);
    if (!mats) {
      const [color, insert] = ({ 1: ["#fff0c9", "#d11f47"], 5: ["#d11f47", "#fff8ea"], 25: ["#3f9df0", "#fff8ea"], 100: ["#1f1230", "#ffc93d"] } as Record<number, string[]>)[denom];
      const face = this.own(new MeshStandardMaterial({ map: this.own(tex.chipFace(color, insert)), roughness: 0.45 }));
      const edge = this.own(new MeshStandardMaterial({ map: this.own(tex.chipEdge(color, insert)), roughness: 0.45 }));
      mats = [edge, face, face];
      this.chipMats.set(denom, mats);
    }
    return mats;
  }
  private fillStack(g: Object3D, amount: number) {
    g.clear();
    const piles = chipPiles(amount, 7);
    piles.forEach((p, k) => {
      for (let i = 0; i < p.count; i++) {
        const c = new Mesh(this.chipGeo, this.chipMaterial(p.denom));
        c.position.set((k - (piles.length - 1) / 2) * 0.29 + ((i * 7) % 5) * 0.004, 0.024 + i * 0.043, ((i * 3) % 4) * 0.005);
        c.rotation.y = i * 0.7 + k;
        c.castShadow = c.receiveShadow = true;
        g.add(c);
      }
    });
    g.visible = amount > 0;
  }

  private buildButton() {
    const m = new Mesh(this.own(new CylinderGeometry(0.17, 0.17, 0.05, 32)), this.own(new MeshStandardMaterial({ color: "#fff8ea", roughness: 0.35 })));
    m.castShadow = true;
    const ring = new Mesh(this.own(new CylinderGeometry(0.12, 0.12, 0.054, 32)), this.own(new MeshStandardMaterial({ color: "#ffb81f", metalness: 1, roughness: 0.25, envMapIntensity: 3 })));
    m.add(ring);
    return m;
  }

  /** Big chips that stand for the six bots when the seats rotate. */
  private buildTokens() {
    const geo = this.own(new CylinderGeometry(0.34, 0.34, 0.1, 40));
    const denoms = [5, 1, 25, 100, 5, 1];
    for (let i = 0; i < 6; i++) {
      const m = new Mesh(geo, this.chipMaterial(denoms[i]));
      m.castShadow = true;
      m.visible = false;
      m.scale.setScalar(0.001);
      this.scene.add(m);
      this.tokens.push(m);
    }
  }

  /* ---------- Moving ---------- */

  private move(o: Movable, pos: Vector3, quat: Quaternion, opt: { dur?: number; delay?: number; arc?: number; spin?: number; done?: () => void } = {}) {
    const id = `${pos.x.toFixed(3)},${pos.y.toFixed(3)},${pos.z.toFixed(3)}|${quat.x.toFixed(3)},${quat.y.toFixed(3)},${quat.z.toFixed(3)},${quat.w.toFixed(3)}`;
    if (o.userData.target === id) return;
    o.userData.target = id;
    o.userData.tween = {
      p0: o.position.clone(), p1: pos.clone(), q0: o.quaternion.clone(), q1: quat.clone(),
      t0: this.now + (opt.delay ?? 0), dur: opt.dur ?? 0.6, arc: opt.arc ?? 0, spin: opt.spin ?? 0, done: opt.done,
    };
  }
  private place(o: Movable, pos: Vector3, quat: Quaternion) {
    o.position.copy(pos);
    o.quaternion.copy(quat);
    o.userData.tween = undefined;
    o.userData.target = undefined;
  }

  /** Cards leaning towards the reader, or held up towards their owner in the bot's view. */
  private holeTarget(seat: number, c: number, view: View): [Vector3, Quaternion] {
    const side = c === 0 ? -1 : 1;
    if (view === "pov") {
      const a = seatAngle(seat);
      const out = new Vector3(Math.cos(a) * A, 0, Math.sin(a) * B).normalize();
      const right = new Vector3(out.z, 0, -out.x);
      const pos = onTable(seat, 0.86, 0.5).addScaledVector(right, side * 0.25).addScaledVector(out, side * 0.012);
      const q = new Quaternion().setFromEuler(new Euler(-0.2, Math.atan2(out.x, out.z), -side * 0.1, "YXZ"));
      return [pos, q];
    }
    const lean = view === "hero" ? 0.62 : 0.12;
    const pos = onTable(seat, 0.76, 0.06 + Math.sin(lean) * CARD_H * 0.5 + c * 0.012);
    pos.x += side * 0.22 * this.cardScale;
    return [pos, new Quaternion().setFromEuler(new Euler(-Math.PI / 2 + lean, 0, -side * 0.07, "YXZ"))];
  }

  /** Show a moment of a hand. A new hand sweeps the old cards away first. */
  show(feed: Feed, view: View) {
    if (this.pending) {
      this.pending.feed = feed;
      this.pending.view = view;
      return;
    }
    const prev = this.feed;
    if (prev && prev.key !== feed.key) {
      const deck = onTable(prev.frame.button, 0.5, 0.1);
      [...this.hole.flat(), ...this.board].forEach((c, i) => c.visible && this.move(c, deck, FLAT_DOWN, { dur: 0.34, delay: i * 0.008, arc: 0.25 }));
      this.pending = { at: this.now + 0.46, feed, view };
      return;
    }
    this.apply(feed, view, !prev);
  }

  private apply(feed: Feed, view: View, fresh: boolean) {
    const prev = fresh ? null : this.feed;
    this.feed = feed;
    this.view = view;
    const f = feed.frame;
    const luck = view === "luck";
    const deck = onTable(f.button, 0.5, 0.12);
    const allCards = [...this.hole.flat(), ...this.board];

    if (fresh) {
      feed.holeCards.forEach((cards, s) => cards.forEach((id, c) => this.setFace(this.hole[s][c], id)));
      allCards.forEach((c) => {
        this.place(c, deck, FLAT_DOWN);
        c.visible = false;
      });
      this.bets.forEach((g) => (g.visible = false));
      this.betAmounts.fill(0);
      this.pot.visible = false;
      this.potAmount = 0;
      this.place(this.button, onTable(f.button, 0.56, 0.03).add(new Vector3(0.42, 0, 0)), new Quaternion());
    }

    /* Hole cards */
    this.hole.forEach((pair, s) =>
      pair.forEach((card, c) => {
        const folded = f.seats[s].folded && !luck && view !== "pov";
        if (feed.undealt) {
          if (card.visible) this.move(card, deck, FLAT_DOWN, { dur: 0.4, arc: 0.4, done: () => (card.visible = false) });
          return;
        }
        if (folded) {
          if (card.visible)
            this.move(card, new Vector3(-0.5 + s * 0.16, 0.03 + s * 0.004, -1.02), new Quaternion().setFromEuler(new Euler(Math.PI / 2, 0, s * 0.9)), {
              dur: 0.55, arc: 0.35, done: () => (card.visible = false),
            });
          return;
        }
        const dealing = !card.visible;
        if (dealing) {
          this.place(card, deck, FLAT_DOWN);
          card.visible = true;
        }
        const [pos, q] = this.holeTarget(s, c, view);
        const order = ((s - f.button + 5) % 6) + c * 6;
        this.move(card, pos, q, dealing ? { dur: 0.72, delay: 0.1 + order * 0.075, arc: 0.95, spin: 1 } : { dur: 0.7, arc: 0.2 });
      }),
    );

    /* Board */
    const known = luck ? 0 : f.board.length;
    this.board.forEach((card, i) => {
      if (i < known) {
        const dealing = !card.visible;
        if (dealing) {
          this.setFace(card, f.board[i]);
          this.place(card, deck, FLAT_DOWN);
          card.visible = true;
        }
        this.move(card, new Vector3((i - 2) * 0.7, 0.03, 0.02), FLAT_UP, { dur: 0.75, delay: dealing ? 0.25 + (i < 3 ? i * 0.14 : 0) : 0, arc: dealing ? 0.9 : 0 });
      } else if (card.visible) {
        this.move(card, deck, FLAT_DOWN, { dur: 0.4, arc: 0.3, done: () => (card.visible = false) });
      }
    });

    /* Chips */
    const potHome = new Vector3(0, 0.01, -0.78);
    const swept = prev !== null && f.potMiddle > prev.frame.potMiddle;
    this.bets.forEach((g, s) => {
      const amount = luck || feed.undealt ? (feed.undealt ? f.seats[s].bet : 0) : f.seats[s].bet;
      const was = this.betAmounts[s];
      if (amount === was) return;
      this.betAmounts[s] = amount;
      const home = onTable(s, 0.47, 0.01);
      if (amount > 0) {
        if (!was) this.place(g, onTable(s, 0.9, 0.12), new Quaternion());
        this.fillStack(g, amount);
        this.move(g, home, new Quaternion(), { dur: 0.5, arc: 0.35 });
        if (was) g.position.y += 0.18, (g.userData.target = undefined), this.move(g, home, new Quaternion(), { dur: 0.35 });
      } else if (was && g.visible) {
        this.move(g, swept ? potHome : onTable(s, 0.95, 0.1), new Quaternion(), { dur: 0.5, delay: 0.05 * s, arc: 0.15, done: () => (g.visible = false) });
      }
    });
    const potNow = luck ? 0 : f.done ? f.potTotal : f.potMiddle;
    if (potNow !== this.potAmount) {
      this.potAmount = potNow;
      const amount = potNow;
      const wait = swept ? 420 : 0;
      window.setTimeout(() => {
        if (this.potAmount === amount) this.fillStack(this.pot, amount);
      }, wait);
    }
    const winner = f.done && f.result.length === 1 ? f.result[0].seat : -1;
    if (winner >= 0) this.move(this.pot, onTable(winner, 0.48, 0.01), new Quaternion(), { dur: 0.9, delay: 0.75, arc: 0.4 });
    else this.move(this.pot, potHome, new Quaternion(), { dur: 0.3 });

    const btn = onTable(f.button, 0.56, 0.03).add(new Vector3(0.42, 0, 0));
    this.button.visible = !luck;
    this.move(this.button, btn, new Quaternion(), { dur: 0.7, arc: 0.3 });
  }

  /** Seats the six bots have moved along since the first session. */
  setRotation(seats: number) {
    this.turnTarget = (seats * Math.PI) / 3;
  }

  /* ---------- Camera ---------- */

  private pose(view: View): Pose {
    const aspect = this.w / this.h;
    const wide = aspect > 1.05;
    if (view === "pov") {
      const seat = this.feed?.povSeat ?? 0;
      const eye = onTable(seat, wide ? 1.95 : 2.15, wide ? 1.7 : 1.95);
      return { pos: eye, look: new Vector3(0, wide ? 0.32 : 0.2, 0), fov: wide ? 40 : 52, ox: 0, oy: wide ? 0.22 : 0.2 };
    }
    // Frame the table by width, so it fits every screen.
    const p = {
      hero: { ang: 82, elev: wide ? 33 : 44, frac: wide ? 0.585 : 0.92, ox: wide ? 0.205 : 0, oy: wide ? -0.01 : 0.21, fov: 30, look: 0 },
      walk: { ang: 90, elev: 62, frac: wide ? 0.6 : 0.92, ox: wide ? 0.18 : 0, oy: wide ? 0.02 : 0.03, fov: 30, look: 0 },
      luck: { ang: 90, elev: 74, frac: wide ? 0.6 : 0.92, ox: wide ? 0.2 : 0, oy: wide ? 0.02 : 0.2, fov: 30, look: 0 },
    }[view];
    const need = 8.6;
    const dist = need / (p.frac * aspect * 2 * Math.tan((p.fov * Math.PI) / 360));
    const a = (p.ang * Math.PI) / 180;
    const e = (p.elev * Math.PI) / 180;
    return {
      pos: new Vector3(Math.cos(a) * Math.cos(e) * dist, Math.sin(e) * dist, Math.sin(a) * Math.cos(e) * dist),
      look: new Vector3(0, 0, p.look), fov: p.fov, ox: p.ox, oy: view === "hero" && this.heroShift !== null ? this.heroShift : p.oy,
    };
  }

  /** t runs 0..3 along VIEWS as the page scrolls. */
  setScroll(t: number) {
    this.t = t;
  }
  /** Vertical place of the hero table, as a share of the screen from its centre. */
  setHeroShift(y: number | null) {
    this.heroShift = y;
  }
  setPointer(x: number, y: number) {
    this.pointer.x = x;
    this.pointer.y = y;
  }

  private aim() {
    const i = Math.min(VIEWS.length - 2, Math.floor(this.t));
    const k = easeInOut(clamp01(this.t - i));
    const a = this.pose(VIEWS[i]);
    const b = this.pose(VIEWS[i + 1]);
    // Blend around the table, not through it.
    const cyl = (v: Vector3) => [Math.atan2(v.z, v.x), Math.hypot(v.x, v.z), v.y];
    const [aa, ar, ay] = cyl(a.pos);
    const [ba, br, by] = cyl(b.pos);
    let da = ba - aa;
    if (da > Math.PI) da -= Math.PI * 2;
    if (da < -Math.PI) da += Math.PI * 2;
    const mix = (x: number, y: number) => x + (y - x) * k;
    const sway = Math.sin(this.now * 0.22) * 0.05 + this.pointer.sx * 0.07;
    const ang = aa + da * k + sway;
    const rad = mix(ar, br);
    this.camera.position.set(Math.cos(ang) * rad, mix(ay, by) + this.pointer.sy * 0.25, Math.sin(ang) * rad);
    this.camera.fov = mix(a.fov, b.fov);
    this.camera.setViewOffset(this.w, this.h, -mix(a.ox, b.ox) * this.w, -mix(a.oy, b.oy) * this.h, this.w, this.h);
    this.camera.lookAt(a.look.clone().lerp(b.look, k));
    this.camera.updateMatrixWorld();
  }

  /** Where each bot's label sits on screen, in CSS pixels. */
  labels(): { x: number; y: number; on: boolean }[] {
    const near = this.t > 0.25 && this.t < 1.6;
    return Array.from({ length: 6 }, (_, s) => {
      const p = onTable(s, 1.0, 0.14, this.view === "luck" ? this.turn : 0);
      const a = seatAngle(s) + (this.view === "luck" ? this.turn : 0);
      p.x += Math.cos(a) * 0.34;
      p.z += Math.sin(a) * 0.44;
      p.project(this.camera);
      return { x: ((p.x + 1) / 2) * this.w, y: ((1 - p.y) / 2) * this.h, on: !near && p.z < 1 };
    });
  }

  /* ---------- Loop ---------- */

  resize(w: number, h: number) {
    if (!w || !h) return;
    this.w = w;
    this.h = h;
    this.dpr = Math.min(window.devicePixelRatio || 1, w < 700 ? 1.5 : 1.75);
    this.renderer.setPixelRatio(this.dpr);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.cardScale = w / h > 1.05 ? 1 : 1.32;
  }

  render(dt: number) {
    const step = Math.min(dt, 0.05);
    this.now += step;
    const size = this.view === "pov" ? 1 : this.cardScale;
    for (const c of this.hole.flat()) c.scale.setScalar(c.scale.x + (size - c.scale.x) * (1 - Math.exp(-step * 8)));
    if (this.pending && this.now >= this.pending.at) {
      const { feed, view } = this.pending;
      this.pending = null;
      this.apply(feed, view, true);
    }
    for (const o of this.movables) {
      const tw = o.userData.tween;
      if (!tw) continue;
      const t = (this.now - tw.t0) / tw.dur;
      if (t < 0) continue;
      const k = easeOut(clamp01(t));
      o.position.lerpVectors(tw.p0, tw.p1, k);
      o.position.y += Math.sin(k * Math.PI) * tw.arc;
      o.quaternion.slerpQuaternions(tw.q0, tw.q1, k);
      if (tw.spin) o.rotateZ((1 - k) * tw.spin * Math.PI * 2);
      if (t >= 1) {
        o.userData.tween = undefined;
        tw.done?.();
      }
    }
    const luck = this.view === "luck";
    this.turn += (this.turnTarget - this.turn) * (1 - Math.exp(-step * 5));
    this.tokens.forEach((m, i) => {
      const k = m.scale.x + ((luck ? 1 : 0.001) - m.scale.x) * (1 - Math.exp(-step * 7));
      m.scale.setScalar(k);
      m.visible = k > 0.02;
      const p = onTable(i, 1.0, 0.24, this.turn);
      const a = seatAngle(i) + this.turn;
      m.position.set(p.x + Math.cos(a) * 0.2, 0.25, p.z + Math.sin(a) * 0.2);
      m.rotation.y = -this.turn;
    });
    this.pointer.sx += (this.pointer.x - this.pointer.sx) * (1 - Math.exp(-step * 3));
    this.pointer.sy += (this.pointer.y - this.pointer.sy) * (1 - Math.exp(-step * 3));
    this.aim();
    this.renderer.render(this.scene, this.camera);

    // A slow device gets fewer pixels and no shadows rather than a stutter.
    if (this.started && dt > 0.034 && dt < 0.4) this.slow++;
    else this.slow = Math.max(0, this.slow - 1);
    this.started = true;
    if (this.slow > 40 && this.dpr > 1) {
      this.dpr = 1;
      this.renderer.setPixelRatio(1);
      this.renderer.setSize(this.w, this.h, false);
      this.slow = 0;
    } else if (this.slow > 60 && this.renderer.shadowMap.enabled) {
      this.renderer.shadowMap.enabled = false;
      this.scene.traverse((o) => {
        const m = (o as Mesh).material;
        if (m) (Array.isArray(m) ? m : [m]).forEach((x) => (x.needsUpdate = true));
      });
    }
  }

  dispose() {
    this.disposables.forEach((d) => d.dispose());
    this.renderer.dispose();
  }
}
