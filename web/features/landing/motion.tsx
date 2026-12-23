"use client";

import { createContext, useContext, useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";
import Lenis from "lenis";
import { useReducedMotion } from "@/components/settings/SettingsProvider";

if (typeof window !== "undefined") gsap.registerPlugin(ScrollTrigger, SplitText);

export { gsap, ScrollTrigger };

const LenisContext = createContext<Lenis | null>(null);
export const useLenis = () => useContext(LenisContext);

/** Smooth scrolling for the landing page; off when motion is reduced. */
export function SmoothScroll({ children }: { children: React.ReactNode }) {
  const reduced = useReducedMotion();
  const [lenis, setLenis] = useState<Lenis | null>(null);

  useEffect(() => {
    if (reduced) return;
    const l = new Lenis({ anchors: { offset: -72 }, autoRaf: false, lerp: 0.12 });
    l.on("scroll", ScrollTrigger.update);
    const tick = (t: number) => l.raf(t * 1000);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);
    setLenis(l);
    return () => {
      gsap.ticker.remove(tick);
      l.destroy();
      setLenis(null);
    };
  }, [reduced]);

  // Section headings turn up letter by letter, like cards along a table edge.
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (reduced || !root.current) return;
    const ctx = gsap.context(() => {
      root.current!.querySelectorAll<HTMLElement>("h2[id]").forEach((el) => {
        SplitText.create(el, {
          type: "words,chars",
          autoSplit: true,
          onSplit: (split) =>
            gsap.from(split.chars, {
              yPercent: 60, rotationX: -95, opacity: 0, transformOrigin: "50% 100%", transformPerspective: 500,
              duration: 0.9, ease: "expo.out", stagger: 0.022,
              scrollTrigger: { trigger: el, start: "top 88%", once: true },
            }),
        });
      });
    }, root.current);
    return () => ctx.revert();
  }, [reduced]);

  // Fonts change line lengths: re-measure pinned scenes once they load.
  useEffect(() => {
    document.fonts?.ready.then(() => ScrollTrigger.refresh());
  }, []);

  return <LenisContext.Provider value={lenis}><div ref={root}>{children}</div></LenisContext.Provider>;
}

/**
 * Run a GSAP setup scoped to an element, reverted on unmount or when motion
 * becomes reduced. The setup is skipped entirely under reduced motion.
 */
export function useGsap(setup: (root: HTMLElement) => void | (() => void), deps: unknown[] = []) {
  const ref = useRef<HTMLElement | null>(null);
  const reduced = useReducedMotion();
  useEffect(() => {
    const root = ref.current;
    if (!root || reduced) return;
    let cleanup: void | (() => void);
    const ctx = gsap.context(() => {
      cleanup = setup(root);
    }, root);
    return () => {
      cleanup?.();
      ctx.revert();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reduced, ...deps]);
  return ref;
}

/** True while the element is on screen (pauses loops off screen). */
export function useOnScreen<T extends Element>(margin = "0px") {
  const ref = useRef<T | null>(null);
  const [on, setOn] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setOn(e.isIntersecting), { rootMargin: margin });
    io.observe(el);
    return () => io.disconnect();
  }, [margin]);
  return [ref, on] as const;
}

/** True while the tab is visible. */
export function usePageVisible() {
  const [visible, setVisible] = useState(true);
  useEffect(() => {
    const on = () => setVisible(!document.hidden);
    document.addEventListener("visibilitychange", on);
    return () => document.removeEventListener("visibilitychange", on);
  }, []);
  return visible;
}
