import { after, NextResponse } from "next/server";
import { refreshSite } from "@/lib/server/refresh";
import { store } from "@/lib/server/store";
import { isDue, tick } from "@/lib/server/runner";
import { isOnline } from "@/lib/server/jobs";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Public league status. A round that is due or being played is moved along after
 * the reply goes out; the schedule decides that, so calling this more often changes nothing.
 */
export async function GET() {
  const l = await store.getLeague();
  const playing = l.openRound !== null;
  if (playing || isDue(l)) {
    after(async () => {
      if (await tick()) refreshSite();
    });
  }
  // A round that nobody is playing: the page then says it is waiting.
  const waiting = playing && !(await store.listWorkers()).some((w) => isOnline(w));
  return NextResponse.json({ playing, waiting, state: l.state, season: l.season, round: l.round, nextRoundAt: l.nextRoundAt, lastRoundAt: l.lastRoundAt }, { headers: { "Cache-Control": "no-store" } });
}
