"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import type { Bot, HandSummary, Match } from "@/lib/types";
import { Button, SampleTag, Switch, Tag, uiStyles } from "@/components/ui";
import { Avatar } from "@/components/avatar/Avatar";
import { Icon } from "@/components/icons/Icon";
import { formatDateTime, ordinal, signed } from "@/lib/format";
import s from "./history.module.css";

const PAGE = 60;

export function MatchView({ match, bots, summaries, sample }: { sample?: boolean; match: Match; bots: Record<string, Bot>; summaries: HandSummary[] }) {
  const [session, setSession] = useState("all");
  const [showdownOnly, setShowdownOnly] = useState(false);
  const [byPot, setByPot] = useState(false);
  const [shown, setShown] = useState(PAGE);
  const sessions = match.seats[0]?.bbBySession.length ?? 1;
  const order = [...match.seats].sort((a, b) => a.place - b.place);
  const highlights = useMemo(() => [...summaries].sort((a, b) => b.pot - a.pot).slice(0, 5), [summaries]);

  const list = useMemo(() => {
    const l = summaries.filter((h) => (session === "all" || String(h.session) === session) && (!showdownOnly || h.showdown));
    if (byPot) l.sort((a, b) => b.pot - a.pot);
    return l;
  }, [summaries, session, showdownOnly, byPot]);

  const name = (id: string) => bots[id]?.name ?? id;
  const title = match.kind === "league" ? `Round ${match.round}, table ${match.table}` : "Exhibition session";

  return (
    <div className="wrap">
      <nav className={s.crumbs} aria-label="Breadcrumb">
        <Link href="/history">History</Link>
        <Icon name="next" size={14} />
        <span aria-current="page">{title}</span>
      </nav>
      <header className={s.pageHead}>
        <h1 className={s.title}>{title}</h1>
        <p className={s.lede}>
          {formatDateTime(match.playedAt)} · {match.handCount} hands
          {match.kind === "league" ? ` · ${sessions} sessions, every bot one seat along each time` : ""}
        </p>
        {match.kind === "league" ? <SampleTag>{sample ? "Sample match" : "Built-in bots"}</SampleTag> : <Tag accent>Exhibition · saved in this browser</Tag>}
      </header>

      <section aria-labelledby="results-title" className={s.block}>
        <h2 id="results-title" className={s.h2}>
          Results
        </h2>
        <div className={s.tableScroll} data-lenis-prevent>
          <table className={s.resultsTable}>
            <thead>
              <tr>
                <th scope="col">Place</th>
                <th scope="col" className={s.stickyCol}>
                  Bot
                </th>
                <th scope="col">Player</th>
                <th scope="col" className={s.numCol}>
                  Total bb
                </th>
                {sessions > 1
                  ? Array.from({ length: sessions }, (_, i) => (
                      <th key={i} scope="col" className={s.numCol}>
                        S{i + 1}
                      </th>
                    ))
                  : null}
                {match.kind === "league" ? (
                  <th scope="col" className={s.numCol}>
                    Rating
                  </th>
                ) : null}
              </tr>
            </thead>
            <tbody>
              {order.map((x) => (
                <tr key={x.botId}>
                  <td>{ordinal(x.place)}</td>
                  <th scope="row" className={s.stickyCol}>
                    <span className={s.botWith}>
                      <Avatar config={bots[x.botId]?.avatar} seed={x.botId} size={28} />
                      <Link href={`/bots/${x.botId}`} className="tap-link">{name(x.botId)}</Link>
                    </span>
                    {bots[x.botId]?.isHouse ? <Tag>House</Tag> : null}
                  </th>
                  <td className={s.muted}>{bots[x.botId]?.owner}</td>
                  <td className={`num ${s.numCol}`} data-neg={x.bbWon < 0 || undefined}>
                    {signed(x.bbWon)}
                  </td>
                  {sessions > 1
                    ? x.bbBySession.map((v, i) => (
                        <td key={i} className={`num ${s.numCol} ${s.muted}`}>
                          {signed(v)}
                        </td>
                      ))
                    : null}
                  {match.kind === "league" ? (
                    <td className={`num ${s.numCol}`} data-neg={(x.ratingChange ?? 0) < 0 || undefined}>
                      {signed(x.ratingChange ?? 0)}
                    </td>
                  ) : null}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {highlights.length ? (
        <section aria-labelledby="hl-title" className={s.block}>
          <h2 id="hl-title" className={s.h2}>
            Biggest pots
          </h2>
          <ul className={s.highlights}>
            {highlights.map((h) => (
              <li key={h.index}>
                <Link href={`/history/${match.id}/hand/${h.index}`} className={s.highlight}>
                  <span className={s.hlPot}>
                    <span className="num">{h.pot}</span> chips
                  </span>
                  <span>
                    Hand {h.index} · {h.winners.map((w) => name(w.botId)).join(" and ")}
                  </span>
                  {h.winners[0]?.handName ? <span className={s.muted}>{h.winners[0].handName}</span> : <span className={s.muted}>No showdown</span>}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section aria-labelledby="hands-title" className={s.block}>
        <h2 id="hands-title" className={s.h2}>
          Hands
        </h2>
        <div className={s.filters}>
          {sessions > 1 ? (
            <label className={s.selectField}>
              <span className="visually-hidden">Session</span>
              <select className={uiStyles.select} value={session} onChange={(e) => setSession(e.target.value)}>
                <option value="all">All sessions</option>
                {Array.from({ length: sessions }, (_, i) => (
                  <option key={i} value={String(i + 1)}>
                    Session {i + 1}
                  </option>
                ))}
              </select>
            </label>
          ) : null}
          <Switch label="Went to showdown" checked={showdownOnly} onChange={setShowdownOnly} />
          <Switch label="Biggest pots first" checked={byPot} onChange={setByPot} />
          <span className={s.count} aria-live="polite">
            {list.length} hands
          </span>
        </div>
        {summaries.length === 0 ? (
          <p className={s.muted}>The hands of older matches are not kept, to save space.</p>
        ) : list.length === 0 ? (
          <div className={s.empty}>
            <p>No hands match these filters.</p>
            <Button
              onClick={() => {
                setSession("all");
                setShowdownOnly(false);
              }}
            >
              Clear filters
            </Button>
          </div>
        ) : (
          <>
            <ol className={s.handList}>
              {list.slice(0, shown).map((h) => (
                <li key={h.index}>
                  <Link href={`/history/${match.id}/hand/${h.index}`} className={s.handRow}>
                    <span className={`num ${s.handNo}`}>#{h.index}</span>
                    <span className={s.handWho}>
                      {h.winners.map((w) => name(w.botId)).join(" and ")}
                      {h.showdown ? <span className={s.muted}> · {h.winners[0]?.handName}</span> : null}
                    </span>
                    <span className={`num ${s.handPot}`}>{h.pot}</span>
                  </Link>
                </li>
              ))}
            </ol>
            {shown < list.length ? (
              <div className={s.more}>
                <Button onClick={() => setShown((n) => n + PAGE)}>Show more hands</Button>
                <span className={s.count}>
                  Showing {shown} of {list.length}
                </span>
              </div>
            ) : null}
          </>
        )}
      </section>
    </div>
  );
}
