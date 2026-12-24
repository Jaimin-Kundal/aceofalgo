"use client";

import { useEffect, useRef, useState } from "react";
import { Card, FlipCard } from "@/components/cards/Card";
import { ChipStack, DealerButton } from "./Chips";
import { Avatar } from "@/components/avatar/Avatar";
import type { AvatarConfig } from "@/lib/avatar";
import { Icon } from "@/components/icons/Icon";
import { bubbleText } from "@/lib/poker/replay";
import type { TableFrame } from "@/lib/poker/replay";
import { cardSpoken } from "@/lib/poker/cards";
import { useSettings } from "@/components/settings/SettingsProvider";
import { playSound } from "@/lib/sound";
import { event } from "@/config/event";
import s from "./table.module.css";

export type SeatInfo = { name: string; owner?: string; icon: string; isHouse?: boolean; /** Draws the bot's mascot in place of its icon. */ seed?: string; avatar?: AvatarConfig };

type Props = {
  /** Changes for every new hand: remounts the hole cards so they deal again. */
  handKey: string;
  frame: TableFrame;
  holeCards: ([string, string] | null)[];
  seats: SeatInfo[];
  /** Show every seat's hole cards (replays, "Show all cards"). */
  reveal: boolean;
  /** Win odds per seat, 0-1, shown when cards are revealed. */
  odds?: (number | null)[] | null;
  label?: string;
  /** Pass false to keep sounds off (previews). */
  sound?: boolean;
  className?: string;
  /** Hide the deal animation (still frames, reduced motion snapshots). */
  still?: boolean;
  /** Before the deal: no hole cards on the table yet. */
  undealt?: boolean;
};

/** Dealing order: left of the button first, two rounds. */
function dealDelay(seat: number, card: number, button: number) {
  const order = (seat - button - 1 + 12) % 6;
  return (order + card * 6) * 70;
}

type Flight = { id: string; from: number | "pot"; to: number | "pot"; amount: number };

export function PokerTable({ handKey, frame, holeCards, seats, reveal, odds, label = "Poker table", sound = true, className, still, undealt }: Props) {
  const { settings } = useSettings();
  const prev = useRef<{ key: string; frame: TableFrame } | null>(null);
  const [flights, setFlights] = useState<Flight[]>([]);
  const soundOn = sound && settings.sounds;

  useEffect(() => {
    const p = prev.current;
    prev.current = { key: handKey, frame };
    if (!p || p.key !== handKey) {
      setFlights([]);
      if (soundOn && p) playSound("deal");
      return;
    }
    if (frame.actionIndex !== p.frame.actionIndex + 1) return;
    const out: Flight[] = [];
    const streetChanged = frame.street !== p.frame.street || frame.done;
    if (streetChanged) {
      // Chips in front of each seat when the street closed: its bet plus what it just added.
      p.frame.seats.forEach((seat, i) => {
        const amount = seat.bet + (frame.seats[i].contrib - seat.contrib);
        if (amount > 0) out.push({ id: `${frame.actionIndex}-in-${i}`, from: i, to: "pot", amount });
      });
    }
    if (frame.done && !p.frame.done) {
      frame.result.forEach((r) => out.push({ id: `${frame.actionIndex}-win-${r.seat}`, from: "pot", to: r.seat, amount: r.won }));
      if (soundOn) window.setTimeout(() => playSound("win"), 380);
    } else if (soundOn && frame.seats.some((x, i) => x.bet > p.frame.seats[i].bet)) {
      playSound("chip");
    }
    if (out.length) setFlights((f) => [...f, ...out]);
  }, [handKey, frame, soundOn]);

  const winners = new Map(frame.done ? frame.result.map((r) => [r.seat, r]) : []);
  const showOdds = reveal && odds && !frame.done;
  const potLabel = frame.done ? frame.potTotal : frame.potMiddle;

  return (
    <div className={[s.wrap, className].filter(Boolean).join(" ")}>
      <div className={s.table} role="group" aria-label={label} data-still={still || undefined}>
        <div className={s.rail} aria-hidden="true">
          <div className={s.felt}>
            <span className={s.feltMark}>{event.name}</span>
          </div>
        </div>

        <div className={s.center}>
          <div className={s.pot} data-empty={potLabel === 0 || undefined}>
            <span className={s.potWord}>Pot</span>
            <span className="num">{potLabel}</span>
          </div>
          <div className={s.board} aria-label={frame.board.length ? `Board: ${frame.board.map(cardSpoken).join(", ")}` : "No board cards yet"}>
            {[0, 1, 2, 3, 4].map((i) => (
              <span key={`${handKey}-b${i}`} className={s.slot}>
                {frame.board[i] ? <FlipCard card={frame.board[i]} up className={s.boardCard} style={{ ["--d" as string]: `${(i < 3 ? i : 0) * 90}ms` }} /> : null}
              </span>
            ))}
          </div>
        </div>

        <span className={s.button} data-b={frame.button} aria-hidden="true">
          <DealerButton />
        </span>

        <ol className={s.seats}>
          {seats.map((info, i) => {
            const seat = frame.seats[i];
            const cards = holeCards[i];
            const win = winners.get(i);
            const showFace = (reveal || (frame.done && frame.showdown && !seat.folded)) && cards;
            const last = seat.last && (seat.last.street === frame.street || seat.last.kind === "fold" || frame.done) ? seat.last : undefined;
            const bubble = win?.handName ? win.handName.replace(/^an? /, "") : last ? bubbleText(last.kind, last.amount, last.opened) : "";
            const spoken = `Seat ${i + 1}, ${info.name}${info.owner ? `, ${info.owner}` : ""}: ${seat.stack} chips${seat.folded ? ", folded" : ""}${seat.allin ? ", all-in" : ""}${last ? `, last action ${bubbleText(last.kind, last.amount, last.opened)}` : ""}${showFace ? `, holding ${cards!.map(cardSpoken).join(" and ")}` : ""}${win ? `, wins ${win.won}` : ""}`;
            return (
              <li
                key={i}
                className={s.seat}
                data-seat={i}
                data-folded={seat.folded || undefined}
                data-turn={frame.toAct === i && !frame.done ? true : undefined}
                data-winner={win ? true : undefined}
              >
                <span className="visually-hidden">{spoken}</span>
                <span className={s.hole} aria-hidden="true">
                  {undealt ? null : [0, 1].map((c) => (
                    <span
                      key={`${handKey}-${c}`}
                      className={still ? s.dealStill : s.dealX}
                      style={{ ["--delay" as string]: `${dealDelay(i, c, frame.button)}ms` }}
                    >
                      <span className={still ? undefined : s.dealY}>
                        {showFace ? <Card card={cards![c]} decorative className={s.holeCard} /> : <Card faceDown decorative className={s.holeCard} />}
                      </span>
                    </span>
                  ))}
                </span>
                <span className={s.plate} aria-hidden="true">
                  <span className={s.icon} data-house={info.isHouse || undefined} data-face={info.seed ? true : undefined}>
                    {info.seed ? <Avatar config={info.avatar} seed={info.seed} /> : <Icon name={info.icon} size={16} />}
                  </span>
                  <span className={s.who}>
                    <span className={s.name}>{info.name}</span>
                    <span className={s.stackLine}>
                      <span className="num">{seat.stack}</span>
                      {showOdds && odds![i] != null && !seat.folded ? <span className={s.odds}>{Math.round(odds![i]! * 100)}%</span> : null}
                    </span>
                  </span>
                </span>
                {bubble ? (
                  <span key={`${handKey}-${frame.actionIndex}-${bubble}`} className={s.bubble} data-kind={win ? "win" : last?.kind} aria-hidden="true">
                    {win ? `+${win.won} · ${bubble}` : bubble}
                  </span>
                ) : null}
              </li>
            );
          })}
        </ol>

        {frame.seats.map((seat, i) =>
          seat.bet > 0 ? (
            <span key={`${handKey}-${frame.street}-bet-${i}`} className={s.bet} data-seat={i} aria-hidden="true">
              <ChipStack amount={seat.bet} />
            </span>
          ) : null,
        )}

        {flights.map((f) => (
          <span
            key={f.id}
            className={s.flight}
            data-from={f.from}
            data-to={f.to}
            aria-hidden="true"
            onAnimationEnd={() => setFlights((all) => all.filter((x) => x.id !== f.id))}
          >
            <ChipStack amount={f.amount} label={false} />
          </span>
        ))}
      </div>
    </div>
  );
}
