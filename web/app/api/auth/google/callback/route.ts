import { NextResponse, type NextRequest } from "next/server";
import { createRemoteJWKSet, jwtVerify } from "jose";
import { googleReady, landing, safeNext, startSession, unseal } from "@/lib/server/auth";
import { siteOrigin } from "@/lib/server/origin";

const googleKeys = createRemoteJWKSet(new URL("https://www.googleapis.com/oauth2/v3/certs"));

export async function GET(req: NextRequest) {
  const origin = siteOrigin(req);
  const back = (error: string) => {
    const res = NextResponse.redirect(new URL(`/sign-in?error=${error}`, origin));
    res.cookies.delete({ name: "aoa_oauth", path: "/api/auth" });
    return res;
  };
  const q = req.nextUrl.searchParams;
  const jar = await unseal(req.cookies.get("aoa_oauth")?.value, "oauth");
  if (!googleReady() || !jar || !q.get("code") || q.get("state") !== jar.state) return back("again");

  let isNew = false;
  try {
    const reply = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      body: new URLSearchParams({
        code: q.get("code")!,
        client_id: process.env.GOOGLE_CLIENT_ID!,
        client_secret: process.env.GOOGLE_CLIENT_SECRET!,
        redirect_uri: `${origin}/api/auth/google/callback`,
        grant_type: "authorization_code",
        code_verifier: jar.verifier,
      }),
    });
    if (!reply.ok) return back("again");
    const { id_token } = (await reply.json()) as { id_token: string };
    const { payload } = await jwtVerify(id_token, googleKeys, { issuer: ["https://accounts.google.com", "accounts.google.com"], audience: process.env.GOOGLE_CLIENT_ID });
    if (payload.nonce !== jar.nonce || payload.email_verified !== true) return back("again");
    const session = await startSession(String(payload.email), String(payload.name ?? ""), origin.startsWith("https:"));
    if (!session) return back("domain");
    isNew = session.isNew;
  } catch (e) {
    console.error("Google sign-in failed:", e instanceof Error ? e.message : e);
    return back("again");
  }
  const res = NextResponse.redirect(new URL(landing(safeNext(jar.next), isNew), origin));
  res.cookies.delete({ name: "aoa_oauth", path: "/api/auth" });
  return res;
}
