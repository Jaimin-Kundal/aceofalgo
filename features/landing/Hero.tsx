"use client";

import { useEffect, useMemo } from "react";
import { PokerTable } from "@/components/table/PokerTable";
import { LinkButton, SampleTag } from "@/components/ui";
import { Icon } from "@/components/icons/Icon";
import { RegisterButton } from "@/components/nav/RegisterButton";
import { seatInfo } from "@/features/table/seatInfo";
import { event } from "@/config/event";
import { LANDING_LINEUP, useLiveHand } from "./LiveHand";
import { useOnScreen } from "./motion";
import { useFeed, useStage } from "./Stage";
import s from "./landing.module.css";

const HEADLINE = "Teach a machine to bluff.";
const SEATS = LANDING_LINEUP.map(seatInfo);

export function Hero() {
  const { hand, playback, paused, setPaused, setOnScreen, handNo, still } = useLiveHand();
  const [ref, on] = useOnScreen<HTMLDivElement>("0px");
  useEffect(() => setOnScreen(on), [on, setOnScreen]);
  const { mode } = useStage();
  const frame = playback.frame!;
  useFeed("hero", useMemo(() => ({ key: `landing-${handNo}`, frame, holeCards: hand.holeCards }), [handNo, frame, hand]));

  return (
    <section className={s.hero} data-view="hero" aria-labelledby="hero-title">
      <div className={`wrap ${s.heroGrid}`}>
        <div className={s.heroCopy}>
          <h1 id="hero-title" className={s.heroTitle} aria-label={HEADLINE}>
            {HEADLINE.split(" ").map((w, i) => (
              <span key={i} className={s.word} aria-hidden="true">
                <span style={{ ["--i" as string]: i }}>{w}</span>
              </span>
            ))}
          </h1>
          <p className={s.heroPitch}>{event.pitch}</p>
          <div className={s.heroActions}>
            <RegisterButton size="lg" />
            <LinkButton href="/arena" size="lg" arrow>
              Watch bots play
            </LinkButton>
          </div>
          <ul className={s.facts}>
            <li>
              <Icon name="spiral" size={18} /> Python bots
            </li>
            <li>
              <Icon name="stack" size={18} /> Teams of {event.team.minSize} or {event.team.maxSize}
            </li>
            <li>
              <Icon name="badge" size={18} /> Free entry
            </li>
          </ul>
          <p className={s.noMoney}>
            <strong>No money, ever.</strong> Chips are points: they can’t be bought, sold or exchanged for anything.
          </p>
        </div>

        <div className={s.heroTable} data-slot data-flat={mode === "2d" || undefined} ref={ref}>
          {mode === "2d" && playback.frame ? (
            <PokerTable
              handKey={`landing-${handNo}`}
              frame={playback.frame}
              holeCards={hand.holeCards}
              seats={SEATS}
              reveal
              still={still}
              label="Demo table: six bots playing a hand"
            />
          ) : null}
          <div className={s.heroTableBar}>
            <span className={s.handNo}>
              Hand {handNo + 1} · {playback.frame?.done ? "finished" : playback.frame?.street ?? "preflop"}
            </span>
            <SampleTag>Demo bots and every result on this page are sample data</SampleTag>
            {!still ? (
              <button type="button" className={s.pauseBtn} onClick={() => setPaused(!paused)} aria-pressed={paused}>
                <Icon name={paused ? "play" : "pause"} size={16} />
                {paused ? "Play" : "Pause"}
              </button>
            ) : null}
          </div>
        </div>
      </div>
    </section>
  );
}
