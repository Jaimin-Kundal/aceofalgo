"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import type { Bot, Hand, Match } from "@/lib/types";
import { PokerTable } from "@/components/table/PokerTable";
import { Button, SampleTag, Segmented, Switch, uiStyles } from "@/components/ui";
import { Icon } from "@/components/icons/Icon";
import { useSettings } from "@/components/settings/SettingsProvider";
import { SPEED_MS, type Speed } from "@/lib/settings";
import { playExhibitionHand, sessionBots } from "@/lib/poker/exhibition";
import { buildFrames, handLog } from "@/lib/poker/replay";
import { decodeHand, type CompactHand } from "@/lib/poker/encode";
import { botAtSeat } from "@/lib/poker/match";
import { makeRng, shuffle } from "@/lib/poker/rng";
import { usePlayback, frameForAction } from "@/features/table/usePlayback";
import { seatInfo } from "@/features/table/seatInfo";
import { saveExhibition } from "@/features/history/exhibitions";
import { useEquity } from "./useEquity";
import s from "./arena.module.css";

type Mode = "exhibition" | "league";

const SPEEDS: { value: Speed; label: string }[] = [
  { value: "slow", label: "Slow" },
  { value: "normal", label: "Normal" },
  { value: "fast", label: "Fast" },
  { value: "instant", label: "Instant" },
];

const DEFAULT_LINEUP = ["house-shark", "bluff-stack", "monte", "house-rock", "tight-lines", "house-maniac"];

/** The opening hand of a session. With a fixed seed the server and browser deal the same one. */
const firstHand = (seed: number, players: ReturnType<typeof sessionBots>) => playExhibitionHand(`ex-${seed}`, players, seed * 7 + 104729, 2, 1);

const netCache = new WeakMap<Hand, number[]>();

/** Chips each seat won or lost in a finished hand. */
function handNet(hand: Hand): number[] {
  const cached = netCache.get(hand);
  if (cached) return cached;
  const frames = buildFrames(hand);
  const end = frames[frames.length - 1];
  const net = end.seats.map((x) => -x.contrib);
  for (const r of end.result) net[r.seat] += r.won;
  netCache.set(hand, net);
  return net;
}

function winnerText(hand: Hand, nameOf: (seat: number) => string) {
  return hand.result
    .map((r) => `${nameOf(r.seat)} wins ${r.won} chips${r.handName ? ` with ${r.handName.replace(/^an? /, "")}` : ""}`)
    .join(" · ");
}

export function Arena({ bots, leagueMatches, sampleLeague }: { sampleLeague: boolean; bots: Bot[]; leagueMatches: Match[] }) {
  const { settings, ready } = useSettings();
  const botMap = useMemo(() => Object.fromEntries(bots.map((b) => [b.id, b])), [bots]);
  const playable = useMemo(() => bots, [bots]);

  const [mode, setMode] = useState<Mode>("exhibition");
  const [speed, setSpeed] = useState<Speed>("normal");
  const [showAll, setShowAll] = useState(false);
  const [autoContinue, setAutoContinue] = useState(true);
  const [saveToHistory, setSaveToHistory] = useState(true);
  const [wantPlay, setWantPlay] = useState(false);

  // Settings supply the Arena defaults once they are read.
  useEffect(() => {
    if (!ready) return;
    setSpeed(settings.arenaSpeed);
    setShowAll(settings.showAllCards);
    setSaveToHistory(settings.saveExhibitions);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready]);

  /* ---------- Exhibition ---------- */
  const [lineup, setLineup] = useState<string[]>(DEFAULT_LINEUP);
  const [sessionSeed, setSessionSeed] = useState(() => 1);
  const [sessionStart, setSessionStart] = useState<string>("");
  // Dealt during the server render, so the table is on the page before any script runs.
  const [hands, setHands] = useState<Hand[]>(() => [firstHand(1, sessionBots(DEFAULT_LINEUP.map((id) => botMap[id]), 1))]);
  const [current, setCurrent] = useState(0);

  useEffect(() => {
    setSessionSeed(Math.floor(Math.random() * 1e9));
    setSessionStart(new Date().toISOString());
  }, []);

  const players = useMemo(() => sessionBots(lineup.map((id) => botMap[id]), sessionSeed), [lineup, sessionSeed, botMap]);

  const dealNext = useCallback(() => {
    setHands((prev) => {
      const index = prev.length + 1;
      const h = playExhibitionHand(`ex-${sessionSeed}`, players, sessionSeed * 7 + index * 104729, (prev.length + 2) % 6, index);
      setCurrent(prev.length);
      return [...prev, h];
    });
  }, [players, sessionSeed]);

  // A fresh session whenever the seats change.
  useEffect(() => {
    setHands([firstHand(sessionSeed, players)]);
    setCurrent(0);
  }, [players, sessionSeed]);

  const changeSeat = (seat: number, id: string) => {
    setLineup((l) => l.map((x, i) => (i === seat ? id : x)));
    setSessionSeed(Math.floor(Math.random() * 1e9));
    setSessionStart(new Date().toISOString());
  };
  const randomTable = () => {
    const pick = shuffle(playable.map((b) => b.id), makeRng(Math.floor(Math.random() * 1e9))).slice(0, 6);
    setLineup(pick);
    setSessionSeed(Math.floor(Math.random() * 1e9));
    setSessionStart(new Date().toISOString());
  };

  /* ---------- League replays ---------- */
  const [matchId, setMatchId] = useState(leagueMatches[0]?.id ?? "");
  const [league, setLeague] = useState<{ match: Match; hands: Hand[] } | null>(null);
  const [leagueIdx, setLeagueIdx] = useState(0);
  const [loadState, setLoadState] = useState<"idle" | "loading" | "error">("idle");

  useEffect(() => {
    if (mode !== "league" || !matchId) return;
    let cancelled = false;
    setLoadState("loading");
    fetch(`/api/matches/${matchId}/hands`)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((data: { match: Match; hands: CompactHand[] }) => {
        if (cancelled) return;
        setLeague({ match: data.match, hands: data.hands.map((c) => decodeHand(c, data.match.id)) });
        setLeagueIdx(0);
        setLoadState("idle");
      })
      .catch(() => !cancelled && setLoadState("error"));
    return () => {
      cancelled = true;
    };
  }, [mode, matchId]);

  /* ---------- The hand on the table ---------- */
  const hand: Hand | null = mode === "exhibition" ? hands[current] ?? null : league?.hands[leagueIdx] ?? null;
  const seatIds: string[] = useMemo(() => {
    if (mode === "exhibition") return lineup;
    if (!league || !hand) return lineup;
    return Array.from({ length: 6 }, (_, seat) => league.match.seats[botAtSeat(seat, hand.session)].botId);
  }, [mode, lineup, league, hand]);
  const nameOf = useCallback((seat: number) => botMap[seatIds[seat]]?.name ?? `Seat ${seat + 1}`, [botMap, seatIds]);

  const nextHand = useCallback(() => {
    if (mode === "exhibition") dealNext();
    else if (league) setLeagueIdx((i) => Math.min(i + 1, league.hands.length - 1));
  }, [mode, dealNext, league]);

  const continueTimer = useRef<number | null>(null);
  const onEnd = useCallback(() => {
    if (!autoContinue) {
      setWantPlay(false);
      return;
    }
    const wait = speed === "instant" ? 220 : speed === "fast" ? 900 : 1800;
    continueTimer.current = window.setTimeout(() => nextHand(), wait);
  }, [autoContinue, speed, nextHand]);
  useEffect(() => () => {
    if (continueTimer.current) window.clearTimeout(continueTimer.current);
  }, []);

  const pb = usePlayback(hand, { stepMs: SPEED_MS[speed], autoplay: wantPlay, onEnd: wantPlay ? onEnd : undefined });
  const frame = pb.frame;

  const play = () => {
    setWantPlay(true);
    if (pb.index >= pb.last && hand) nextHand();
    else pb.setPlaying(true);
  };
  const pause = () => {
    setWantPlay(false);
    pb.pause();
    if (continueTimer.current) window.clearTimeout(continueTimer.current);
  };
  const step = () => {
    pause();
    if (pb.index >= pb.last) nextHand();
    else pb.step();
  };
  const finishAndDeal = () => {
    if (continueTimer.current) window.clearTimeout(continueTimer.current);
    pb.toEnd();
    window.setTimeout(nextHand, 0);
  };

  /* ---------- Save finished exhibition sessions ---------- */
  const finished = useMemo(() => {
    if (mode !== "exhibition") return [];
    const done = frame?.done ? hands.slice(0, current + 1) : hands.slice(0, current);
    return done;
  }, [mode, hands, current, frame?.done]);

  const sessionNet = useMemo(() => {
    const totals = [0, 0, 0, 0, 0, 0];
    const list = mode === "exhibition" ? finished : league ? league.hands.slice(0, frame?.done ? leagueIdx + 1 : leagueIdx) : [];
    for (const h of list) {
      const net = handNet(h);
      if (mode === "exhibition") net.forEach((n, seat) => (totals[seat] += n));
      else if (league) net.forEach((n, seat) => (totals[botAtSeat(seat, h.session)] += n));
    }
    return totals;
  }, [mode, finished, league, leagueIdx, frame?.done]);

  const [savedNote, setSavedNote] = useState<string>("");
  useEffect(() => {
    if (mode !== "exhibition" || !saveToHistory || finished.length === 0 || !sessionStart) return;
    const bb = sessionNet.map((c) => c / 2);
    const places = bb.map((t) => 1 + bb.filter((o) => o > t).length);
    const match: Match = {
      id: `ex-${sessionSeed}`,
      kind: "exhibition",
      playedAt: sessionStart,
      handCount: finished.length,
      totalPot: finished.reduce((a, h) => a + h.result.reduce((x, r) => x + r.won, 0), 0),
      seats: lineup.map((id, i) => ({ botId: id, place: places[i], bbWon: bb[i], bbBySession: [bb[i]] })),
    };
    const ok = saveExhibition(match, finished);
    setSavedNote(ok ? `Saved to History: ${finished.length} hand${finished.length === 1 ? "" : "s"}` : "Could not save: browser storage is unavailable");
  }, [mode, saveToHistory, finished, sessionNet, sessionSeed, sessionStart, lineup]);

  /* ---------- Odds, log, status ---------- */
  const oddsOn = showAll && settings.showOdds;
  const odds = useEquity(oddsOn, hand?.holeCards ?? null, frame);

  const [maxSeen, setMaxSeen] = useState(0);
  useEffect(() => setMaxSeen(0), [hand]);
  useEffect(() => setMaxSeen((m) => Math.max(m, pb.index)), [pb.index]);
  const log = useMemo(() => (hand ? handLog(hand, nameOf) : []), [hand, nameOf]);
  const seenAction = pb.frames[maxSeen]?.actionIndex ?? -1;
  const seenDone = pb.frames[maxSeen]?.done ?? false;
  const visibleLog = log.filter((l) => (l.kind === "result" ? seenDone : l.actionIndex <= seenAction));
  const currentAction = frame?.actionIndex ?? -1;
  const logRef = useRef<HTMLOListElement>(null);
  useEffect(() => {
    const el = logRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [visibleLog.length]);

  const latest = log.filter((l) => (l.kind === "result" ? frame?.done : l.actionIndex === currentAction && l.kind === "action")).map((l) => l.text).join(". ");

  const status = !frame || !hand
    ? loadState === "loading"
      ? "Loading hands…"
      : "Dealing…"
    : frame.done
      ? winnerText(hand, nameOf)
      : `${nameOf(frame.toAct)} to act · ${frame.street} · pot ${frame.potTotal}`;

  /* ---------- Keyboard ---------- */
  const keyRef = useRef({ play, pause, step, finishAndDeal, playing: pb.playing });
  keyRef.current = { play, pause, step, finishAndDeal, playing: pb.playing };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t.closest("input, select, textarea, [role=radiogroup]") || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === " " && t.tagName !== "BUTTON") {
        e.preventDefault();
        if (keyRef.current.playing) keyRef.current.pause();
        else keyRef.current.play();
      } else if (e.key === "ArrowRight" && t.tagName !== "BUTTON") {
        e.preventDefault();
        keyRef.current.step();
      } else if (e.key.toLowerCase() === "n") {
        keyRef.current.finishAndDeal();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const handsPlayed = mode === "exhibition" ? finished.length : league ? (frame?.done ? leagueIdx + 1 : leagueIdx) : 0;
  const maxAbs = Math.max(1, ...sessionNet.map(Math.abs));
  const statNames = mode === "exhibition" ? lineup : league?.match.seats.map((x) => x.botId) ?? lineup;
  const leagueMatch = league?.match;

  return (
    <div className={`wrap ${s.arena}`}>
      <header className={s.head}>
        <h1 className={s.title}>Arena</h1>
        <Segmented<Mode>
          label="What plays"
          value={mode}
          onChange={(m) => {
            pause();
            setMode(m);
          }}
          options={[
            { value: "exhibition", label: "Exhibition" },
            { value: "league", label: "League replays" },
          ]}
        />
        <SampleTag>{mode === "exhibition" ? "Demo bots alongside the house bots" : sampleLeague ? "Sample league matches" : "League matches played live"}</SampleTag>
      </header>

      <div className={s.stage}>
        <div className={s.tableCol}>
          <p className={s.status} data-done={frame?.done || undefined}>
            <Icon name={frame?.done ? "badge" : "clock"} size={18} />
            <span>{status}</span>
          </p>
          {frame && hand ? (
            <PokerTable
              handKey={`${mode}-${hand.matchId}-${hand.index}`}
              frame={frame}
              holeCards={hand.holeCards}
              seats={seatIds.map((id) => seatInfo(botMap[id]))}
              reveal={showAll}
              odds={odds}
              label="Arena table"
            />
          ) : (
            <div className={s.tablePlaceholder}>{loadState === "error" ? "Could not load this match. Try another one." : "Shuffling…"}</div>
          )}
          <div className={s.live} aria-live="polite" aria-atomic="true">
            {latest}
          </div>
        </div>

        <aside className={s.panel} aria-label="Controls">
          <div className={s.transport}>
            {pb.playing ? (
              <Button variant="primary" icon="pause" onClick={pause}>
                Pause
              </Button>
            ) : (
              <Button variant="primary" icon="play" onClick={play}>
                Play
              </Button>
            )}
            <Button icon="step" onClick={step}>
              Step
            </Button>
            <Button icon="next-hand" onClick={finishAndDeal}>
              Next hand
            </Button>
          </div>

          <div className={s.field}>
            <span className={s.fieldLabel} id="speed-label">
              Speed
            </span>
            <Segmented<Speed> label="Speed" value={speed} onChange={setSpeed} options={SPEEDS} />
          </div>

          <div className={s.switches}>
            <Switch label="Show all cards" checked={showAll} onChange={setShowAll} />
            <Switch label="Auto-continue" checked={autoContinue} onChange={setAutoContinue} />
            {mode === "exhibition" ? <Switch label="Save to History" checked={saveToHistory} onChange={setSaveToHistory} /> : null}
          </div>
          {showAll && !settings.showOdds ? <p className={s.hint}>Win odds are turned off in Settings.</p> : null}

          {mode === "exhibition" ? (
            <fieldset className={s.seatsField}>
              <legend className={s.fieldLabel}>Seats</legend>
              <div className={s.seatGrid}>
                {lineup.map((id, seat) => (
                  <label key={seat} className={s.seatPick}>
                    <span>Seat {seat + 1}</span>
                    <select className={uiStyles.select} value={id} onChange={(e) => changeSeat(seat, e.target.value)}>
                      <optgroup label="House bots">
                        {playable
                          .filter((b) => b.isHouse)
                          .map((b) => (
                            <option key={b.id} value={b.id}>
                              {b.name} (level {b.houseLevel})
                            </option>
                          ))}
                      </optgroup>
                      <optgroup label="Sample bots">
                        {playable
                          .filter((b) => !b.isHouse)
                          .map((b) => (
                            <option key={b.id} value={b.id}>
                              {b.name}
                            </option>
                          ))}
                      </optgroup>
                    </select>
                  </label>
                ))}
              </div>
              <Button icon="shuffle" onClick={randomTable}>
                Random table
              </Button>
              <p className={s.hint} aria-live="polite">
                {saveToHistory ? savedNote || "Finished hands are saved to History in this browser." : "This session is not being saved."}
              </p>
            </fieldset>
          ) : (
            <div className={s.field}>
              <label className={s.fieldLabel} htmlFor="match-pick">
                Match
              </label>
              <select id="match-pick" className={uiStyles.select} value={matchId} onChange={(e) => setMatchId(e.target.value)}>
                {leagueMatches.map((m) => (
                  <option key={m.id} value={m.id}>
                    Round {m.round}, table {m.table}
                  </option>
                ))}
              </select>
              {league && hand ? (
                <div className={s.handNav}>
                  <Button size="sm" icon="prev" iconOnly aria-label="Previous hand" onClick={() => setLeagueIdx((i) => Math.max(0, i - 1))} disabled={leagueIdx === 0} />
                  <span className="num">
                    Hand {hand.index} of {league.hands.length} · session {hand.session}
                  </span>
                  <Button size="sm" icon="next" iconOnly aria-label="Next hand" onClick={() => setLeagueIdx((i) => Math.min(league.hands.length - 1, i + 1))} disabled={leagueIdx >= league.hands.length - 1} />
                </div>
              ) : null}
              {leagueMatch ? (
                <Link href={`/history/${leagueMatch.id}/hand/${hand?.index ?? 1}`} className={s.panelLink}>
                  Open this hand in History
                </Link>
              ) : null}
            </div>
          )}
          <p className={s.keys}>
            Keys: <kbd>Space</kbd> play or pause · <kbd>→</kbd> step · <kbd>N</kbd> next hand
          </p>
        </aside>
      </div>

      <div className={s.lower}>
        <section className={s.logBox} aria-labelledby="log-title">
          <h2 id="log-title" className={s.boxTitle}>
            Action log
          </h2>
          <ol ref={logRef} className={s.log} data-lenis-prevent>
            {visibleLog.map((l) => {
              const isCurrent = l.kind === "action" ? l.actionIndex === currentAction : false;
              return (
                <li key={l.key} data-kind={l.kind} data-current={isCurrent || undefined}>
                  <button
                    type="button"
                    onClick={() => {
                      pause();
                      pb.jump(l.kind === "result" ? pb.last : frameForAction(pb.frames, Math.max(l.actionIndex, 1)));
                    }}
                  >
                    {l.text}
                  </button>
                </li>
              );
            })}
          </ol>
        </section>

        <section className={s.statsBox} aria-labelledby="stats-title">
          <h2 id="stats-title" className={s.boxTitle}>
            Session
            <span className={s.handsPlayed}>
              <span className="num">{handsPlayed}</span> hand{handsPlayed === 1 ? "" : "s"} played
            </span>
          </h2>
          <ul className={s.bars}>
            {statNames.map((id, i) => {
              const v = sessionNet[i];
              return (
                <li key={`${id}-${i}`}>
                  <span className={s.barName}>{botMap[id]?.name}</span>
                  <span className={s.barTrack} aria-hidden="true">
                    <span className={s.barFill} data-neg={v < 0 || undefined} style={{ transform: `scaleX(${Math.abs(v) / maxAbs})` }} />
                  </span>
                  <span className={`num ${s.barValue}`} data-neg={v < 0 || undefined}>
                    {v > 0 ? "+" : ""}
                    {v}
                  </span>
                </li>
              );
            })}
          </ul>
          <p className={s.hint}>Chips won so far{mode === "league" ? " in this match, by bot" : " in this session"}.</p>
        </section>
      </div>
    </div>
  );
}
