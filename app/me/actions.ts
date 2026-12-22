"use server";

import { cleanAvatar } from "@/lib/avatar";
import { ALL_BOTS } from "@/lib/poker/roster";
import { currentPlayer } from "@/lib/server/auth";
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

/** A signed-in player changes their own bot, and only their own. */
export async function savePlayer(input: { name: string; botName: string; style: string; avatar: unknown }): Promise<SaveResult> {
  const player = await currentPlayer();
  if (!player) return { ok: false, message: "Your sign-in has run out. Sign in again to save." };
  const name = tidy(input?.name, 40);
  const botName = tidy(input?.botName, 24);
  if (name.length < 2) return { ok: false, message: "Your name needs at least 2 letters." };
  if (botName.length < 2) return { ok: false, message: "Your bot’s name needs at least 2 letters." };
  const same = (x: string) => x.toLowerCase() === botName.toLowerCase();
  if (ALL_BOTS.some((b) => same(b.name)) || (await store.listPlayers()).some((p) => p.id !== player.id && same(p.botName))) {
    return { ok: false, message: `Another bot is already called ${botName}. Pick a different name.` };
  }
  await store.updatePlayer(player.id, { name, botName, style: tidy(input.style, 90), avatar: cleanAvatar(input.avatar, player.id) });
  refreshSite();
  return { ok: true, message: "Saved." };
}
