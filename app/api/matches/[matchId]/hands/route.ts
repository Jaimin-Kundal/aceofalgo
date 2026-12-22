import { NextResponse } from "next/server";
import { getHands, getMatch } from "@/lib/data";
import { encodeHand } from "@/lib/poker/encode";

/** Hand logs for one match, in the compact form (decoded in the browser). */
export async function GET(_req: Request, ctx: { params: Promise<{ matchId: string }> }) {
  const { matchId } = await ctx.params;
  const match = await getMatch(matchId);
  if (!match) return NextResponse.json({ error: "No such match" }, { status: 404 });
  const hands = (await getHands(matchId)).map(encodeHand);
  return NextResponse.json({ match, hands }, { headers: { "Cache-Control": "public, max-age=300, s-maxage=3600" } });
}
