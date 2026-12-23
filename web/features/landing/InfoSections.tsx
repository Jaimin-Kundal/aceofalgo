import Link from "next/link";
import { event } from "@/config/event";
import type { Bot, Match, Rating } from "@/lib/types";
import { Icon } from "@/components/icons/Icon";
import { LinkButton, SampleTag } from "@/components/ui";
import { RegisterButton } from "@/components/nav/RegisterButton";
import { Avatar } from "@/components/avatar/Avatar";
import { Reveal } from "./Reveal";
import s from "./landing.module.css";

const R = event.rules;

const RULE_ROWS = [
  { k: "Language", v: `${R.language}. ${R.libraries}; nothing else is installed.` },
  { k: "Time per move", v: `${R.actMs} ms per decision, ${R.resetMs / 1000} s for reset(). ${R.strikeRule}` },
  { k: "Table size", v: `${R.seats} seats, blinds ${R.smallBlind} and ${R.bigBlind}. ${R.stackResets}.` },
  { k: "Scoring", v: `${R.dealsPerMatch} deals × ${R.sessionsPerMatch} sessions = ${R.handsPerMatch} hands a match, counted in big blinds won. Ladder order: cautious Elo rating.` },
  { k: "Pool", v: `${R.pool}. ${R.champion}` },
  { k: "Fair play", v: `${R.hardware}. ${R.submission}` },
  { k: "Money", v: R.money },
];

export function RulesAtAGlance() {
  return (
    <Reveal as="section" className={s.rules} aria-labelledby="rules-title">
      <div className="wrap">
        <h2 id="rules-title" className={s.h2}>
          Rules at a glance
        </h2>
        <table className={s.rulesTable}>
          <tbody>
            {RULE_ROWS.map((r) => (
              <tr key={r.k} data-reveal>
                <th scope="row">{r.k}</th>
                <td>{r.v}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className={s.rulesMore}>
          <Link href="/learn/rules-and-submission">Full rules and the submission checklist</Link>
        </p>
      </div>
    </Reveal>
  );
}

function placeLabel(p: number) {
  return ["1st", "2nd", "3rd", "4th", "5th", "6th"][p - 1] ?? `${p}th`;
}

export function LadderPreview({ ratings, matches, bots, sample }: { sample: boolean; ratings: Rating[]; matches: Match[]; bots: Record<string, Bot> }) {
  const playersRated = ratings.some((r) => bots[r.botId]?.isPlayer);
  const top = ratings.filter((r) => !bots[r.botId]?.isHouse).slice(0, 5);
  return (
    <Reveal as="section" className={`night ${s.ladder}`} aria-labelledby="ladder-title">
      <div className="wrap">
        <div className={s.ladderHead}>
          <h2 id="ladder-title" className={s.h2}>
            The ladder right now
          </h2>
          {sample || !playersRated ? <SampleTag>{sample ? "Sample results from demo bots" : "Played live by the built-in bots"}</SampleTag> : null}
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
    <Reveal as="section" className={`night ${s.closing}`} aria-labelledby="register-title" id="register">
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
            <LinkButton href="/arena" size="lg">
              Open the Arena
            </LinkButton>
          </div>
          <p className={s.closingFree}>Free entry. Chips are points only.</p>
        </div>
      </div>
    </Reveal>
  );
}
