import Link from "next/link";
import { event } from "@/config/event";
import type { Bot, Match, Rating } from "@/lib/types";
import { Icon } from "@/components/icons/Icon";
import { LinkButton } from "@/components/ui";
import { RegisterButton } from "@/components/nav/RegisterButton";
import { Avatar } from "@/components/avatar/Avatar";
import { Reveal } from "./Reveal";
import s from "./landing.module.css";

const R = event.rules;

const RULE_ROWS = [
  { fig: `${R.maxFileMb} MB`, k: "Your bot is one file", v: `${R.submission} ${R.language}: ${R.libraries.charAt(0).toLowerCase()}${R.libraries.slice(1)}; nothing else is installed.` },
  { fig: `${R.actMs} ms`, k: "Time per decision", v: `${R.resetMs / 1000} s for reset(). ${R.strikeRule}` },
  { fig: `${R.startingStack} chips`, k: "A fresh stack every hand", v: `${R.seats} seats, blinds ${R.smallBlind} and ${R.bigBlind}. ${R.stackResets}.` },
  { fig: `${R.handsPerMatch} hands`, k: "In every match", v: `${R.dealsPerMatch} deals × ${R.sessionsPerMatch} sessions, counted in big blinds won. Ladder order: cautious Elo rating.` },
  { fig: `${R.roundMinutes} min`, k: "Between rounds while the league runs", v: `${R.pool}. ${R.champion}` },
  { fig: "1 core", k: "The same computer for everyone", v: `${R.hardware}.` },
];

export function RulesAtAGlance() {
  return (
    <Reveal as="section" className={`pop ${s.rules}`} aria-labelledby="rules-title">
      <div className="wrap">
        <h2 id="rules-title" className={s.h2}>
          Rules at a glance
        </h2>
        <table className={s.rulesTable}>
          <tbody>
            {RULE_ROWS.map((r) => (
              <tr key={r.k} data-reveal>
                <td className={s.rulesFig}>{r.fig}</td>
                <th scope="row">{r.k}</th>
                <td>{r.v}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className={s.rulesMore}>
          <Link href="/rules">Full rules</Link>
        </p>
      </div>
    </Reveal>
  );
}

function placeLabel(p: number) {
  return ["1st", "2nd", "3rd", "4th", "5th", "6th"][p - 1] ?? `${p}th`;
}

export function LadderPreview({ ratings, matches, bots }: { ratings: Rating[]; matches: Match[]; bots: Record<string, Bot> }) {
  const top = ratings.filter((r) => !bots[r.botId]?.isHouse).slice(0, 5);
  return (
    <Reveal as="section" className={`night ${s.ladder}`} aria-labelledby="ladder-title">
      <div className="wrap">
        <div className={s.ladderHead}>
          <h2 id="ladder-title" className={s.h2}>
            The ladder right now
          </h2>
        </div>
        <div className={s.ladderGrid}>
          <div>
            <h3 className={s.h3}>Top 5</h3>
            <ol className={s.topList}>
              {top.map((r, i) => {
                const b = bots[r.botId];
                return (
                  <li key={r.botId} data-reveal>
                    <span className={s.topRank}>{i + 1}</span>
                    <Avatar config={b.avatar} seed={b.id} size={36} />
                    <span className={s.topWho}>
                      <Link href={`/bots/${b.id}`} className="tap-link">{b.name}</Link>
                      <span>{b.owner}</span>
                    </span>
                    <span className={`num ${s.topRating}`}>{Math.round(r.cautious)}</span>
                  </li>
                );
              })}
            </ol>
          </div>
          <div>
            <h3 className={s.h3}>Latest matches</h3>
            <ul className={s.matchList}>
              {matches.map((m) => {
                const winner = m.seats.find((x) => x.place === 1)!;
                return (
                  <li key={m.id} data-reveal>
                    <Link href={`/history/${m.id}`} className={s.matchLink}>
                      <span className={s.matchMeta}>
                        Round {m.round} · table {m.table}
                      </span>
                      <span className={s.matchWinner}>
                        {bots[winner.botId].name} <span className="num">+{winner.bbWon} bb</span>
                      </span>
                      <span className={s.matchPlaces}>
                        {[...m.seats]
                          .sort((a, b) => a.place - b.place)
                          .slice(1)
                          .map((x) => `${placeLabel(x.place)} ${bots[x.botId].name}`)
                          .join(" · ")}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
        <div className={s.ladderActions}>
          <LinkButton href="/leaderboard" arrow>
            Full leaderboard
          </LinkButton>
          <LinkButton href="/history" variant="quiet">
            Every match
          </LinkButton>
        </div>
      </div>
    </Reveal>
  );
}

export function Closing({ fan }: { fan: React.ReactNode }) {
  return (
    <Reveal as="section" className={`pop ${s.closing}`} data-tone="sun" aria-labelledby="register-title" id="register">
      {fan}
      <div className={`wrap ${s.closingInner}`}>
        <h2 id="register-title" className={s.closingTitle}>
          The cards are dealt.
        </h2>
        <div className={s.closingBody}>
          <p>
            <strong>{event.entry.rule}.</strong> Sign in with your @{event.mailDomain} account, build your avatar and join the pool. {event.entry.eligibility}.
          </p>
          <div className={s.closingActions}>
            <RegisterButton size="lg" />
            <LinkButton href="/learn" size="lg">
              Start the first lesson
            </LinkButton>
          </div>
        </div>
      </div>
    </Reveal>
  );
}
