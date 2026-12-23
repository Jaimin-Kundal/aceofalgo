"use client";

import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, useTransition } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useReducedMotion } from "@/components/settings/SettingsProvider";
import s from "./transition.module.css";

const COVER = { duration: 330, easing: "cubic-bezier(.5, 0, .1, 1)" };
const REVEAL = { duration: 430, easing: "cubic-bezier(.7, 0, .2, 1)" };
/** A slower page than this is shown loading instead of hidden behind the card. */
const MAX_WAIT = 3000;

const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;
const Navigate = createContext<(href: string) => void>(() => {});
/** Go to another page behind the card. Ordinary links do this by themselves. */
export const useNavigate = () => useContext(Navigate);

/** Bot profiles belong to the leaderboard, as in the menu. */
function sectionOf(path: string) {
  const first = path.split("/")[1] ?? "";
  return first === "bots" ? "leaderboard" : first;
}

/** Where the card waits: just off the left (-1) or right (1) edge. */
function away(side: -1 | 1) {
  // On upright screens the tilt would leave a corner showing at 104%.
  const extra = window.innerHeight > window.innerWidth ? ` + ${side * 4}vh` : "";
  return `translateX(calc(${side * 104}%${extra})) rotate(${side * 7}deg)`;
}

/** Two frames: the new page has been drawn. Frames stop in a hidden tab, so there is a time limit too. */
const drawn = () =>
  new Promise<void>((done) => {
    requestAnimationFrame(() => requestAnimationFrame(() => done()));
    setTimeout(done, 150);
  });

type Phase = "idle" | "cover" | "covered" | "reveal";

/**
 * Page changes: a giant card back crosses the screen from left to right, and
 * the page is swapped while it covers everything.
 */
export function TransitionProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const reduced = useReducedMotion();
  const card = useRef<HTMLDivElement>(null);
  const [slow, setSlow] = useState(false);
  const [loading, startLoading] = useTransition();
  const now = useRef({
    /** Goes up with every page change; older ones see it and stop. */
    token: 0,
    phase: "idle" as Phase,
    anim: null as Animation | null,
    path: pathname,
    /** Called when the address changes while the card covers the screen. */
    arrived: null as null | (() => void),
    /** The card already left because the page was slow: swap that page plainly. */
    late: false,
    viaHistory: false,
    reduced,
  }).current;
  now.reduced = reduced;

  const actions = useMemo(() => {
    const clear = () => {
      now.anim?.cancel();
      now.anim = null;
    };
    const hide = () => {
      clear();
      now.phase = "idle";
      if (card.current) card.current.style.visibility = "hidden";
    };
    const slide = (frames: string[], timing: typeof COVER) => {
      clear();
      card.current!.style.visibility = "visible";
      now.anim = card.current!.animate({ transform: frames }, { ...timing, fill: "forwards" });
      return now.anim.finished;
    };
    const reveal = async (token: number) => {
      now.phase = "reveal";
      try {
        await slide(["none", away(1)], REVEAL);
      } catch {
        return; // cancelled by a newer page change
      }
      if (token === now.token) hide();
    };

    /** The page changed without the card (Back, Forward, a redirect): start covered, then reveal. */
    const revealOnly = async () => {
      const token = ++now.token;
      clear();
      card.current!.style.visibility = "visible";
      now.phase = "covered";
      await drawn();
      if (token === now.token) await reveal(token);
    };

    const navigate = async (href: string) => {
      const url = new URL(href, location.href);
      const to = url.pathname + url.search + url.hash;
      const token = ++now.token;
      now.arrived = null;
      now.late = false;
      now.viaHistory = false;
      setSlow(false);
      if (now.reduced || !card.current || sectionOf(url.pathname) === sectionOf(now.path)) {
        hide();
        router.push(to);
        return;
      }

      // A click while the card is still coming in only changes where it leads.
      if (now.phase === "idle" || now.phase === "reveal") {
        now.phase = "cover";
        router.prefetch(to);
        slide([away(-1), "none"], COVER).catch(() => {});
      }
      if (now.phase === "cover") {
        try {
          await now.anim!.finished;
        } catch {
          return;
        }
        if (token !== now.token) return;
        now.phase = "covered";
      }

      const changed = new Promise<boolean>((done) => {
        now.arrived = () => {
          // An earlier click's page can still land first: give the right one a moment.
          if (now.path === url.pathname) done(true);
          else setTimeout(() => done(true), 300);
        };
        setTimeout(() => done(false), MAX_WAIT);
      });
      startLoading(() => router.push(to));
      const ok = await changed;
      if (token !== now.token) return;
      now.arrived = null;
      if (ok) await drawn();
      else {
        now.late = true;
        setSlow(true);
      }
      if (token === now.token) await reveal(token);
    };

    return { navigate, revealOnly, hide };
  }, [now, router]);

  // The address changed and the new page is in place, but not painted yet.
  useIsoLayoutEffect(() => {
    if (now.path === pathname) return;
    const sameSection = sectionOf(now.path) === sectionOf(pathname);
    now.path = pathname;
    const viaHistory = now.viaHistory;
    now.viaHistory = false;
    if (sameSection && !now.arrived && !now.late) {
      actions.hide();
      return;
    }

    // Back and Forward return to where the reader was; the browser does that itself.
    if (!viaHistory) {
      const target = location.hash ? document.getElementById(decodeURIComponent(location.hash.slice(1))) : null;
      if (target) target.scrollIntoView({ behavior: "instant", block: "start" });
      else window.scrollTo({ top: 0, behavior: "instant" });
    }
    document.getElementById("main")?.focus({ preventScroll: true });

    if (now.late) {
      now.late = false;
      setSlow(false);
    } else if (now.arrived) now.arrived();
    else if (now.reduced) actions.hide();
    else actions.revealOnly();
  }, [pathname, actions, now]);

  // Loading ended without a new address, such as a redirect back to this page.
  useEffect(() => {
    if (loading) return;
    now.arrived?.();
    if (now.late) {
      now.late = false;
      setSlow(false);
    }
  }, [loading, now]);

  useEffect(() => {
    /** Runs before Next's own link handler, which leaves handled clicks alone. */
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.("a");
      if (!a || !a.href || (a.target && a.target !== "_self") || a.hasAttribute("download")) return;
      const url = new URL(a.href, location.href);
      if (url.origin !== location.origin || url.pathname.startsWith("/api/")) return;
      // Same section and nothing moving: Next's normal, instant change.
      if (now.phase === "idle" && !now.late && sectionOf(url.pathname) === sectionOf(now.path)) return;
      e.preventDefault();
      actions.navigate(url.href);
    };
    const onPop = () => {
      now.viaHistory = true;
      // Back or Forward during a page change wins over it.
      if (now.phase !== "idle" || now.late) {
        now.token++;
        now.arrived = null;
        now.late = false;
        setSlow(false);
        actions.hide();
      }
    };
    window.addEventListener("click", onClick, true);
    window.addEventListener("popstate", onPop, true);
    return () => {
      window.removeEventListener("click", onClick, true);
      window.removeEventListener("popstate", onPop, true);
      now.token++;
      actions.hide();
    };
  }, [actions, now]);

  // Motion switched off half way: finish at once.
  useEffect(() => {
    if (reduced && now.phase === "reveal") actions.hide();
  }, [reduced, actions, now]);

  const navigate = useCallback((href: string) => void actions.navigate(href), [actions]);
  return (
    <Navigate.Provider value={navigate}>
      {children}
      <div ref={card} className={s.card} aria-hidden="true" data-page-card />
      <p role="status" className={slow ? s.slow : "visually-hidden"}>
        {slow ? "Loading the page…" : ""}
      </p>
    </Navigate.Provider>
  );
}
