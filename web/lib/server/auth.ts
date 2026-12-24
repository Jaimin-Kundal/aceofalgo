import { randomBytes, timingSafeEqual, createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { cookies } from "next/headers";
import { SignJWT, jwtVerify } from "jose";
import { event } from "@/config/event";
import { avatarFromSeed } from "@/lib/avatar";
import { DATA_DIR } from "./fileStore";
import { hosted } from "./origin";
import { refreshSite } from "./refresh";
import { store } from "./store";
import type { Player } from "./types";

const SESSION = "aoa_session";
/** Readable by the page, holds nothing: tells the header whether to ask who is signed in. */
const HINT = "aoa_in";
const DAYS = 30;

export type Session = { email: string; name: string };

function secret(): Uint8Array {
  let s = process.env.SESSION_SECRET;
  if (!s) {
    if (hosted) throw new Error("Set SESSION_SECRET");
    const file = path.join(DATA_DIR, "session-secret");
    if (!existsSync(file)) {
      mkdirSync(DATA_DIR, { recursive: true, mode: 0o700 });
      writeFileSync(file, randomBytes(32).toString("hex"), { mode: 0o600 });
    }
    s = readFileSync(file, "utf8");
  }
  if (s.length < 32) throw new Error("SESSION_SECRET must be at least 32 characters");
  return new TextEncoder().encode(s);
}

export async function seal(claims: Record<string, string>, purpose: string, expires: string) {
  return new SignJWT(claims).setProtectedHeader({ alg: "HS256" }).setAudience(purpose).setIssuedAt().setExpirationTime(expires).sign(secret());
}
export async function unseal(token: string | undefined, purpose: string): Promise<Record<string, string> | null> {
  if (!token) return null;
  try {
    return (await jwtVerify(token, secret(), { audience: purpose, algorithms: ["HS256"] })).payload as Record<string, string>;
  } catch {
    return null;
  }
}

const list = (v: string | undefined) => (v ?? "").split(",").map((x) => x.trim().toLowerCase()).filter(Boolean);

export const isAdminEmail = (email: string) => list(process.env.ADMIN_EMAILS).includes(email.toLowerCase());
export const isInstituteEmail = (email: string) => new RegExp(`^[^@\\s]+@${event.mailDomain.replaceAll(".", "\\.")}$`, "i").test(email);
export const googleReady = () => Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);

/** Sign-in with a code from .env.local, for trying the site before Google is set up. Never when hosted. */
export const localCodeReady = () => !hosted && !googleReady() && (process.env.LOCAL_SIGN_IN_CODE ?? "").length >= 8;
export function checkLocalCode(code: string): boolean {
  if (!localCodeReady()) return false;
  const h = (v: string) => createHash("sha256").update(v).digest();
  return timingSafeEqual(h(code), h(process.env.LOCAL_SIGN_IN_CODE!));
}

export async function getSession(): Promise<Session | null> {
  const c = await unseal((await cookies()).get(SESSION)?.value, "session");
  return c ? { email: c.email, name: c.name } : null;
}

/** Signs in an institute account (or an organiser) and adds new players to the pool. Null when the address may not come in. */
export async function startSession(emailRaw: string, name: string, https: boolean): Promise<{ isNew: boolean } | null> {
  const email = emailRaw.trim().toLowerCase();
  if (!isInstituteEmail(email) && !isAdminEmail(email)) return null;
  const isNew = isInstituteEmail(email) && (await ensurePlayer(email, name));
  const jar = await cookies();
  const opts = { sameSite: "lax" as const, secure: https, path: "/", maxAge: DAYS * 86400 };
  jar.set(SESSION, await seal({ email, name }, "session", `${DAYS}d`), { ...opts, httpOnly: true });
  jar.set(HINT, "1", opts);
  return { isNew };
}

export async function endSession() {
  const jar = await cookies();
  jar.delete(SESSION);
  jar.delete(HINT);
}

/** True when this address had no player yet. */
async function ensurePlayer(email: string, name: string): Promise<boolean> {
  if (await store.getPlayerByEmail(email)) return false;
  const id = `p-${randomBytes(5).toString("hex")}`;
  const clean = name.replace(/\s+/g, " ").trim().slice(0, 40) || "Player";
  await store.addPlayer({
    id,
    email,
    name: clean,
    botName: `Bot ${id.slice(2, 7)}`,
    style: "",
    avatar: avatarFromSeed(id),
    inPool: true,
    createdAt: new Date().toISOString(),
    activeVersion: null,
  });
  refreshSite();
  return true;
}

export async function currentPlayer(): Promise<Player | null> {
  const s = await getSession();
  return s ? store.getPlayerByEmail(s.email) : null;
}

/** Every admin page and action starts here; the list is checked each time. */
export async function currentAdmin(): Promise<Session | null> {
  const s = await getSession();
  return s && isAdminEmail(s.email) ? s : null;
}

/** Only paths on this site, so a sign-in link can't send people elsewhere. */
export const safeNext = (v: string | null | undefined) => (v && /^\/(?![/\\])[\w\-/#?=&]*$/.test(v) ? v : "/me");

/** New players start with the guide, unless they were on their way to another page. */
export const landing = (next: string, isNew: boolean) => (isNew && next === "/me" ? "/start" : next);
