import { after, NextResponse } from "next/server";
import { refreshSite } from "@/lib/server/refresh";
import { store } from "@/lib/server/store";
import { isDue, tick } from "@/lib/server/runner";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Public league status. If a round is due, it is played after the reply goes
 * out; the schedule decides that, so calling this more often changes nothing.
 */
export async function GET() {
  const l = await store.getLeague();
  if (isDue(l)) {
    after(async () => {
      if (await tick()) refreshSite();
    });
  }
  return NextResponse.json({ state: l.state, season: l.season, round: l.round, nextRoundAt: l.nextRoundAt, lastRoundAt: l.lastRoundAt }, { headers: { "Cache-Control": "no-store" } });
}
