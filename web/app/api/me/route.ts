import { NextResponse } from "next/server";
import { currentPlayer, getSession, isAdminEmail } from "@/lib/server/auth";
import { store } from "@/lib/server/store";

/** Who is signed in, for the header. */
export async function GET() {
  const session = await getSession();
  const player = session ? await currentPlayer() : null;
  const unread = player ? (await store.listNotices(player.id, 20)).filter((n) => !n.read).length : 0;
  const body = session ? { unread, botName: player?.botName ?? null, avatar: player?.avatar ?? null, admin: isAdminEmail(session.email) } : null;
  return NextResponse.json(body, { headers: { "Cache-Control": "no-store" } });
}
