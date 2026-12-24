"use client";

import { PageBand } from "@/components/ui/PageBand";
import { useState, useTransition } from "react";
import Link from "next/link";
import type { League, LogEntry, Player, WorkerInfo } from "@/lib/server/types";
import type { LeagueMeta, Match } from "@/lib/types";
import { Avatar } from "@/components/avatar/Avatar";
import { Button, Segmented, Switch, uiStyles } from "@/components/ui";
import { LeagueClock } from "@/features/league/LeagueClock";
import { formatDateTime } from "@/lib/format";
import { HOUSE_BOTS } from "@/lib/poker/roster";
import { cancelOpenRound, clearResults, endLeague, playOneRound, reopenLeague, retryChecks, setInPool, setRoundMinutes, setUploadsOpen, startMatches, stopMatches, type AdminResult } from "@/app/admin/actions";
import { ROUND_MINUTES } from "./options";
import s from "./admin.module.css";

const STATE = { running: "Matches are running", stopped: "Matches are stopped", ended: "The league has ended" };

export type AdminWork = { workers: (WorkerInfo & { online: boolean; upToDate: boolean })[]; tables: { left: number; of: number }; checks: number; failed: { id: string; error: string }[] };

/** What an organiser should act on, worst first. */
function warnings({ workers, tables, checks, failed }: AdminWork): string[] {
  const out: string[] = [];
  const work = tables.left + checks;
  const ready = workers.filter((w) => w.online && w.upToDate);
  if (work && !ready.length) out.push(workers.length ? "The match computer is offline. Uploads and tables wait until it is back." : "No match computer has ever connected. Uploads and tables wait until one is started.");
  for (const w of workers) if (w.online && !w.upToDate) out.push(`${w.id} runs another version of the league engine, so it gets no work. Update it.`);
  if (failed.length) out.push(`${failed.length} upload ${failed.length === 1 ? "check" : "checks"} could not run. Latest problem: ${failed[0].error}`);
  return out;
}

type Props = { work: AdminWork; league: League; players: Player[]; matches: Match[]; log: LogEntry[]; meta: LeagueMeta; storage: string };

export function AdminPanel({ league, players, matches, log, meta, storage, work }: Props) {
  const botName = (id: string) => HOUSE_BOTS.find((b) => b.id === id)?.name ?? players.find((p) => p.id === id)?.botName ?? id;
  const problems = warnings(work);
  const playing = players.filter((p) => p.inPool && p.activeVersion).length;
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
      <PageBand className={s.head} tone="lilac">
        <h1 className={s.title}>Admin</h1>
        <p className={s.muted}>Results and players are saved in {storage}.</p>
      </PageBand>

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
          {league.openRound !== null ? (
            <Button size="lg" icon="close" disabled={busy} onClick={() => run(cancelOpenRound)}>
              Cancel round {league.openRound}
            </Button>
          ) : league.state !== "ended" ? (
            <Button size="lg" icon="step" disabled={busy} onClick={() => run(playOneRound)}>
              Play one round now
            </Button>
          ) : null}
        </div>
        <p role="status" className={s.result} data-bad={result && !result.ok ? true : undefined}>
          {busy ? "Working…" : result?.message}
        </p>
      </section>

      {problems.length ? (
        <ul className={s.warnings} aria-label="Needs attention">
          {problems.map((p) => (
            <li key={p}>{p}</li>
          ))}
          {work.failed.length ? (
            <li>
              <Button size="sm" disabled={busy} onClick={() => run(retryChecks)}>
                Try the checks again
              </Button>
            </li>
          ) : null}
        </ul>
      ) : null}

      <dl className={s.stats}>
        <div>
          <dt>Rounds played</dt>
          <dd>{league.openRound === null ? league.round : league.round - 1}</dd>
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
          <dt>Players’ bots playing</dt>
          <dd>{playing || "None yet. Rounds start with the first one"}</dd>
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
                    <th scope="col">Playing</th>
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
                      <td>{p.activeVersion ? `Version ${p.activeVersion}` : "No bot yet"}</td>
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

          <section aria-labelledby="uploads-title" className={s.block}>
            <h2 id="uploads-title" className={s.h2}>
              Uploads
            </h2>
            <Switch label="Players can upload new versions" checked={league.uploadsOpen} onChange={(v) => run(() => setUploadsOpen(v))} />
            <p className={s.muted}>{work.checks ? `${work.checks} waiting for a check.` : "No upload is waiting."}</p>
          </section>

          <section aria-labelledby="worker-title" className={s.block}>
            <h2 id="worker-title" className={s.h2}>
              Match computer
            </h2>
            {work.tables.of ? (
              <p>
                Round {league.openRound}: {work.tables.of - work.tables.left} of {work.tables.of} tables done.
              </p>
            ) : null}
            {work.workers.length ? (
              <ul className={s.list}>
                {work.workers.map((w) => (
                  <li key={w.id}>
                    {w.id}
                    <span className={s.muted}>{!w.online ? `Offline since ${formatDateTime(w.seenAt)}` : !w.upToDate ? "Needs an update" : w.jobId ? "Working" : "Ready"}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className={s.muted}>None connected. It checks uploads and plays the players’ tables; deploy/SETUP.md says how to start one.</p>
            )}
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
              <p className={s.muted}>No matches yet.</p>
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
              <strong>End the league.</strong> Stops matches and makes the current leaderboard final. For a fair finish, first close uploads and let the bots play on for a day or so, so luck evens out. You can reopen the league.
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
