"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { BotVersion, Notice, PlayerReport } from "@/lib/server/types";
import { event } from "@/config/event";
import { Icon } from "@/components/icons/Icon";
import { Button, btnClass, LinkButton, Tag } from "@/components/ui";
import { refreshMe } from "@/components/nav/useMe";
import { formatDateTime, ordinal, signed } from "@/lib/format";
import { playVersion, readMessages, uploadVersion, type SaveResult } from "@/app/me/actions";
import s from "./bot.module.css";

type Props = {
  versions: BotVersion[];
  active: number | null;
  /** Why uploads are off for this player, or null. */
  closed: string | null;
  nextUploadAt: string | null;
  notices: Notice[];
  reports: PlayerReport[];
};

const LOST = { ok: false, message: "Could not reach the server. Nothing was changed; try again." };

function outcome(v: BotVersion): string {
  if (v.status === "waiting") return "Waiting for its check";
  if (v.status === "checking") return "Being checked: one full match against the house bots";
  const r = v.report;
  if (v.status === "rejected") return "Did not pass";
  return r?.slowestMs === undefined ? "Passed" : `Passed with ${r.strikes} ${r.strikes === 1 ? "strike" : "strikes"}. Slowest decision ${Math.round(r.slowestMs)} of ${event.rules.actMs} ms${r.bbPer100 === undefined ? "" : `, ${signed(r.bbPer100)} bb/100 against the house`}`;
}

/** Uploading bot.py, its versions, messages from the league and how the last matches went. */
export function BotPanel({ versions, active, closed, nextUploadAt, notices, reports }: Props) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [over, setOver] = useState(false);
  const [result, setResult] = useState<SaveResult | null>(null);
  const [busy, start] = useTransition();
  const [now, setNow] = useState<number | null>(null);
  const newest = versions[0];
  const pending = newest?.status === "waiting" || newest?.status === "checking";
  // "Its check starts in a moment" is old news once the check is over.
  const checked = newest?.checkedAt;
  useEffect(() => setResult(null), [checked]);
  const unread = notices.some((n) => !n.read);
  const minutes = now !== null && nextUploadAt ? Math.ceil((Date.parse(nextUploadAt) - now) / 60_000) : 0;

  useEffect(() => {
    setNow(Date.now());
    const t = window.setInterval(() => setNow(Date.now()), 15_000);
    return () => window.clearInterval(t);
  }, []);
  // The check runs elsewhere: look for its answer until it is in.
  useEffect(() => {
    if (!pending) return;
    const t = window.setInterval(() => !document.hidden && router.refresh(), 4000);
    return () => window.clearInterval(t);
  }, [pending, router]);
  useEffect(() => {
    if (unread) readMessages().then(refreshMe, () => {});
  }, [unread]);

  const run = (action: () => Promise<SaveResult>, after?: () => void) =>
    start(async () => {
      setResult(null);
      const r = await action().catch(() => LOST);
      setResult(r);
      if (r.ok) after?.();
      router.refresh();
    });
  const choose = (f: File | null | undefined) => {
    setFile(f ?? null);
    setResult(null);
  };
  const upload = () => {
    if (!file) return;
    const form = new FormData();
    form.set("bot", file);
    run(
      () => uploadVersion(form),
      () => {
        setFile(null);
        if (input.current) input.current.value = "";
      },
    );
  };

  return (
    <div className={s.panel}>
      {notices.length ? (
        <section aria-labelledby="messages-title" className={s.section}>
          <h2 id="messages-title" className={s.h2}>
            Messages
          </h2>
          <ul className={s.notices}>
            {notices.map((n) => (
              <li key={n.id} data-tone={n.tone}>
                <Icon name={n.tone === "good" ? "check" : n.tone === "bad" ? "close" : "info"} size={18} />
                <span>{n.text}</span>
                <span className={s.muted}>{formatDateTime(n.at)}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section aria-labelledby="upload-title" className={s.section}>
        <h2 id="upload-title" className={s.h2}>
          {versions.length ? "Upload a new version" : "Upload your bot"}
        </h2>
        {closed ? (
          <p>{closed}</p>
        ) : (
          <>
            <div
              className={s.drop}
              data-over={over || undefined}
              onDragOver={(e) => {
                e.preventDefault();
                setOver(true);
              }}
              onDragLeave={() => setOver(false)}
              onDrop={(e) => {
                e.preventDefault();
                setOver(false);
                choose(e.dataTransfer.files[0]);
              }}
            >
              <p className={s.fileName}>{file ? file.name : "Drop your bot.py here"}</p>
              <p className={s.muted}>{file ? `${Math.max(1, Math.round(file.size / 1024))} KB` : `One Python file, at most ${event.rules.maxFileMb} MB. It plays a trial match before it joins the league.`}</p>
              <div className={s.buttons}>
                <label className={btnClass(file ? "secondary" : "primary", "md", s.choose)}>
                  {file ? "Choose another file" : "Choose a file"}
                  <input ref={input} type="file" accept=".py,text/x-python" className="visually-hidden" onChange={(e) => choose(e.target.files?.[0])} />
                </label>
                {file ? (
                  <Button variant="primary" disabled={busy || minutes > 0} onClick={upload}>
                    {busy ? "Uploading" : minutes > 0 ? `Upload in ${minutes} min` : "Upload"}
                  </Button>
                ) : null}
              </div>
            </div>
            <p className={s.help}>
              {event.starterKitUrl ? (
                <a href={event.starterKitUrl} download>
                  Download the starter kit
                </a>
              ) : null}
              <Link href="/learn/your-first-bot">Write your first bot</Link>
              <Link href="/learn/rules-and-submission">Rules</Link>
            </p>
          </>
        )}
        <p role="status" className={s.result} data-bad={result && !result.ok ? true : undefined}>
          {result?.message}
        </p>
      </section>

      {versions.length ? (
        <section aria-labelledby="versions-title" className={s.section}>
          <h2 id="versions-title" className={s.h2}>
            Versions
          </h2>
          <ul className={s.versions}>
            {versions.slice(0, 10).map((v) => (
              <li key={v.id}>
                <div className={s.versionHead}>
                  <strong>Version {v.number}</strong>
                  {v.number === active ? <Tag accent>Playing</Tag> : null}
                  <span className={s.muted}>{formatDateTime(v.createdAt)}</span>
                  {v.status === "passed" && v.number !== active && v.hasFile && !closed ? (
                    <Button size="sm" disabled={busy} onClick={() => run(() => playVersion(v.number))}>
                      Play this version
                    </Button>
                  ) : null}
                </div>
                <p data-status={v.status}>{outcome(v)}</p>
                {v.report?.problems.length ? (
                  <ul className={s.problems}>
                    {v.report.problems.map((p, i) => (
                      <li key={i}>
                        {p.line ? `Line ${p.line}: ` : ""}
                        {p.text}
                      </li>
                    ))}
                  </ul>
                ) : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {reports.length ? (
        <section aria-labelledby="matches-title" className={s.section}>
          <h2 id="matches-title" className={s.h2}>
            Your last matches
          </h2>
          <ul className={s.versions}>
            {reports.map((r) => (
              <li key={r.id}>
                <div className={s.versionHead}>
                  <strong>{ordinal(r.place)}</strong>
                  <Link href={`/history/${r.matchId}`}>
                    Round {r.round}, table {r.table}
                  </Link>
                  <span className={`num ${s.bb}`}>{signed(r.bb)} bb</span>
                  <span className={s.muted}>
                    Version {r.version} · {formatDateTime(r.playedAt)}
                  </span>
                </div>
                <p data-status={r.outAt !== null ? "rejected" : undefined}>
                  {r.outAt !== null ? `Folded from hand ${r.outAt} on: ` : ""}
                  {r.strikes} {r.strikes === 1 ? "strike" : "strikes"} in {r.decisions} decisions, slowest {Math.round(r.slowestMs)} ms
                </p>
                {r.errors.length ? (
                  <details className={s.details}>
                    <summary>What went wrong</summary>
                    <ul className={s.problems}>
                      {r.errors.map((e, i) => (
                        <li key={i}>
                          Hand {e.hand}: {e.error}
                        </li>
                      ))}
                    </ul>
                  </details>
                ) : null}
              </li>
            ))}
          </ul>
        </section>
      ) : versions.some((v) => v.status === "passed") ? (
        <p className={s.muted}>Your matches and any errors appear here after the next round.</p>
      ) : null}
      {active ? null : versions.length ? null : (
        <p>
          <LinkButton href="/arena" arrow>
            Watch some bots play first
          </LinkButton>
        </p>
      )}
    </div>
  );
}
