"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { AVATAR_COLORS, AVATAR_PARTS, avatarFromSeed, COLOR_NAMES, type AvatarColor, type AvatarConfig } from "@/lib/avatar";
import { Avatar } from "@/components/avatar/Avatar";
import { Card } from "@/components/cards/Card";
import { SUIT_PATHS } from "@/components/cards/suits";
import { refreshMe } from "@/components/nav/useMe";
import { Button, Segmented, uiStyles } from "@/components/ui";
import { savePlayer, type SaveResult } from "@/app/me/actions";
import s from "./player.module.css";

type Group = "head" | "eyes" | "mouth" | "hat" | "outfit" | "background";
type Part = keyof typeof AVATAR_PARTS;
type ColorKey = "headColor" | "hatColor" | "outfitColor" | "bgColor";

const GROUPS: { value: Group; label: string; parts: Part[]; color?: ColorKey }[] = [
  { value: "head", label: "Head", parts: ["head"], color: "headColor" },
  { value: "eyes", label: "Eyes", parts: ["eyes"] },
  { value: "mouth", label: "Mouth", parts: ["mouth"] },
  { value: "hat", label: "Hat", parts: ["hat"], color: "hatColor" },
  { value: "outfit", label: "Outfit", parts: ["outfit"], color: "outfitColor" },
  { value: "background", label: "Card", parts: ["pattern", "suit"], color: "bgColor" },
];
const PART_LABEL: Record<Part, string> = { head: "Shape", eyes: "Eyes", mouth: "Mouth", hat: "Hat", outfit: "Outfit", pattern: "Pattern", suit: "Suit" };
const NAMES: Record<string, string> = { s: "spades", h: "hearts", d: "diamonds", c: "clubs", tophat: "top hat", bowtie: "bow tie", tee: "t-shirt", visor: "visor" };
const spoken = (v: string) => NAMES[v] ?? v;

/** Arrow keys move between options, as in any radio group. */
function onArrows(e: React.KeyboardEvent<HTMLElement>) {
  const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
  if (!step) return;
  e.preventDefault();
  const items = [...e.currentTarget.querySelectorAll<HTMLButtonElement>('[role="radio"]')];
  const at = items.indexOf(document.activeElement as HTMLButtonElement);
  const next = items[(at + step + items.length) % items.length];
  next.focus();
  next.click();
}

export type EditablePlayer = { id: string; name: string; botName: string; style: string; avatar: AvatarConfig; inPool: boolean; version: number | null };

/** The player's card, then `children` (their bot), then the avatar and details form. */
export function PlayerEditor({ player, children }: { player: EditablePlayer; children: React.ReactNode }) {
  const [form, setForm] = useState({ name: player.name, botName: player.botName, style: player.style });
  const [avatar, setAvatar] = useState(player.avatar);
  const [group, setGroup] = useState<Group>("head");
  const [turns, setTurns] = useState(0);
  const [saved, setSaved] = useState(() => JSON.stringify([form, player.avatar]));
  const [result, setResult] = useState<SaveResult | null>(null);
  const [busy, start] = useTransition();
  const g = GROUPS.find((x) => x.value === group)!;
  const dirty = JSON.stringify([form, avatar]) !== saved;

  const change = (patch: Partial<AvatarConfig>) => {
    setAvatar((a) => ({ ...a, ...patch }));
    setResult(null);
  };
  const type = (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => {
    setForm((f) => ({ ...f, [key]: e.target.value }));
    setResult(null);
  };
  const shuffle = () => {
    setTurns((t) => t + 1);
    // Swap the face while the card shows its back.
    const next = avatarFromSeed(String(Math.random()));
    window.setTimeout(() => change(next), 180);
  };
  const save = () =>
    start(async () => {
      const r = await savePlayer({ ...form, avatar }).catch(() => ({ ok: false, message: "Could not reach the server. Your changes are still here; try again." }));
      setResult(r);
      if (r.ok) {
        setSaved(JSON.stringify([form, avatar]));
        refreshMe();
      }
    });

  return (
    <div className={s.layout}>
      <div className={s.side}>
        <div className={s.stage}>
          <div className={s.spin} style={{ transform: `rotateY(${turns * 360}deg)` }}>
            <div className={s.playerCard} data-red={avatar.suit === "h" || avatar.suit === "d" || undefined}>
              {[0, 1].map((k) => (
                <span key={k} className={s.corner} data-end={k === 1 || undefined} aria-hidden="true">
                  A
                  <svg viewBox="0 0 20 20" width="20" height="20" fill="currentColor">
                    <path d={SUIT_PATHS[avatar.suit]} />
                  </svg>
                </span>
              ))}
              <Avatar config={avatar} seed={player.id} size={190} className={s.portrait} />
              <strong className={s.cardName}>{form.botName || "Your bot"}</strong>
              <span className={s.cardOwner}>{form.name}</span>
            </div>
            <Card faceDown decorative className={s.cardBack} />
          </div>
        </div>
        <Button icon="shuffle" onClick={shuffle}>
          Shuffle avatar
        </Button>
        <p className={s.poolNote} data-out={!player.inPool || undefined}>
          {player.inPool ? (
            player.version ? (
              <>
                Version {player.version} is in the league. <Link href={`/bots/${player.id}`}>See its public page</Link>.
              </>
            ) : (
              "You are in the pool. Your bot plays once an upload passes its check."
            )
          ) : (
            "An organiser has taken this bot out of the pool. Ask them if you think that is a mistake."
          )}
        </p>
      </div>

      <div className={s.main}>
        {children}
        {/* The save bar sticks to the screen only while this form is on it. */}
        <div className={s.form}>
        <section aria-labelledby="avatar-title" className={s.section}>
          <h2 id="avatar-title" className={s.h2}>
            Avatar
          </h2>
          <div className={s.groups}>
            <Segmented<Group> label="Part to change" value={group} onChange={setGroup} options={GROUPS} />
          </div>
          {g.parts.map((part) => (
            <div key={part} role="radiogroup" aria-label={PART_LABEL[part]} className={s.options} onKeyDown={onArrows}>
              {AVATAR_PARTS[part].map((v) => {
                const on = avatar[part] === v;
                return (
                  <button key={v} type="button" role="radio" aria-checked={on} aria-label={spoken(v)} tabIndex={on ? 0 : -1} className={s.option} onClick={() => change({ [part]: v })}>
                    <Avatar config={{ ...avatar, [part]: v, ...(part === "suit" ? { pattern: "suit" as const } : {}) }} seed={player.id} size={72} />
                    <span>{spoken(v)}</span>
                  </button>
                );
              })}
            </div>
          ))}
          {g.color ? (
            <div role="radiogroup" aria-label={`${g.label} colour`} className={s.swatches} onKeyDown={onArrows}>
              {COLOR_NAMES.map((c: AvatarColor) => {
                const on = avatar[g.color!] === c;
                return <button key={c} type="button" role="radio" aria-checked={on} aria-label={c} title={c} tabIndex={on ? 0 : -1} className={s.swatch} style={{ background: AVATAR_COLORS[c] }} onClick={() => change({ [g.color!]: c })} />;
              })}
            </div>
          ) : null}
        </section>

        <section aria-labelledby="details-title" className={s.section}>
          <h2 id="details-title" className={s.h2}>
            Details
          </h2>
          <label className={s.field}>
            Bot name
            <input className={uiStyles.input} value={form.botName} onChange={type("botName")} maxLength={24} />
          </label>
          <label className={s.field}>
            Your name, shown on the leaderboard
            <input className={uiStyles.input} value={form.name} onChange={type("name")} maxLength={40} autoComplete="name" />
          </label>
          <label className={s.field}>
            How it plays, in one line (optional)
            <input className={uiStyles.input} value={form.style} onChange={type("style")} maxLength={90} placeholder="Folds a lot, then bluffs the river" />
          </label>
        </section>

        <div className={s.saveBar}>
          <Button variant="primary" size="lg" onClick={save} disabled={busy || !dirty}>
            {busy ? "Saving" : "Save changes"}
          </Button>
          <p role="status" className={s.result} data-bad={result && !result.ok ? true : undefined}>
            {result?.message ?? (dirty ? "You have unsaved changes." : "")}
          </p>
        </div>
        </div>
      </div>
    </div>
  );
}
