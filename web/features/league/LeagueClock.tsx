"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { LeagueMeta } from "@/lib/types";

const pad = (n: number) => String(n).padStart(2, "0");

/**
 * "Next round in 07:32", "Matches are paused" or "The league has ended". Checks
 * the server every 20 seconds and refreshes the page when a round finishes or
 * an organiser starts or stops the league.
 */
export function LeagueClock({ meta }: { meta: Pick<LeagueMeta, "state" | "season" | "nextRoundAt" | "updatedAt" | "sample"> }) {
  const router = useRouter();
  const [now, setNow] = useState<number | null>(null);
  const [live, setLive] = useState({ playing: false, waiting: false });

  useEffect(() => {
    setNow(Date.now());
    if (meta.state !== "running") return;
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, [meta.state]);

  const seen = `${meta.state}|${meta.season}|${meta.sample ? null : meta.updatedAt}|${meta.nextRoundAt}`;
  useEffect(() => {
    const check = async () => {
      if (document.hidden) return;
      const r = await fetch("/api/league").catch(() => null);
      if (!r?.ok) return;
      const l = await r.json();
      setLive({ playing: l.playing, waiting: l.waiting });
      if (`${l.state}|${l.season}|${l.lastRoundAt}|${l.nextRoundAt}` !== seen) router.refresh();
    };
    check();
    const t = window.setInterval(check, 20_000);
    return () => window.clearInterval(t);
  }, [seen, router]);

  if (live.waiting) return <>This round is waiting for the match computer</>;
  if (live.playing) return <>Playing a round now</>;
  if (meta.state === "ended") return <>The league has ended</>;
  if (meta.state === "stopped") return <>{meta.sample ? "The league has not started yet" : "Matches are paused"}</>;
  const left = now !== null && meta.nextRoundAt ? Math.floor((Date.parse(meta.nextRoundAt) - now) / 1000) : null;
  if (left !== null && left <= 0) return <>Playing a round now</>;
  return (
    <>
      Next round in <span className="num">{left === null ? "--:--" : `${pad(Math.floor(left / 60))}:${pad(left % 60)}`}</span>
    </>
  );
}
