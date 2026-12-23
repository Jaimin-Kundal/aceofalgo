import { randomBytes, createHash } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { event } from "@/config/event";
import { googleReady, safeNext, seal } from "@/lib/server/auth";
import { siteOrigin } from "@/lib/server/origin";

/** Sends the visitor to Google, remembering a one-time state for the way back. */
export async function GET(req: NextRequest) {
  const origin = siteOrigin(req);
  if (!googleReady()) return NextResponse.redirect(new URL("/sign-in", origin));
  const state = randomBytes(16).toString("base64url");
  const nonce = randomBytes(16).toString("base64url");
  const verifier = randomBytes(32).toString("base64url");
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.search = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID!,
    redirect_uri: `${origin}/api/auth/google/callback`,
    response_type: "code",
    scope: "openid email profile",
    state,
    nonce,
    code_challenge: createHash("sha256").update(verifier).digest("base64url"),
    code_challenge_method: "S256",
    prompt: "select_account",
    // Organisers may use another address, so their link doesn't narrow the list.
    ...(req.nextUrl.searchParams.has("organiser") ? {} : { hd: event.mailDomain }),
  }).toString();
  const res = NextResponse.redirect(url);
  const jar = await seal({ state, nonce, verifier, next: safeNext(req.nextUrl.searchParams.get("next")) }, "oauth", "10m");
  res.cookies.set("aoa_oauth", jar, { httpOnly: true, sameSite: "lax", secure: origin.startsWith("https:"), path: "/api/auth", maxAge: 600 });
  return res;
}
