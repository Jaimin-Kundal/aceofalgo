import { NextResponse } from "next/server";
import { currentPlayer, getSession, isAdminEmail } from "@/lib/server/auth";

/** Who is signed in, for the header. */
export async function GET() {
  const session = await getSession();
  const player = session ? await currentPlayer() : null;
  const body = session ? { botName: player?.botName ?? null, avatar: player?.avatar ?? null, admin: isAdminEmail(session.email) } : null;
  return NextResponse.json(body, { headers: { "Cache-Control": "no-store" } });
}
