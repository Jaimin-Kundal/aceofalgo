import { highlight } from "@/lib/highlight";
import { BOT_PARTS } from "./content";
import { InsideBotClient } from "./InsideBotClient";

export async function InsideBot() {
  const parts = await Promise.all(BOT_PARTS.map(async (p) => ({ ...p, html: await highlight(p.code) })));
  return <InsideBotClient parts={parts} />;
}
