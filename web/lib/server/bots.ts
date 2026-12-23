import { createHash } from "node:crypto";
import { event } from "@/config/event";
import { store } from "./store";
import type { BotVersion, Player } from "./types";

const MAX_BYTES = event.rules.maxFileMb * 1024 * 1024;
const WAIT_MS = event.rules.uploadMinutes * 60_000;
/** Files of older versions are deleted; the one that plays is always kept. */
const KEEP_FILES = 5;

export type BotResult = { ok: boolean; message: string };

export const versionId = (playerId: string, number: number) => `${playerId}-v${number}`;

/** Why this player cannot change their bot right now, or null. */
export async function whyClosed(player: Player): Promise<string | null> {
  const l = await store.getLeague();
  if (l.state === "ended") return "The league has ended, so bots can no longer change.";
  if (!l.uploadsOpen) return "Uploads are closed. The bot you have now plays until the end.";
  if (!player.inPool) return "An organiser has taken your bot out of the pool. Ask them before you upload.";
  return null;
}

/** When this player may upload again, or null when they may now. */
export function nextUploadAt(newest: BotVersion | undefined, now = Date.now()): string | null {
  const at = newest ? Date.parse(newest.createdAt) + WAIT_MS : 0;
  return at > now ? new Date(at).toISOString() : null;
}

/** Saves an uploaded bot.py as the player's next version and queues its check. */
export async function uploadBot(player: Player, name: string, bytes: Uint8Array): Promise<BotResult> {
  const no = (message: string) => ({ ok: false, message });
  const shut = await whyClosed(player);
  if (shut) return no(shut);
  if (!name.toLowerCase().endsWith(".py")) return no("Upload one Python file, ending in .py.");
  if (!bytes.length) return no("This file is empty.");
  if (bytes.length > MAX_BYTES) return no(`This file is ${(bytes.length / 1024 / 1024).toFixed(2)} MB. The limit is ${event.rules.maxFileMb} MB.`);
  let source: string;
  try {
    source = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return no("This is not a plain text file. Save it as UTF-8 and try again.");
  }
  if (source.includes("\0")) return no("This is not a plain text file. Save it as UTF-8 and try again.");

  const versions = await store.listVersions(player.id);
  const newest = versions[0];
  const sha256 = createHash("sha256").update(bytes).digest("hex");
  if (newest?.sha256 === sha256 && newest.status !== "rejected") return no(`This is the same file as version ${newest.number}.`);
  const next = nextUploadAt(newest);
  if (next) return no(`You can upload again in ${Math.ceil((Date.parse(next) - Date.now()) / 60_000)} min. Run "aceofalgo validate" meanwhile: it is the same check.`);

  const number = (newest?.number ?? 0) + 1;
  const createdAt = new Date().toISOString();
  const id = versionId(player.id, number);
  const added = await store.addVersion({ id, playerId: player.id, number, status: "waiting", size: bytes.length, sha256, createdAt, checkedAt: null, report: null, hasFile: true }, source);
  if (!added) return no("Another upload arrived at the same moment. Reload the page to see it.");
  await store.addJobs([{ id: `c-${id}`, kind: "check", versionId: id, plan: null, status: "waiting", attempts: 0, worker: null, leaseUntil: null, error: null, createdAt }]);
  for (const v of versions.slice(KEEP_FILES - 1)) if (v.hasFile && v.number !== player.activeVersion) await store.dropSource(v.id);
  return { ok: true, message: `Version ${number} is uploaded. Its check starts in a moment.` };
}

/** Goes back (or forward) to a version that passed. */
export async function useVersion(player: Player, number: number): Promise<BotResult> {
  const shut = await whyClosed(player);
  if (shut) return { ok: false, message: shut };
  const v = await store.getVersion(versionId(player.id, number));
  if (!v || v.status !== "passed" || !v.hasFile) return { ok: false, message: "Only a version that passed and is still stored can play." };
  await store.updatePlayer(player.id, { activeVersion: number });
  return { ok: true, message: `Version ${number} plays from the next round.` };
}
