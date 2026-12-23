"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import type { BenchmarkRow, Bot, LeagueMeta, Rating } from "@/lib/types";
import { Icon } from "@/components/icons/Icon";
import { SampleTag, Segmented, Tag, uiStyles } from "@/components/ui";
import { Avatar } from "@/components/avatar/Avatar";
import { LeagueClock } from "@/features/league/LeagueClock";
import { RatingChart } from "@/components/charts/RatingChart";
import { RegisterButton } from "@/components/nav/RegisterButton";
import { event } from "@/config/event";
import { formatDateTime, ordinal } from "@/lib/format";
import { cautiousRating } from "@/lib/elo";
import { HOUSE_LEVELS } from "@/lib/poker/bots";
import s from "./leaderboard.module.css";

type View = "ladder" | "benchmark";
type SortKey = "cautious" | "rating" | "matches" | "bbPer100" | "name";

function Placements({ last5 }: { last5: number[] }) {
  return (
    <span className={s.places} aria-label={`Last ${last5.length} placements: ${last5.map(ordinal).join(", ")}`}>
      {last5.map((p, i) => (
        <span key={i} className={s.placeChip} data-p={p} aria-hidden="true">
          {p}
        </span>
      ))}
    </span>
  );
}

function Badges({ levels }: { levels: number[] }) {
  if (!levels.length) return <span className={s.muted}>–</span>;
  return (
    <span className={s.badges} aria-label={`Beats house levels ${levels.join(", ")}`}>
      {levels.map((l) => (
        <span key={l} className={s.badge} title={`Beats ${HOUSE_LEVELS[l].name} (level ${l})`} aria-hidden="true">
          L{l}
        </span>
      ))}
    </span>
  );
}

export function Leaderboard({ ratings, bots, benchmark, meta, players }: { players: Bot[]; ratings: Rating[]; bots: Record<string, Bot>; benchmark: BenchmarkRow[]; meta: LeagueMeta }) {
  const [view, setView] = useState<View>("ladder");
  const [sort, setSort] = useState<{ key: SortKey; dir: 1 | -1 }>({ key: "cautious", dir: -1 });
  const [q, setQ] = useState("");
  const leader = ratings.find((r) => !bots[r.botId]?.isHouse)?.botId ?? null;
  const [hl, setHl] = useState<string | null>(leader);

  // Ranks count league bots only: house bots cannot win.
  const rankOf = useMemo(() => {
    const m = new Map<string, number>();
    ratings.filter((r) => !bots[r.botId]?.isHouse).forEach((r, i) => m.set(r.botId, i + 1));
    return m;
  }, [ratings, bots]);

  const rows = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const list = ratings.filter((r) => {
      const b = bots[r.botId];
      return !needle || b.name.toLowerCase().includes(needle) || b.owner.toLowerCase().includes(needle);
    });
    const val = (r: Rating) => (sort.key === "name" ? bots[r.botId].name : r[sort.key]);
    list.sort((a, b) => {
      const va = val(a);
      const vb = val(b);
      const c = typeof va === "string" ? va.localeCompare(vb as string) : (va as number) - (vb as number);
      return c * sort.dir;
    });
    return list;
  }, [ratings, bots, q, sort]);

  const playersRated = ratings.some((r) => bots[r.botId]?.isPlayer);
  const waiting = players.filter((p) => !p.version).length;
  const podium = ratings.filter((r) => !bots[r.botId]?.isHouse).slice(0, 3);

  const series = useMemo(
    () => ratings.map((r) => ({ id: r.botId, label: bots[r.botId].name, points: r.history, muted: bots[r.botId].isHouse })),
    [ratings, bots],
  );

  // Rank at a round, by cautious rating among league bots that had played by then.
  const rankAt = (id: string, round: number) => {
    const at = ratings
      .filter((r) => !bots[r.botId].isHouse)
      .map((r) => {
        const upTo = r.history.filter((h) => h.round <= round);
        if (!upTo.length) return null;
        return { id: r.botId, c: cautiousRating(upTo[upTo.length - 1].rating, upTo.length) };
      })
      .filter(Boolean) as { id: string; c: number }[];
    at.sort((a, b) => b.c - a.c);
    const i = at.findIndex((x) => x.id === id);
    return i < 0 ? null : i + 1;
  };

  const header = (key: SortKey, label: string, num = true) => {
    const active = sort.key === key;
    return (
      <th scope="col" className={num ? s.numCol : undefined} aria-sort={active ? (sort.dir === 1 ? "ascending" : "descending") : "none"}>
        <button type="button" className={s.sortBtn} onClick={() => setSort({ key, dir: active ? (sort.dir === 1 ? -1 : 1) : key === "name" ? 1 : -1 })}>
          {label}
          <Icon name="chevron-down" size={14} className={s.sortIcon} />
        </button>
      </th>
    );
  };

  const views = [
    { value: "ladder" as View, label: "Ladder" },
    { value: "benchmark" as View, label: "Benchmark" },
  ];

  return (
    <div className="wrap">
      <header className={s.head}>
        <h1 className={s.title}>Leaderboard</h1>
        <p className={s.updated}>
          <Icon name="clock" size={16} />
          Updated {formatDateTime(meta.updatedAt)} · <LeagueClock meta={meta} />
        </p>
        {meta.sample || !playersRated ? <SampleTag>{meta.sample ? "Sample results from demo bots" : "Built-in bots play until the first player’s bot is accepted"}</SampleTag> : null}
      </header>
      <Segmented<View> label="View" value={view} onChange={setView} options={views} className={s.viewSwitch} />

      {view === "ladder" ? (
        <>
          <ol className={s.podium} aria-label="Top three">
            {podium.map((r, i) => {
              const b = bots[r.botId];
              return (
                <li key={r.botId} className={s.step} data-place={i + 1}>
                  <span className={s.podiumBot}>
                    <Avatar config={b.avatar} seed={b.id} size={72} />
                    <Link href={`/bots/${b.id}`} className="tap-link">{b.name}</Link>
                    <span>{b.owner}</span>
                  </span>
                  <span className={s.block}>
                    <span className={s.blockPlace}>{i + 1}</span>
                    <span className="num">{Math.round(r.cautious)}</span>
                  </span>
                </li>
              );
            })}
          </ol>

          <div className={s.tableBar}>
            <label className={s.search}>
              <Icon name="search" size={18} />
              <span className="visually-hidden">Filter by bot or player</span>
              <input className={uiStyles.input} type="search" placeholder="Filter by bot or player" value={q} onChange={(e) => setQ(e.target.value)} />
            </label>
            <p className={s.muted}>Sorted by cautious rating: {event.rules.leaderboardOrder.replace("Cautious rating = ", "")}.</p>
          </div>

          <div className={s.tableScroll} data-lenis-prevent>
            <table className={s.table}>
              <thead>
                <tr>
                  <th scope="col" className={s.rankCol}>
                    Rank
                  </th>
                  {header("name", "Bot and player", false)}
                  {header("cautious", "Cautious")}
                  {header("rating", "Rating")}
                  {header("matches", "Matches")}
                  {header("bbPer100", "bb/100")}
                  <th scope="col">Last 5</th>
                  <th scope="col">Beats</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => {
                  const b = bots[r.botId];
                  return (
                    <tr
                      key={r.botId}
                      data-house={b.isHouse || undefined}
                      data-hl={hl === r.botId || undefined}
                      onPointerEnter={() => setHl(r.botId)}
                      onFocus={() => setHl(r.botId)}
                    >
                      <td className={s.rankCol}>{b.isHouse ? "–" : rankOf.get(r.botId)}</td>
                      <th scope="row" className={s.botCell}>
                        <span className={s.botInner}>
                          <Avatar config={b.avatar} seed={b.id} size={32} />
                          <span className={s.botText}>
                            <Link href={`/bots/${b.id}`} className="tap-link">{b.name}</Link>
                            <span>{b.owner}</span>
                          </span>
                          {b.isHouse ? <Tag>House</Tag> : null}
                        </span>
                      </th>
                      <td className={`num ${s.numCol} ${s.strong}`}>{Math.round(r.cautious)}</td>
                      <td className={`num ${s.numCol}`}>{Math.round(r.rating)}</td>
                      <td className={`num ${s.numCol}`}>{r.matches}</td>
                      <td className={`num ${s.numCol}`} data-neg={r.bbPer100 < 0 || undefined}>
                        {r.bbPer100 > 0 ? "+" : ""}
                        {r.bbPer100}
                      </td>
                      <td>
                        <Placements last5={r.last5} />
                      </td>
                      <td>{b.isHouse ? <span className={s.muted}>–</span> : <Badges levels={r.badges} />}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {rows.length === 0 ? <p className={s.emptyRow}>No bot or player matches “{q}”.</p> : null}
          </div>

          <section className={s.poolBox} aria-labelledby="pool-title">
            <h2 id="pool-title" className={s.h2}>
              Players in the pool
            </h2>
            <p className={s.muted}>
              {players.length
                ? `${players.length} registered.${waiting ? ` ${waiting} still ${waiting === 1 ? "has" : "have"} to upload a bot that passes its check.` : " Every one of them has a bot that plays."}`
                : "Nobody has registered yet. The first avatar here could be yours."}
            </p>
            {players.length ? (
              <ul className={s.pool}>
                {players.map((p) => (
                  <li key={p.id}>
                    <Link href={`/bots/${p.id}`} className={s.poolCard}>
                      <Avatar config={p.avatar} seed={p.id} size={64} />
                      <strong>{p.name}</strong>
                      <span>{p.owner}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : null}
            <RegisterButton />
          </section>

          <section className={s.chartBox} aria-labelledby="chart-title">
            <div className={s.chartHead}>
              <h2 id="chart-title" className={s.h2}>
                Rating after each round
              </h2>
              <p className={s.muted}>Hover a line or a row in the table to follow a bot. House bots are dashed.</p>
            </div>
            <RatingChart
              series={series}
              highlight={hl}
              onHighlight={(id) => id && setHl(id)}
              rankAt={rankAt}
              label={`Ratings of ${ratings.length} bots over ${meta.rounds} rounds. Highlighted: ${hl ? bots[hl].name : "none"}. The table above lists every bot's current rating.`}
            />
          </section>
        </>
      ) : null}

      {view === "benchmark" ? (
        <section aria-labelledby="bench-title" className={s.bench}>
          <h2 id="bench-title" className={s.h2}>
            Benchmark against the house
          </h2>
          <p className={s.lede}>
            Each bot plays 600 fixed benchmark hands against five copies of each house bot. Cells show big blinds won per 100 hands; a badge marks a level the bot beats.
          </p>
          <div className={s.tableScroll} data-lenis-prevent>
            <table className={s.table}>
              <thead>
                <tr>
                  <th scope="col" className={s.botCell}>
                    Bot
                  </th>
                  {HOUSE_LEVELS.map((h) => (
                    <th key={h.level} scope="col" className={s.numCol}>
                      <span className={s.levelHead}>
                        <span>L{h.level}</span>
                        {h.name}
                      </span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {benchmark.map((row) => {
                  const b = bots[row.botId];
                  return (
                    <tr key={row.botId}>
                      <th scope="row" className={s.botCell}>
                        <span className={s.botInner}>
                          <Avatar config={b.avatar} seed={b.id} size={32} />
                          <Link href={`/bots/${b.id}`} className="tap-link">{b.name}</Link>
                        </span>
                      </th>
                      {row.byLevel.map((v, lvl) => (
                        <td key={lvl} className={`num ${s.numCol} ${s.benchCell}`} data-win={v > 0 || undefined}>
                          {v > 0 ? <Icon name="badge" size={14} /> : null}
                          {v > 0 ? "+" : ""}
                          {v}
                        </td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}

    </div>
  );
}
