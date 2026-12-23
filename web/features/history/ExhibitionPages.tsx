"use client";

import { useEffect, useMemo, useState } from "react";
import type { Bot, Hand, HandSummary, Match } from "@/lib/types";
import { LinkButton } from "@/components/ui";
import { numbered } from "@/lib/poker/roster";
import { getExhibition } from "./exhibitions";
import { MatchView } from "./MatchView";
import { HandReplay } from "./HandReplay";
import s from "./history.module.css";

/** Sessions saved a while ago may hold bots the site no longer has. */
const REMOVED: Bot = { id: "removed", name: "Removed bot", owner: "", style: "", isHouse: false, icon: "hex" };

function useSaved(id: string) {
  const [data, setData] = useState<{ match: Match; hands: Hand[] } | null | undefined>(undefined);
  useEffect(() => setData(getExhibition(id)), [id]);
  return data;
}

function Missing() {
  return (
    <div className={`wrap ${s.empty}`}>
      <h1 className={s.title}>Session not found</h1>
      <p>Exhibition sessions are saved in the browser they were played in, so this one is not here. It may also have been deleted in Settings.</p>
      <LinkButton href="/arena" variant="primary" arrow>
        Play a new session
      </LinkButton>
    </div>
  );
}

export function ExhibitionMatch({ id, bots }: { id: string; bots: Record<string, Bot> }) {
  const data = useSaved(id);
  const summaries: HandSummary[] = useMemo(
    () =>
      data
        ? data.hands.map((h) => ({
            index: h.index,
            session: 1,
            pot: h.result.reduce((a, r) => a + r.won, 0),
            showdown: h.result.some((r) => r.handName),
            winners: h.result.map((r) => ({ seat: r.seat, botId: data.match.seats[r.seat].botId, won: r.won, handName: r.handName })),
          }))
        : [],
    [data],
  );
  if (data === undefined) return <div className={`wrap ${s.loading}`}>Loading the saved session…</div>;
  if (!data) return <Missing />;
  return <MatchView match={data.match} bots={bots} summaries={summaries} />;
}

export function ExhibitionHand({ id, n, bots }: { id: string; n: number; bots: Record<string, Bot> }) {
  const data = useSaved(id);
  if (data === undefined) return <div className={`wrap ${s.loading}`}>Loading the saved hand…</div>;
  const hand = data?.hands.find((h) => h.index === n);
  if (!data || !hand) return <Missing />;
  return (
    <HandReplay
      hand={hand}
      seatBots={numbered(data.match.seats.map((x) => bots[x.botId] ?? REMOVED)) as Bot[]}
      title={`Hand ${n}`}
      matchTitle="Exhibition session"
      matchHref={`/history/${id}`}
      total={data.hands.length}
    />
  );
}
