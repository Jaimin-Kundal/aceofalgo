"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import type { League, LogEntry, Player } from "@/lib/server/types";
import type { LeagueMeta, Match } from "@/lib/types";
import { Avatar } from "@/components/avatar/Avatar";
import { Button, Segmented, Switch, uiStyles } from "@/components/ui";
import { LeagueClock } from "@/features/league/LeagueClock";
import { formatDateTime } from "@/lib/format";
import { ALL_BOTS } from "@/lib/poker/roster";
import { clearResults, endLeague, playOneRound, reopenLeague, setInPool, setRoundMinutes, startMatches, stopMatches, type AdminResult } from "@/app/admin/actions";
import { ROUND_MINUTES } from "./options";
import s from "./admin.module.css";

const STATE = { running: "Matches are running", stopped: "Matches are stopped", ended: "The league has ended" };
const botName = (id: string) => ALL_BOTS.find((b) => b.id === id)?.name ?? id;

type Props = { league: League; players: Player[]; matches: Match[]; log: LogEntry[]; meta: LeagueMeta; storage: string };

export function AdminPanel({ league, players, matches, log, meta, storage }: Props) {
  const [busy, start] = useTransition();
  const [result, setResult] = useState<AdminResult | null>(null);
  const [confirmEnd, setConfirmEnd] = useState(false);
  const [clearText, setClearText] = useState("");
  const [q, setQ] = useState("");

  const run = (action: () => Promise<AdminResult>, after?: () => void) =>
    start(async () => {
      setResult(null);
      const r = await action().catch(() => ({ ok: false, message: "Could not reach the server. Nothing was changed; try again." }));
      setResult(r);
      if (r.ok) after?.();
    });

  const needle = q.trim().toLowerCase();
  const shown = players.filter((p) => !needle || [p.name, p.botName, p.email].some((v) => v.toLowerCase().includes(needle)));

  return (
    <div className="wrap">
      <header className={s.head}>
        <h1 className={s.title}>Admin</h1>
        <p className={s.muted}>Results and players are saved in {storage}.</p>
      </header>

      <section className={s.control} data-state={league.state} aria-labelledby="state-title">
        <div className={s.state}>
          <h2 id="state-title" className={s.stateTitle}>
            {STATE[league.state]}
          </h2>
          <p>{league.state === "running" ? <LeagueClock meta={meta} /> : league.state === "stopped" ? "No new rounds start until you press Start." : "The leaderboard is final."}</p>
        </div>
        <div className={s.buttons}>
          {league.state === "running" ? (
            <Button variant="primary" size="lg" icon="pause" disabled={busy} onClick={() => run(stopMatches)}>
              Stop matches
            </Button>
          ) : league.state === "stopped" ? (
            <Button variant="primary" size="lg" icon="play" disabled={busy} onClick={() => run(startMatches)}>
              Start matches
            </Button>
          ) : (
            <Button variant="primary" size="lg" disabled={busy} onClick={() => run(reopenLeague)}>
              Reopen the league
            </Button>
          )}
          {league.state !== "ended" ? (
            <Button size="lg" icon="step" disabled={busy} onClick={() => run(playOneRound)}>
              Play one round now
            </Button>
          ) : null}
        </div>
        <p role="status" className={s.result} data-bad={result && !result.ok ? true : undefined}>
          {busy ? "Working…" : result?.message}
        </p>
      </section>

      <dl className={s.stats}>
        <div>
          <dt>Rounds played</dt>
          <dd>{league.round}</dd>
        </div>
        <div>
          <dt>Last round</dt>
          <dd>{league.lastRoundAt ? formatDateTime(league.lastRoundAt) : "None yet"}</dd>
        </div>
        <div>
          <dt>Players in the pool</dt>
          <dd>
            {players.filter((p) => p.inPool).length} of {players.length}
          </dd>
        </div>
        <div>
          <dt>Built-in bots playing</dt>
          <dd>{ALL_BOTS.length}</dd>
        </div>
      </dl>

      <div className={s.grid}>
        <section aria-labelledby="players-title" className={s.block}>
          <div className={s.blockHead}>
            <h2 id="players-title" className={s.h2}>
              Players
            </h2>
            <label className={s.search}>
              <span className="visually-hidden">Find a player</span>
              <input className={uiStyles.input} type="search" placeholder="Find by name, bot or mail" value={q} onChange={(e) => setQ(e.target.value)} />
            </label>
          </div>
          {shown.length ? (
            <div className={s.scroll} data-lenis-prevent>
              <table className={s.table}>
                <thead>
                  <tr>
                    <th scope="col">Bot</th>
                    <th scope="col">Player</th>
                    <th scope="col">Registered</th>
                    <th scope="col">In the pool</th>
                  </tr>
                </thead>
                <tbody>
                  {shown.map((p) => (
                    <tr key={p.id}>
                      <th scope="row">
                        <span className={s.who}>
                          <Avatar config={p.avatar} seed={p.id} size={36} />
                          {p.botName}
                        </span>
                      </th>
                      <td>
                        {p.name}
                        <span className={s.mail}>{p.email}</span>
                      </td>
                      <td>{formatDateTime(p.createdAt)}</td>
                      <td>
                        <Switch hideLabel label={`${p.botName} in the pool`} checked={p.inPool} onChange={(v) => run(() => setInPool(p.id, v))} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className={s.muted}>{players.length ? `No player matches “${q}”.` : "Nobody has registered yet. Share the site and they will appear here."}</p>
          )}
        </section>

        <div className={s.aside}>
          <section aria-labelledby="pace-title" className={s.block}>
            <h2 id="pace-title" className={s.h2}>
              Minutes between rounds
            </h2>
            <Segmented label="Minutes between rounds" value={String(league.roundMinutes)} onChange={(v) => run(() => setRoundMinutes(Number(v)))} options={ROUND_MINUTES.map((m) => ({ value: String(m), label: String(m) }))} />
          </section>

          <section aria-labelledby="recent-title" className={s.block}>
            <h2 id="recent-title" className={s.h2}>
              Latest matches
            </h2>
            {matches.length ? (
              <ul className={s.list}>
                {matches.map((m) => (
                  <li key={m.id}>
                    <Link href={`/history/${m.id}`}>
                      Round {m.round}, table {m.table}
                    </Link>
                    <span className={s.muted}>won by {botName(m.seats.find((x) => x.place === 1)!.botId)}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className={s.muted}>No live matches yet. The site shows sample results until the first round.</p>
            )}
          </section>

          <section aria-labelledby="log-title" className={s.block}>
            <h2 id="log-title" className={s.h2}>
              Activity
            </h2>
            {log.length ? (
              <ul className={s.list}>
                {log.map((l, i) => (
                  <li key={l.at + i}>
                    {l.text}
                    <span className={s.muted}>
                      {formatDateTime(l.at)} · {l.who}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className={s.muted}>Nothing yet.</p>
            )}
          </section>
        </div>
      </div>

      <section aria-labelledby="end-title" className={`${s.block} ${s.finish}`}>
        <h2 id="end-title" className={s.h2}>
          Finish the league
        </h2>
        {league.state !== "ended" ? (
          <div className={s.row}>
            <p>
              <strong>End the league.</strong> Stops matches and makes the current leaderboard final. You can reopen it.
            </p>
            {confirmEnd ? (
              <span className={s.buttons}>
                <Button variant="primary" disabled={busy} onClick={() => run(endLeague, () => setConfirmEnd(false))}>
                  Yes, end it
                </Button>
                <Button onClick={() => setConfirmEnd(false)}>Keep playing</Button>
              </span>
            ) : (
              <Button onClick={() => setConfirmEnd(true)}>End the league</Button>
            )}
          </div>
        ) : null}
        <form
          className={s.row}
          onSubmit={(e) => {
            e.preventDefault();
            run(() => clearResults(clearText), () => setClearText(""));
          }}
        >
          <p>
            <strong>Clear all results.</strong> Deletes every live match and rating for good and starts again from round 1. Players and avatars stay.
          </p>
          <span className={s.buttons}>
            <label>
              <span className="visually-hidden">Type CLEAR to confirm</span>
              <input className={uiStyles.input} value={clearText} onChange={(e) => setClearText(e.target.value)} placeholder="Type CLEAR" autoComplete="off" />
            </label>
            <Button type="submit" icon="trash" disabled={busy || clearText !== "CLEAR"}>
              Clear results
            </Button>
          </span>
        </form>
      </section>
    </div>
  );
}
