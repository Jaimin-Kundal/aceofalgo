"use client";

import { useEffect } from "react";
import s from "./template.module.css";

let navigated = false;

/**
 * Remounts on every navigation, so each page enters with a short fade.
 * The first page of a visit skips it: fading would only delay the first paint.
 */
export default function Template({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    navigated = true;
  }, []);
  return <div className={navigated ? s.page : undefined}>{children}</div>;
}
