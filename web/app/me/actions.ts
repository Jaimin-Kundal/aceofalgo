"use server";

import { cleanAvatar } from "@/lib/avatar";
import { HOUSE_BOTS } from "@/lib/poker/roster";
import { currentPlayer } from "@/lib/server/auth";
import { uploadBot, useVersion } from "@/lib/server/bots";
import { refreshSite } from "@/lib/server/refresh";
import { store } from "@/lib/server/store";

export type SaveResult = { ok: boolean; message: string };

const tidy = (v: unknown, max: number) =>
  (typeof v === "string" ? v : "")
    .normalize("NFC")
    .replace(/[\p{Cc}\p{Cf}]/gu, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);

const SIGNED_OUT = { ok: false, message: "Your sign-in has run out. Sign in again." };

export async function uploadVersion(form: FormData): Promise<SaveResult> {
  const player = await currentPlayer();
  if (!player) return SIGNED_OUT;
  const file = form.get("bot");
  if (!(file instanceof File)) return { ok: false, message: "Choose your bot.py first." };
  return uploadBot(player, file.name, new Uint8Array(await file.arrayBuffer()));
}

export async function playVersion(number: number): Promise<SaveResult> {
  const player = await currentPlayer();
  if (!player) return SIGNED_OUT;
  const r = await useVersion(player, Number(number));
  if (r.ok) refreshSite();
  return r;
}

/** The player has seen their messages. */
export async function readMessages(): Promise<void> {
  const player = await currentPlayer();
  if (player) await store.readNotices(player.id);
}

/** A signed-in player changes their own bot, and only their own. */
export async function savePlayer(input: { name: string; botName: string; style: string; avatar: unknown }): Promise<SaveResult> {
  const player = await currentPlayer();
  if (!player) return { ok: false, message: "Your sign-in has run out. Sign in again to save." };
  const name = tidy(input?.name, 40);
  const botName = tidy(input?.botName, 24);
  if (name.length < 2) return { ok: false, message: "Your name needs at least 2 letters." };
  if (botName.length < 2) return { ok: false, message: "Your bot’s name needs at least 2 letters." };
  const same = (x: string) => x.toLowerCase() === botName.toLowerCase();
  if (HOUSE_BOTS.some((b) => same(b.name)) || (await store.listPlayers()).some((p) => p.id !== player.id && same(p.botName))) {
    return { ok: false, message: `Another bot is already called ${botName}. Pick a different name.` };
  }
  await store.updatePlayer(player.id, { name, botName, style: tidy(input.style, 90), avatar: cleanAvatar(input.avatar, player.id) });
  refreshSite();
  return { ok: true, message: "Saved." };
}
