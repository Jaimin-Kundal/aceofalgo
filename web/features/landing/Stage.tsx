"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { event } from "@/config/event";
import { bubbleText } from "@/lib/poker/replay";
import { seatInfo } from "@/features/table/seatInfo";
import { Avatar } from "@/components/avatar/Avatar";
import { useReducedMotion } from "@/components/settings/SettingsProvider";
import { LANDING_LINEUP } from "./LiveHand";
import type { Feed, TableScene, View } from "./three/tableScene";
import s from "./stage.module.css";

/** pending: loading; 3d: the WebGL table runs; 2d: reduced motion or no WebGL, sections draw their own table. */
type Mode = "pending" | "3d" | "2d";
type StageValue = { mode: Mode; setFeed: (view: View, feed: Feed) => void; setRotation: (seats: number) => void };

const Ctx = createContext<StageValue>({ mode: "2d", setFeed: () => {}, setRotation: () => {} });
export const useStage = () => useContext(Ctx);

/** Tell the stage what the table shows while the reader is in this section. */
export function useFeed(view: View, feed: Feed) {
  const { setFeed } = useStage();
  useEffect(() => setFeed(view, feed), [view, feed, setFeed]);
}

const ORDER: View[] = ["hero", "pov", "walk", "luck"];
const SEATS = LANDING_LINEUP.map(seatInfo);
/** Pixels kept free between a label and the edge of the screen. */
const LABEL_EDGE = 8;

/**
 * One 3D table behind the first half of the landing page. It stays on screen
 * while the sections scroll over it, and the camera follows the reader.
 */
export function Stage({ children }: { children: React.ReactNode }) {
  const reduced = useReducedMotion();
  const [failed, setFailed] = useState(false);
  const [ready, setReady] = useState(false);
  const mode: Mode = reduced || failed ? "2d" : ready ? "3d" : "pending";

  const zone = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const labelRefs = useRef<(HTMLLIElement | null)[]>([]);
  const feeds = useRef<Partial<Record<View, Feed>>>({});
  const scene = useRef<TableScene | null>(null);
  const viewRef = useRef<View>("hero");
  const [shown, setShown] = useState<{ view: View; feed: Feed | null }>({ view: "hero", feed: null });

  const present = useCallback((view: View) => {
    const feed = feeds.current[view];
    if (!feed) return;
    setShown({ view, feed });
    scene.current?.show(feed, view);
  }, []);
  const setFeed = useCallback(
    (view: View, feed: Feed) => {
      feeds.current[view] = feed;
      if (view === viewRef.current) present(view);
    },
    [present],
  );
  const setRotation = useCallback((n: number) => scene.current?.setRotation(n), []);

  useEffect(() => {
    if (reduced || failed) return;
    const root = zone.current!;
    let raf = 0;
    let cancelled = false;
    let on = true;
    let last = 0;
    const sections = ORDER.map((v) => root.querySelector<HTMLElement>(`[data-view="${v}"]`));
    const slot = root.querySelector<HTMLElement>("[data-slot]");
    const cover = root.querySelector<HTMLElement>("[data-cover]");

    const loop = (time: number) => {
      raf = requestAnimationFrame(loop);
      const sc = scene.current;
      if (!sc || !on || document.hidden) {
        last = 0;
        return;
      }
      const vh = window.innerHeight;
      const c = cover?.getBoundingClientRect();
      if (c && c.top <= 0 && c.bottom >= vh) {
        last = 0;
        return;
      }
      let t = 0;
      for (let i = 1; i < sections.length; i++) {
        const top = sections[i]?.getBoundingClientRect().top ?? vh;
        t += Math.min(1, Math.max(0, 1 - top / vh));
      }
      const view = ORDER[Math.round(t)];
      if (view !== viewRef.current) {
        viewRef.current = view;
        present(view);
      }
      // On phones the table sits in its own gap between the buttons and the small print.
      if (slot && t < 1) {
        const r = slot.getBoundingClientRect();
        const gap = parseFloat(getComputedStyle(slot).paddingTop);
        sc.setHeroShift(gap > 0 ? (r.top + gap / 2) / vh - 0.5 : null);
      }
      sc.setScroll(t);
      sc.render(last ? (time - last) / 1000 : 0.016);
      last = time;
      const wide = root.clientWidth;
      const halves = labelRefs.current.map((el) => (el ? el.offsetWidth / 2 + LABEL_EDGE : 0));
      sc.labels().forEach((l, i) => {
        const el = labelRefs.current[i];
        if (!el) return;
        // Names at the rim stay whole on narrow screens.
        const x = l.x > 0 && l.x < wide ? Math.min(wide - halves[i], Math.max(halves[i], l.x)) : l.x;
        el.style.transform = `translate3d(${x.toFixed(1)}px, ${l.y.toFixed(1)}px, 0) translate(-50%, -50%)`;
        el.dataset.on = String(l.on);
      });
    };

    const io = new IntersectionObserver(([e]) => (on = e.isIntersecting), { rootMargin: "80px" });
    io.observe(root);
    const ro = new ResizeObserver(() => {
      const box = canvas.current?.parentElement;
      if (box) scene.current?.resize(box.clientWidth, box.clientHeight);
    });
    const onMove = (e: PointerEvent) => {
      if (e.pointerType === "mouse") scene.current?.setPointer((e.clientX / window.innerWidth) * 2 - 1, (e.clientY / window.innerHeight) * 2 - 1);
    };
    window.addEventListener("pointermove", onMove, { passive: true });

    const start = async () => {
      try {
        const [{ TableScene: SceneClass }] = await Promise.all([import("./three/tableScene"), document.fonts.ready]);
        if (cancelled || !canvas.current) return;
        const sc = new SceneClass(canvas.current, event.name);
        scene.current = sc;
        const box = canvas.current.parentElement!;
        sc.resize(box.clientWidth, box.clientHeight);
        ro.observe(box);
        present(viewRef.current);
        raf = requestAnimationFrame(loop);
        setReady(true);
      } catch {
        if (!cancelled) setFailed(true);
      }
    };
    // The headline paints first; the 3D code loads once the browser is idle.
    const idle = window.requestIdleCallback ? window.requestIdleCallback(start, { timeout: 1200 }) : window.setTimeout(start, 300);

    return () => {
      cancelled = true;
      if (window.cancelIdleCallback) window.cancelIdleCallback(idle);
      else window.clearTimeout(idle);
      cancelAnimationFrame(raf);
      io.disconnect();
      ro.disconnect();
      window.removeEventListener("pointermove", onMove);
      scene.current?.dispose();
      scene.current = null;
      setReady(false);
    };
  }, [reduced, failed, present]);

  const value = useMemo(() => ({ mode, setFeed, setRotation }), [mode, setFeed, setRotation]);
  const f = shown.feed?.frame;

  return (
    <Ctx.Provider value={value}>
      <div ref={zone} className={`pop ${s.zone}`}>
        {mode === "2d" ? null : (
          <div className={s.track}>
            <div className={s.stage} data-ready={mode === "3d" || undefined}>
              <canvas ref={canvas} className={s.canvas} aria-hidden="true" />
              <div role="group" aria-label="Live table: six house bots playing a hand">
                <ol className={s.labels}>
                  {SEATS.map((seat, i) => {
                    const st = f?.seats[i];
                    const win = f?.done ? f.result.find((r) => r.seat === i) : undefined;
                    const luck = shown.view === "luck";
                    const action = luck || !st || shown.feed?.undealt
                      ? ""
                      : win
                        ? `wins ${win.won}`
                        : st.last && (st.last.street === f!.street || st.last.kind === "fold" || f!.done)
                          ? bubbleText(st.last.kind, st.last.amount, st.last.opened)
                          : "";
                    return (
                      <li
                        key={i}
                        ref={(el) => {
                          labelRefs.current[i] = el;
                        }}
                        className={s.label}
                        data-turn={(!luck && f && !f.done && f.toAct === i) || (luck && i === 0) || undefined}
                        data-win={(!luck && win) || undefined}
                        data-out={(!luck && st?.folded) || undefined}
                      >
                        {seat.seed ? <Avatar config={seat.avatar} seed={seat.seed} size={26} className={s.face} /> : null}
                        <span className={s.name}>{seat.name}</span>
                        {action ? <span className={s.action}>{action}</span> : null}
                      </li>
                    );
                  })}
                </ol>
              </div>
            </div>
          </div>
        )}
        <div className={s.over}>{children}</div>
      </div>
    </Ctx.Provider>
  );
}
