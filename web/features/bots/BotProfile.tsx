import Link from "next/link";
import type { BenchmarkRow, Bot, Match, Rating } from "@/lib/types";
import { Icon } from "@/components/icons/Icon";
import { SampleTag, Tag } from "@/components/ui";
import { Avatar } from "@/components/avatar/Avatar";
import { RatingChart } from "@/components/charts/RatingChart";
import { HOUSE_LEVELS } from "@/lib/poker/bots";
import { formatDateTime, ordinal, signed } from "@/lib/format";
import s from "./bot.module.css";

type H2H = { id: string; met: number; above: number; bbDiff: number };

function headToHead(botId: string, matches: Match[]): H2H[] {
  const map = new Map<string, H2H>();
  for (const m of matches) {
    const me = m.seats.find((x) => x.botId === botId)!;
    for (const o of m.seats) {
      if (o.botId === botId) continue;
      const row = map.get(o.botId) ?? { id: o.botId, met: 0, above: 0, bbDiff: 0 };
      row.met++;
      if (me.place < o.place) row.above++;
      row.bbDiff += me.bbWon - o.bbWon;
      map.set(o.botId, row);
    }
  }
  return [...map.values()].sort((a, b) => b.met - a.met || b.above / b.met - a.above / a.met);
}

export function BotProfile({ bot, rating, rank, matches, bots, bench }: { bot: Bot; rating: Rating | null; rank: number | null; matches: Match[]; bots: Record<string, Bot>; bench: BenchmarkRow | null }) {
  const h2h = headToHead(bot.id, matches);
  const recent = matches.slice(0, 10);
  return (
    <div className="wrap">
      <nav className={s.crumbs} aria-label="Breadcrumb">
        <Link href="/leaderboard">Leaderboard</Link>
        <Icon name="next" size={14} />
        <span aria-current="page">{bot.name}</span>
      </nav>
      <header className={s.head}>
        <Avatar config={bot.avatar} seed={bot.id} size={96} />
        <div className={s.headText}>
          <h1 className={s.title}>{bot.name}</h1>
          <p className={s.owner}>
            {bot.owner}
            {bot.isHouse ? <Tag>House · level {bot.houseLevel}</Tag> : null}
            {bot.isSample ? <SampleTag>Built-in demo bot</SampleTag> : null}
            {bot.version ? <Tag>Version {bot.version}</Tag> : null}
          </p>
          <p className={s.style}>{bot.style}</p>
        </div>
      </header>

      {bot.isPlayer && !rating ? (
        <p className={s.secret}>{bot.version ? "This bot has passed its check and plays from the next round." : "In the pool. This bot plays once its first upload passes the check."}</p>
      ) : (
        <>
          <dl className={s.stats}>
            <div>
              <dt>Rank</dt>
              <dd>{rank ?? "–"}</dd>
            </div>
            <div>
              <dt>Cautious rating</dt>
              <dd>{rating ? Math.round(rating.cautious) : "–"}</dd>
            </div>
            <div>
              <dt>Rating</dt>
              <dd>{rating ? Math.round(rating.rating) : "1000"}</dd>
            </div>
            <div>
              <dt>Peak</dt>
              <dd>{rating ? Math.round(rating.peak) : "–"}</dd>
            </div>
            <div>
              <dt>Matches</dt>
              <dd>{rating?.matches ?? 0}</dd>
            </div>
            <div>
              <dt>bb/100</dt>
              <dd data-neg={(rating?.bbPer100 ?? 0) < 0 || undefined}>{rating ? signed(rating.bbPer100) : "–"}</dd>
            </div>
          </dl>

          {rating && rating.history.length > 1 ? (
            <section className={s.block} aria-labelledby="chart-title">
              <h2 id="chart-title" className={s.h2}>
                Rating by round
              </h2>
              <RatingChart
                series={[{ id: bot.id, label: bot.name, points: rating.history }]}
                highlight={bot.id}
                height={260}
                label={`${bot.name}'s rating over ${rating.history.length} rounds, from ${rating.history[0].rating} to ${rating.history[rating.history.length - 1].rating}.`}
              />
            </section>
          ) : null}

          {bench ? (
            <section className={s.block} aria-labelledby="badge-title">
              <h2 id="badge-title" className={s.h2}>
                Badges
              </h2>
              <ul className={s.badgeList}>
                {HOUSE_LEVELS.map((h) => {
                  const won = rating?.badges.includes(h.level);
                  const v = bench?.byLevel[h.level];
                  return (
                    <li key={h.level} data-won={won || undefined}>
                      <Icon name={won ? "badge" : "minus"} size={20} />
                      <span>
                        <strong>
                          Level {h.level}: {h.name}
                        </strong>
                        <span>{v === undefined ? "Not benchmarked" : `${signed(v)} bb/100 on the benchmark deals${won ? ": beaten" : ""}`}</span>
                      </span>
                    </li>
                  );
                })}
              </ul>
            </section>
          ) : null}

          <section className={s.block} aria-labelledby="recent-title">
            <h2 id="recent-title" className={s.h2}>
              Recent matches
            </h2>
            {recent.length ? (
              <ul className={s.recent}>
                {recent.map((m) => {
                  const me = m.seats.find((x) => x.botId === bot.id)!;
                  return (
                    <li key={m.id}>
                      <Link href={`/history/${m.id}`} className={s.recentRow}>
                        <span className={s.recentPlace}>{ordinal(me.place)}</span>
                        <span>
                          Round {m.round}, table {m.table}
                          <span className={s.muted}> · {formatDateTime(m.playedAt)}</span>
                        </span>
                        <span className="num" data-neg={me.bbWon < 0 || undefined}>
                          {signed(me.bbWon)} bb
                        </span>
                        <span className={`num ${s.muted}`}>{signed(me.ratingChange ?? 0)}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className={s.muted}>No ladder matches yet.</p>
            )}
          </section>

          {h2h.length ? (
            <section className={s.block} aria-labelledby="h2h-title">
              <h2 id="h2h-title" className={s.h2}>
                Head to head
              </h2>
              <div className={s.tableScroll} data-lenis-prevent>
                <table className={s.table}>
                  <thead>
                    <tr>
                      <th scope="col">Opponent</th>
                      <th scope="col" className={s.numCol}>
                        Met
                      </th>
                      <th scope="col" className={s.numCol}>
                        Finished above
                      </th>
                      <th scope="col" className={s.numCol}>
                        bb difference
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {h2h.map((r) => (
                      <tr key={r.id}>
                        <th scope="row">
                          <Link href={`/bots/${r.id}`} className="tap-link">{bots[r.id]?.name}</Link>
                          {bots[r.id]?.isHouse ? <Tag>House</Tag> : null}
                        </th>
                        <td className={`num ${s.numCol}`}>{r.met}</td>
                        <td className={`num ${s.numCol}`}>
                          {r.above} of {r.met}
                        </td>
                        <td className={`num ${s.numCol}`} data-neg={r.bbDiff < 0 || undefined}>
                          {signed(r.bbDiff)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          ) : null}
        </>
      )}
    </div>
  );
}
