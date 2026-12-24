"use client";

import { PageBand } from "@/components/ui/PageBand";
import { useMemo, useState } from "react";
import { PokerTable } from "@/components/table/PokerTable";
import { Card } from "@/components/cards/Card";
import { Button, Segmented, Switch } from "@/components/ui";
import { Icon } from "@/components/icons/Icon";
import { useSettings } from "@/components/settings/SettingsProvider";
import { TABLE_STYLES, type CardSize, type Deck, type MotionPref, type Speed, type Theme } from "@/lib/settings";
import { buildFrames } from "@/lib/poker/replay";
import { findShowcaseHand } from "@/lib/poker/exhibition";
import { playSound } from "@/lib/sound";
import { seatInfo } from "@/features/table/seatInfo";
import { LANDING_LINEUP } from "@/features/landing/LiveHand";
import { deleteExhibitions, useExhibitions } from "@/features/history/exhibitions";
import { resetLearn, useLearn } from "@/features/learn/progress";
import s from "./settings.module.css";

function Confirm({ label, question, action, onConfirm, disabled }: { label: string; question: string; action: string; onConfirm: () => void; disabled?: boolean }) {
  const [asking, setAsking] = useState(false);
  if (!asking)
    return (
      <Button onClick={() => setAsking(true)} disabled={disabled} icon="trash">
        {label}
      </Button>
    );
  return (
    <div className={s.confirm} role="group" aria-label={question}>
      <p>{question}</p>
      <div className={s.confirmActions}>
        <Button
          variant="primary"
          autoFocus
          onClick={() => {
            onConfirm();
            setAsking(false);
          }}
        >
          {action}
        </Button>
        <Button variant="quiet" onClick={() => setAsking(false)}>
          Cancel
        </Button>
      </div>
    </div>
  );
}

function Row({ title, hint, children, id }: { title: string; hint?: string; children: React.ReactNode; id: string }) {
  return (
    <div className={s.row} role="group" aria-labelledby={id}>
      <div className={s.rowText}>
        <h3 id={id} className={s.rowTitle}>
          {title}
        </h3>
        {hint ? <p className={s.hint}>{hint}</p> : null}
      </div>
      <div className={s.rowControl}>{children}</div>
    </div>
  );
}

export function SettingsPage() {
  const { settings, update, reset, reducedMotion } = useSettings();
  const saved = useExhibitions();
  const { store } = useLearn();
  const [note, setNote] = useState("");

  const hand = useMemo(() => findShowcaseHand(LANDING_LINEUP), []);
  const frame = useMemo(() => {
    const frames = buildFrames(hand);
    return frames.find((f) => f.street === "flop" && f.seats.some((x) => x.bet > 0)) ?? frames[0];
  }, [hand]);

  const say = (text: string) => {
    setNote(text);
    window.setTimeout(() => setNote(""), 3000);
  };

  return (
    <div className="wrap">
      <PageBand className={s.head} tone="sky" bot="house-random">
        <h1 className={s.title}>Settings</h1>
        <p className={s.lede}>Changes apply at once and are saved in this browser.</p>
      </PageBand>
      <p className={s.status} aria-live="polite">
        {note}
      </p>

      <div className={s.layout}>
        <aside className={s.preview} aria-label="Preview">
          <div className={s.previewSticky}>
            <PokerTable handKey="settings-preview" frame={frame} holeCards={hand.holeCards} seats={LANDING_LINEUP.map(seatInfo)} reveal still sound={false} label="Preview table" />
            <div className={s.previewCards} aria-hidden="true">
              {["As", "Kh", "Qd", "Jc"].map((c) => (
                <Card key={c} card={c} />
              ))}
            </div>
            <p className={s.hint}>Preview of the table and cards with your current choices.</p>
          </div>
        </aside>

        <div className={s.groups}>
          <section className={s.group} aria-labelledby="g-appearance">
            <h2 id="g-appearance" className={s.groupTitle}>
              Appearance
            </h2>
            <Row id="r-theme" title="Theme" hint="Night or day: the same card room.">
              <Segmented<Theme>
                label="Theme"
                value={settings.theme}
                onChange={(theme) => update({ theme })}
                options={[
                  { value: "system", label: "Match device" },
                  { value: "dark", label: "Dark" },
                  { value: "light", label: "Light" },
                ]}
              />
            </Row>
            <Row id="r-table" title="Table style">
              <div className={s.swatches} role="radiogroup" aria-labelledby="r-table">
                {TABLE_STYLES.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    role="radio"
                    aria-checked={settings.table === t.id}
                    className={s.swatch}
                    onClick={() => update({ table: t.id })}
                  >
                    <span className={s.swatchFelt} style={{ background: t.felt, boxShadow: `0 0 0 4px ${t.rail}` }} aria-hidden="true" />
                    {t.label}
                    {settings.table === t.id ? <Icon name="check" size={16} strokeWidth={2.4} /> : null}
                  </button>
                ))}
              </div>
            </Row>
            <Row id="r-deck" title="Card style" hint="Four-colour gives every suit its own colour. Suits always keep their own shapes.">
              <Segmented<Deck>
                label="Card style"
                value={settings.deck}
                onChange={(deck) => update({ deck })}
                options={[
                  { value: "classic", label: "Classic two-colour" },
                  { value: "four", label: "Four-colour" },
                ]}
              />
            </Row>
            <Row id="r-size" title="Card size on the table">
              <Segmented<CardSize>
                label="Card size"
                value={settings.cardSize}
                onChange={(cardSize) => update({ cardSize })}
                options={[
                  { value: "normal", label: "Normal" },
                  { value: "large", label: "Large" },
                ]}
              />
            </Row>
          </section>

          <section className={s.group} aria-labelledby="g-arena">
            <h2 id="g-arena" className={s.groupTitle}>
              Arena
            </h2>
            <Row id="r-speed" title="Default speed">
              <Segmented<Speed>
                label="Default speed"
                value={settings.arenaSpeed}
                onChange={(arenaSpeed) => update({ arenaSpeed })}
                options={[
                  { value: "slow", label: "Slow" },
                  { value: "normal", label: "Normal" },
                  { value: "fast", label: "Fast" },
                  { value: "instant", label: "Instant" },
                ]}
              />
            </Row>
            <Row id="r-show" title="Show all cards by default" hint="Like a TV broadcast: every seat’s hole cards face up.">
              <Switch label="Show all cards by default" hideLabel checked={settings.showAllCards} onChange={(showAllCards) => update({ showAllCards })} />
            </Row>
            <Row id="r-odds" title="Show win odds" hint="When cards are shown, each seat’s chance of winning, worked out every street.">
              <Switch label="Show win odds" hideLabel checked={settings.showOdds} onChange={(showOdds) => update({ showOdds })} />
            </Row>
            <Row id="r-save" title="Save exhibition sessions to History" hint="Kept in this browser, at most 50 sessions.">
              <Switch label="Save exhibition sessions to History" hideLabel checked={settings.saveExhibitions} onChange={(saveExhibitions) => update({ saveExhibitions })} />
            </Row>
          </section>

          <section className={s.group} aria-labelledby="g-motion">
            <h2 id="g-motion" className={s.groupTitle}>
              Motion and sound
            </h2>
            <Row id="r-motion" title="Animation" hint={`Reduced turns off smooth scrolling, pinned scroll scenes and card travel across the site.${settings.motion === "system" ? ` Your device currently asks for ${reducedMotion ? "reduced" : "full"} motion.` : ""}`}>
              <Segmented<MotionPref>
                label="Animation"
                value={settings.motion}
                onChange={(motion) => update({ motion })}
                options={[
                  { value: "system", label: "Match device" },
                  { value: "full", label: "Full" },
                  { value: "reduced", label: "Reduced" },
                ]}
              />
            </Row>
            <Row id="r-sound" title="Sounds" hint="Card deal, chip and win sounds, made in the browser.">
              <div className={s.soundRow}>
                <Switch label="Sounds" hideLabel checked={settings.sounds} onChange={(sounds) => update({ sounds })} />
                {settings.sounds ? (
                  <span className={s.soundTry}>
                    <Button size="sm" variant="quiet" icon="volume" onClick={() => playSound("deal")}>
                      Deal
                    </Button>
                    <Button size="sm" variant="quiet" icon="volume" onClick={() => playSound("chip")}>
                      Chips
                    </Button>
                    <Button size="sm" variant="quiet" icon="volume" onClick={() => playSound("win")}>
                      Win
                    </Button>
                  </span>
                ) : null}
              </div>
            </Row>
          </section>

          <section className={s.group} aria-labelledby="g-data">
            <h2 id="g-data" className={s.groupTitle}>
              Your data
            </h2>
            <Row id="r-ex" title="Saved exhibition sessions" hint={saved === null ? "Reading…" : `${saved.length} session${saved.length === 1 ? "" : "s"} saved in this browser.`}>
              <Confirm
                label="Delete saved sessions"
                question={`Delete ${saved?.length ?? 0} saved session${saved?.length === 1 ? "" : "s"}? This can’t be undone.`}
                action="Delete"
                disabled={!saved?.length}
                onConfirm={() => {
                  deleteExhibitions();
                  say("Saved sessions deleted.");
                }}
              />
            </Row>
            <Row id="r-learn" title="Learn progress and checklist" hint={`${store.finished.length} lesson${store.finished.length === 1 ? "" : "s"} finished, ${store.checklist.length} checklist item${store.checklist.length === 1 ? "" : "s"} ticked.`}>
              <Confirm
                label="Reset progress"
                question="Clear your finished lessons and checklist ticks?"
                action="Reset progress"
                disabled={!store.finished.length && !store.checklist.length}
                onConfirm={() => {
                  resetLearn();
                  say("Learn progress reset.");
                }}
              />
            </Row>
            <Row id="r-reset" title="Reset settings" hint="Returns every setting on this page to its default. Saved sessions are kept.">
              <Button
                icon="reset"
                onClick={() => {
                  reset();
                  say("Settings are back to their defaults.");
                }}
              >
                Reset settings
              </Button>
            </Row>
          </section>
        </div>
      </div>
    </div>
  );
}
