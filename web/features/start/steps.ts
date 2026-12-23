import type { BotVersion, Player } from "@/lib/server/types";

export type StepId = "register" | "name" | "library" | "test" | "upload" | "watch";
export const STEP_TITLES: Record<StepId, string> = {
  register: "Register",
  name: "Name your bot and build its avatar",
  library: "Get the league library",
  test: "Write a bot and test it",
  upload: "Upload it",
  watch: "Watch it climb",
};

/** New players get a name like "Bot 3fa2c" until they pick their own. */
const unnamed = (botName: string) => /^Bot [0-9a-f]{5}$/.test(botName);

type Progress = { player: Pick<Player, "botName" | "activeVersion"> | null; versions: Pick<BotVersion, "status">[]; played: boolean };

/** Which steps are behind this player, and the one to do now. An upload proves the steps on their own computer. */
export function progress({ player, versions, played }: Progress): { done: Set<StepId>; next: StepId | null } {
  const done = new Set<StepId>();
  if (player) done.add("register");
  if (player && !unnamed(player.botName)) done.add("name");
  if (versions.length) done.add("library").add("test");
  if (player?.activeVersion) done.add("upload");
  if (played) done.add("watch");
  return { done, next: (Object.keys(STEP_TITLES) as StepId[]).find((id) => !done.has(id)) ?? null };
}
