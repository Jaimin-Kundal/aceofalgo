"use client";

import { PageBand } from "@/components/ui/PageBand";
import { useMemo, useState } from "react";
import Link from "next/link";
import type { Bot, LeagueMeta, Match } from "@/lib/types";
import { Button, LinkButton, Segmented, Tag, uiStyles } from "@/components/ui";
import { Icon } from "@/components/icons/Icon";
import { dayKey, formatDateTime, formatDay, signed } from "@/lib/format";
import { LeagueClock } from "@/features/league/LeagueClock";
import { ExampleTable } from "@/features/table/ExampleTable";
import { useExhibitions } from "./exhibitions";
import s from "./history.module.css";

type Kind = "all" | "league" | "exhibition";
type Sort = "newest" | "oldest" | "pot";
const PAGE = 25;

export function HistoryList({ matches, bots, meta }: { meta: LeagueMeta; matches: Match[]; bots: Record<string, Bot> }) {
  const saved = useExhibitions();
  const [q, setQ] = useState("");
  const [kind, setKind] = useState<Kind>("all");
  const [round, setRound] = useState("all");
  const [day, setDay] = useState("all");
  const [sort, setSort] = useState<Sort>("newest");
  const [shown, setShown] = useState(PAGE);

  const all = useMemo(() => [...matches, ...(saved ?? []).map((x) => x.match)], [matches, saved]);
  const rounds = useMemo(() => [...new Set(matches.map((m) => m.round!))].sort((a, b) => b - a), [matches]);
  const days = useMemo(() => [...new Set(all.map((m) => dayKey(m.playedAt)))].sort().reverse(), [all]);

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const list = all.filter((m) => {
      if (kind !== "all" && m.kind !== kind) return false;
      if (round !== "all" && String(m.round) !== round) return false;
      if (day !== "all" && dayKey(m.playedAt) !== day) return false;
      if (needle) {
        const hit = m.seats.some((x) => {
          const b = bots[x.botId];
          return b && (b.name.toLowerCase().includes(needle) || b.owner.toLowerCase().includes(needle));
        });
        if (!hit) return false;
      }
      return true;
    });
    list.sort((a, b) =>
      sort === "pot" ? (b.totalPot ?? 0) - (a.totalPot ?? 0) : sort === "oldest" ? a.playedAt.localeCompare(b.playedAt) : b.playedAt.localeCompare(a.playedAt),
    );
    return list;
  }, [all, q, kind, round, day, sort, bots]);

  const clear = () => {
    setQ("");
    setKind("all");
    setRound("all");
    setDay("all");
    setShown(PAGE);
  };

  /** Nothing played anywhere yet: filters would have nothing to filter. */
  const blank = saved !== null && !all.length;
  const exhibitionEmpty = kind === "exhibition" && saved !== null && saved.length === 0;

  return (
    <div className="wrap">
      <PageBand className={s.pageHead} tone="lilac" bot="house-station">
        <h1 className={s.title}>History</h1>
        <p className={s.lede}>Every match played, and a replay of every hand.</p>
        <p className={s.lede}>
          <LeagueClock meta={meta} />
        </p>
      </PageBand>

      {blank ? (
        <section className={s.blank} aria-labelledby="blank-title">
          <div className={s.blankCopy}>
            <h2 id="blank-title">No match has been played yet</h2>
            <p>Every hand of every match will be here to replay, card by card, like this one between house bots. Play a session in the Arena and it is saved here too.</p>
            <LinkButton href="/arena" variant="primary" arrow>
              Open the Arena
            </LinkButton>
          </div>
          <ExampleTable />
        </section>
      ) : (
      <>
      <div className={s.filters} role="search">
        <label className={s.search}>
          <Icon name="search" size={18} />
          <span className="visually-hidden">Search by bot or player</span>
          <input
            className={uiStyles.input}
            type="search"
            placeholder="Search by bot or player"
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setShown(PAGE);
            }}
          />
        </label>
        <Segmented<Kind>
          label="Type"
          value={kind}
          onChange={(k) => {
            setKind(k);
            setShown(PAGE);
          }}
          options={[
            { value: "all", label: "All" },
            { value: "league", label: "League" },
            { value: "exhibition", label: "Exhibition" },
          ]}
        />
        <label className={s.selectField}>
          <span className="visually-hidden">Round</span>
          <select className={uiStyles.select} value={round} onChange={(e) => setRound(e.target.value)}>
            <option value="all">All rounds</option>
            {rounds.map((r) => (
              <option key={r} value={String(r)}>
                Round {r}
              </option>
            ))}
          </select>
        </label>
        <label className={s.selectField}>
          <span className="visually-hidden">Date</span>
          <select className={uiStyles.select} value={day} onChange={(e) => setDay(e.target.value)}>
            <option value="all">Any date</option>
            {days.map((d) => (
              <option key={d} value={d}>
                {formatDay(d + "T12:00:00+05:30")}
              </option>
            ))}
          </select>
        </label>
        <label className={s.selectField}>
          <span className="visually-hidden">Sort</span>
          <select className={uiStyles.select} value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
            <option value="newest">Newest first</option>
            <option value="oldest">Oldest first</option>
            <option value="pot">Biggest total pot</option>
          </select>
        </label>
      </div>

      <p className={s.count} aria-live="polite">
        {filtered.length} match{filtered.length === 1 ? "" : "es"}
      </p>

      {exhibitionEmpty ? (
        <div className={s.empty}>
          <p>No exhibition sessions saved in this browser yet.</p>
          <LinkButton href="/arena" variant="primary" arrow>
            Play one in the Arena
          </LinkButton>
        </div>
      ) : !matches.length && (kind === "league" || !all.length) ? (
        <div className={s.empty}>
          <p>No league match has been played yet. Meanwhile, watch the house bots play.</p>
          <LinkButton href="/arena" variant="primary" arrow>
            Open the Arena
          </LinkButton>
        </div>
      ) : filtered.length === 0 ? (
        <div className={s.empty}>
          <p>No matches match these filters.</p>
          <Button onClick={clear}>Clear filters</Button>
        </div>
      ) : (
        <>
          <ul className={s.matchRows}>
            {filtered.slice(0, shown).map((m) => {
              const order = [...m.seats].sort((a, b) => a.place - b.place);
              return (
                <li key={m.id}>
                  <Link href={`/history/${m.id}`} className={s.matchRow}>
                    <span className={s.when}>
                      <strong>{m.kind === "league" ? `Round ${m.round} · table ${m.table}` : "Exhibition"}</strong>
                      <span>{formatDateTime(m.playedAt)}</span>
                    </span>
                    <ol className={s.results}>
                      {order.map((x, i) => (
                        <li key={i} data-house={bots[x.botId]?.isHouse || undefined}>
                          <span className={s.place}>{x.place}</span>
                          <span className={s.botName}>{bots[x.botId]?.name ?? "Removed bot"}</span>
                          <span className={`num ${s.bb}`} data-neg={x.bbWon < 0 || undefined}>
                            {signed(x.bbWon)} bb
                          </span>
                        </li>
                      ))}
                    </ol>
                    <span className={s.kind}>
                      <Tag accent={m.kind === "exhibition"}>{m.kind === "league" ? "League" : "Exhibition"}</Tag>
                      <Icon name="next" size={18} />
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
          {shown < filtered.length ? (
            <div className={s.more}>
              <Button onClick={() => setShown((n) => n + PAGE)}>Show more</Button>
              <span className={s.count}>
                Showing {shown} of {filtered.length}
              </span>
            </div>
          ) : null}
        </>
      )}
      </>
      )}
    </div>
  );
}
