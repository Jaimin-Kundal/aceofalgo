import { PageBand } from "@/components/ui/PageBand";
import type { Metadata } from "next";
import Link from "next/link";
import { Avatar } from "@/components/avatar/Avatar";
import { LinkButton } from "@/components/ui";
import { event } from "@/config/event";
import { Podium } from "@/features/leaderboard/Podium";
import { awards } from "@/features/results/awards";
import { getBotMap, getMeta, getRatings } from "@/lib/data";
import s from "@/features/results/results.module.css";

export const metadata: Metadata = { title: "Results", description: "The champion and the final ranking." };

export default async function ResultsPage() {
  const [ratings, bots, meta] = await Promise.all([getRatings(), getBotMap(), getMeta()]);
  const players = ratings.filter((r) => !bots[r.botId].isHouse);

  if (meta.state !== "ended" || !players.length) {
    return (
      <div className="wrap">
        <PageBand className={s.head} tone="sun">
          <h1 className={s.title}>{meta.state === "ended" ? "No results" : "No champion yet"}</h1>
          <p className={s.lede}>
            {meta.state === "ended"
              ? "The league ended before a player’s bot had played a match."
              : meta.uploadsOpen
                ? "Near the end, the organisers close uploads and every bot plays on unchanged while the last ratings settle. Then the league ends, and whoever tops the leaderboard is champion."
                : "Uploads are closed and the last rounds are deciding it. When the organisers end the league, whoever tops the leaderboard is champion."}
          </p>
          <LinkButton href="/leaderboard" variant="primary" arrow>
            See the leaderboard
          </LinkButton>
        </PageBand>
      </div>
    );
  }

  const champion = bots[players[0].botId];
  const facts = [
    { k: players.length === 1 ? "bot ranked" : "bots ranked", v: players.length },
    { k: meta.rounds === 1 ? "round" : "rounds", v: meta.rounds },
    { k: "hands played by players’ bots", v: players.reduce((a, r) => a + r.matches, 0) * event.rules.handsPerMatch },
  ];
  const honours = awards(players);
  return (
    <div className="wrap">
      <PageBand className={s.head} tone="sun">
        <p className={s.edition}>
          {event.name} {event.edition}
        </p>
        <h1 className={s.title}>{champion.name} is champion</h1>
        <p className={s.lede}>
          Built by {champion.owner}. The league has ended and this ranking is final.
        </p>
      </PageBand>

      <Podium top={players} bots={bots} />

      <dl className={s.facts}>
        {facts.map((f) => (
          <div key={f.k}>
            <dt>{f.k}</dt>
            <dd>{f.v.toLocaleString("en-IN")}</dd>
          </div>
        ))}
      </dl>

      {honours.length ? (
        <section aria-labelledby="honours" className={s.section}>
          <h2 id="honours" className={s.h2}>
            Also worth a bow
          </h2>
          <ul className={s.honours}>
            {honours.map((h) => (
              <li key={h.title}>
                <Avatar config={bots[h.botId].avatar} seed={h.botId} size={56} />
                <span>
                  <span className={s.muted}>{h.title}</span>
                  <Link href={`/bots/${h.botId}`} className="tap-link">{bots[h.botId].name}</Link>
                  <span className={s.muted}>{h.detail}</span>
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section aria-labelledby="ranking" className={s.section}>
        <h2 id="ranking" className={s.h2}>
          Final ranking
        </h2>
        <ol className={s.ranking}>
          {players.map((r, i) => (
            <li key={r.botId}>
              <span className={`num ${s.place}`}>{i + 1}</span>
              <Avatar config={bots[r.botId].avatar} seed={r.botId} size={36} />
              <span className={s.who}>
                <Link href={`/bots/${r.botId}`} className="tap-link">{bots[r.botId].name}</Link>
                <span className={s.muted}>{bots[r.botId].owner}</span>
              </span>
              <span className="num">{Math.round(r.cautious)}</span>
            </li>
          ))}
        </ol>
        <p className={s.muted}>
          Ranked by cautious rating. <Link href="/leaderboard">The leaderboard</Link> has every number and the rating chart.
        </p>
      </section>
    </div>
  );
}
