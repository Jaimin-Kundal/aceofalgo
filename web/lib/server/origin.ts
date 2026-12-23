import type { NextRequest } from "next/server";

/** The address visitors use, also behind a host's proxy. SITE_URL wins when set. */
export function siteOrigin(req: NextRequest): string {
  if (process.env.SITE_URL) return new URL(process.env.SITE_URL).origin;
  const proto = req.headers.get("x-forwarded-proto")?.split(",")[0] ?? req.nextUrl.protocol.replace(":", "");
  return `${proto}://${req.headers.get("host") ?? req.nextUrl.host}`;
}
