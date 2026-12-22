"use client";

import { ViewTransition, useEffect, useLayoutEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { NAV_ORDER } from "./order";
import s from "./transition.module.css";

const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

/** Back and Forward buttons skip view transitions, so those pages fade in instead. */
let viaHistory = false;
let visited = false;

/** Deeper pages and pages further along the menu count as forward. */
function isForward(from: string, to: string) {
  const a = from.split("/").filter(Boolean);
  const b = to.split("/").filter(Boolean);
  if (a.length !== b.length) return b.length > a.length;
  if (a[0] !== b[0]) return NAV_ORDER.indexOf(b[0]) >= NAV_ORDER.indexOf(a[0]);
  return to.localeCompare(from, "en", { numeric: true }) >= 0;
}

/** Every page change deals the next page over the last one, like a card. */
export function PageTransition({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const last = useRef(pathname);

  useEffect(() => {
    visited = true;
    const onPop = () => {
      viaHistory = true;
    };
    window.addEventListener("popstate", onPop, true);
    return () => window.removeEventListener("popstate", onPop, true);
  }, []);

  // Runs before the browser starts the transition, so the CSS sees the direction.
  useIsoLayoutEffect(() => {
    if (last.current === pathname) return;
    document.documentElement.dataset.nav = isForward(last.current, pathname) ? "forward" : "back";
    last.current = pathname;
    viaHistory = false;
  }, [pathname]);

  const fade = visited && (viaHistory || !("startViewTransition" in document));
  return (
    <ViewTransition key={pathname} enter="page" exit="page" default="none">
      <div className={fade ? `${s.page} ${s.fade}` : s.page}>{children}</div>
    </ViewTransition>
  );
}
