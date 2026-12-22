"use client";

import { useEffect, useMemo, useRef } from "react";
import Link from "next/link";
import type { Bot, Hand } from "@/lib/types";
import { PokerTable } from "@/components/table/PokerTable";
import { Button, LinkButton, SampleTag, Tag } from "@/components/ui";
import { CopyButton } from "@/components/code/CopyButton";
import { Icon } from "@/components/icons/Icon";
import { handHistoryText, handLog } from "@/lib/poker/replay";
import { usePlayback, frameForAction } from "@/features/table/usePlayback";
import { seatInfo } from "@/features/table/seatInfo";
import { SPEED_MS } from "@/lib/settings";
import { useSettings } from "@/components/settings/SettingsProvider";
import s from "./history.module.css";

type Props = {
  hand: Hand;
  seatBots: (Bot | undefined)[];
  title: string;
  matchTitle: string;
  matchHref: string;
  total: number;
  sample: boolean;
};

/** Replay one hand: all cards shown, action by action, with a slider and arrow keys. */
export function HandReplay({ hand, seatBots, title, matchTitle, matchHref, total, sample }: Props) {
  const { settings } = useSettings();
  const pb = usePlayback(hand, { stepMs: Math.max(SPEED_MS[settings.arenaSpeed], 300) });
  const nameOf = (seat: number) => seatBots[seat]?.name ?? `Seat ${seat + 1}`;
  const log = useMemo(() => handLog(hand, nameOf), [hand]); // eslint-disable-line react-hooks/exhaustive-deps
  const text = useMemo(() => handHistoryText(hand, `${title} · ${matchTitle}`, nameOf), [hand, title, matchTitle]); // eslint-disable-line react-hooks/exhaustive-deps
  const frame = pb.frame;
  const currentAction = frame?.actionIndex ?? -1;
  const logRef = useRef<HTMLOListElement>(null);

  // Left and right arrow keys step through the hand.
  const ref = useRef(pb);
  ref.current = pb;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t.closest("input:not([type=range]), select, textarea") || e.metaKey || e.ctrlKey) return;
      if (t instanceof HTMLInputElement && t.type === "range") return; // the slider handles its own arrows
      if (e.key === "ArrowRight") {
        e.preventDefault();
        ref.current.pause();
        ref.current.step();
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        ref.current.pause();
        ref.current.back();
      } else if (e.key === "Home") {
        ref.current.toStart();
      } else if (e.key === "End") {
        ref.current.toEnd();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    // Scroll the log only: scrollIntoView would also move the page.
    const list = logRef.current;
    const line = list?.querySelector("[data-current]")?.getBoundingClientRect();
    if (!list || !line) return;
    const box = list.getBoundingClientRect();
    if (line.top < box.top) list.scrollTop -= box.top - line.top;
    else if (line.bottom > box.bottom) list.scrollTop += line.bottom - box.bottom;
  }, [currentAction]);

  const prev = hand.index > 1 ? `${matchHref}/hand/${hand.index - 1}` : null;
  const next = hand.index < total ? `${matchHref}/hand/${hand.index + 1}` : null;

  return (
    <div className="wrap">
      <nav className={s.crumbs} aria-label="Breadcrumb">
        <Link href="/history">History</Link>
        <Icon name="next" size={14} />
        <Link href={matchHref}>{matchTitle}</Link>
        <Icon name="next" size={14} />
        <span aria-current="page">{title}</span>
      </nav>
      <header className={s.handHead}>
        <h1 className={s.title}>{title}</h1>
        <span className={s.lede}>
          Session {hand.session} · button: {nameOf(hand.button)}
        </span>
        {sample ? <SampleTag>Sample match</SampleTag> : hand.matchId.startsWith("ex-") ? <Tag accent>Exhibition</Tag> : <SampleTag>Built-in bots</SampleTag>}
      </header>

      <div className={s.replay}>
        <div className={s.replayTable}>
          {frame ? (
            <PokerTable handKey={`${hand.matchId}-${hand.index}`} frame={frame} holeCards={hand.holeCards} seats={seatBots.map(seatInfo)} reveal label={`${title}, replay`} />
          ) : null}
          <div className={s.transport}>
            <Button icon="first" iconOnly aria-label="First action" onClick={() => (pb.pause(), pb.toStart())} />
            <Button icon="prev" iconOnly aria-label="Previous action" onClick={() => (pb.pause(), pb.back())} />
            {pb.playing ? (
              <Button variant="primary" icon="pause" onClick={pb.pause}>
                Pause
              </Button>
            ) : (
              <Button variant="primary" icon="play" onClick={pb.play}>
                Play
              </Button>
            )}
            <Button icon="next" iconOnly aria-label="Next action" onClick={() => (pb.pause(), pb.step())} />
            <Button icon="last" iconOnly aria-label="Last action" onClick={() => (pb.pause(), pb.toEnd())} />
          </div>
          <label className={s.slider}>
            <span className="visually-hidden">Position in the hand</span>
            <input
              type="range"
              min={0}
              max={pb.last}
              value={pb.index}
              onChange={(e) => {
                pb.pause();
                pb.jump(Number(e.target.value));
              }}
              aria-valuetext={`Step ${pb.index + 1} of ${pb.last + 1}`}
            />
            <span className="num">
              {pb.index + 1}/{pb.last + 1}
            </span>
          </label>
        </div>

        <section className={s.replayLog} aria-labelledby="hlog-title">
          <div className={s.replayLogHead}>
            <h2 id="hlog-title" className={s.boxTitle}>
              Hand history
            </h2>
            <CopyButton text={text} label="Copy hand history" />
          </div>
          <ol ref={logRef} className={s.log} data-lenis-prevent>
            {log.map((l) => {
              const isCurrent = l.kind === "action" ? l.actionIndex === currentAction : l.kind === "result" ? frame?.done : false;
              const future = l.kind === "result" ? !frame?.done : l.actionIndex > currentAction;
              return (
                <li key={l.key} data-kind={l.kind} data-current={isCurrent || undefined} data-future={future || undefined}>
                  <button type="button" onClick={() => (pb.pause(), pb.jump(l.kind === "result" ? pb.last : frameForAction(pb.frames, Math.max(l.actionIndex, 1))))}>
                    {l.text}
                  </button>
                </li>
              );
            })}
          </ol>
          <p className={s.keysHint}>
            <kbd>←</kbd> <kbd>→</kbd> step through the hand. Share this page’s link to show anyone this exact hand.
          </p>
        </section>
      </div>

      <nav className={s.handPager} aria-label="Other hands">
        {prev ? (
          <LinkButton href={prev}>
            <Icon name="prev" size={18} /> Hand {hand.index - 1}
          </LinkButton>
        ) : (
          <span />
        )}
        <LinkButton href={matchHref} variant="quiet">
          All hands
        </LinkButton>
        {next ? (
          <LinkButton href={next} arrow>
            Hand {hand.index + 1}
          </LinkButton>
        ) : (
          <span />
        )}
      </nav>
    </div>
  );
}
