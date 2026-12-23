import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Match } from "@/lib/types";
import type { CompactHand } from "@/lib/poker/encode";
import { KEEP_HANDS, type League, type LiveRating, type LogEntry, type Player, type Store } from "./types";

/** League data in Supabase. Tables: supabase/schema.sql. The key stays on the server. */
let client: SupabaseClient | null = null;
function db() {
  client ??= createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, { auth: { persistSession: false, autoRefreshToken: false } });
  return client;
}

function ok<T>(r: { data: T; error: { message: string } | null }): T {
  if (r.error) throw new Error(`Supabase: ${r.error.message}`);
  return r.data;
}

type Row = Record<string, unknown>;
const iso = (v: unknown) => (v ? new Date(v as string).toISOString() : null);

/**
 * "No round being played" is a past time, not null: Supabase re-applies "or"
 * filters to the changed row, so a null-or-past test would report a successful
 * claim as a failed one.
 */
const IDLE = new Date(0).toISOString();

const LEAGUE_COLUMNS: Record<keyof League, string> = {
  state: "state",
  season: "season",
  round: "round",
  roundMinutes: "round_minutes",
  nextRoundAt: "next_round_at",
  lastRoundAt: "last_round_at",
  busyUntil: "busy_until",
};
const toLeague = (r: Row): League => ({
  state: r.state as League["state"],
  season: r.season as number,
  round: r.round as number,
  roundMinutes: r.round_minutes as number,
  nextRoundAt: iso(r.next_round_at),
  lastRoundAt: iso(r.last_round_at),
  busyUntil: iso(r.busy_until) === IDLE ? null : iso(r.busy_until),
});

const PLAYER_COLUMNS: Record<keyof Player, string> = {
  id: "id",
  email: "email",
  name: "name",
  botName: "bot_name",
  style: "style",
  avatar: "avatar",
  inPool: "in_pool",
  createdAt: "created_at",
};
const toPlayer = (r: Row) => Object.fromEntries(Object.entries(PLAYER_COLUMNS).map(([k, c]) => [k, k === "createdAt" ? iso(r[c]) : r[c]])) as Player;
const toRow = (columns: Record<string, string>, value: object) => Object.fromEntries(Object.entries(value).map(([k, v]) => [columns[k], v]));

export const supabaseStore: Store = {
  async getLeague() {
    return toLeague(ok(await db().from("league").select("*").eq("id", 1).single()) as Row);
  },
  async updateLeague(patch, expect) {
    let q = db().from("league").update(toRow(LEAGUE_COLUMNS, "busyUntil" in patch ? { ...patch, busyUntil: patch.busyUntil ?? IDLE } : patch)).eq("id", 1);
    if (expect?.round !== undefined) q = q.eq("round", expect.round);
    if (expect?.state) q = q.eq("state", expect.state);
    if (expect?.idleAt) q = q.lte("busy_until", expect.idleAt);
    const rows = ok(await q.select()) as Row[];
    return rows.length ? toLeague(rows[0]) : null;
  },
  async listPlayers() {
    return (ok(await db().from("players").select("*").order("created_at")) as Row[]).map(toPlayer);
  },
  async getPlayerByEmail(email) {
    const r = ok(await db().from("players").select("*").eq("email", email).maybeSingle()) as Row | null;
    return r ? toPlayer(r) : null;
  },
  async addPlayer(p) {
    ok(await db().from("players").upsert(toRow(PLAYER_COLUMNS, p), { onConflict: "email", ignoreDuplicates: true }));
    return (await this.getPlayerByEmail(p.email))!;
  },
  async updatePlayer(id, patch) {
    ok(await db().from("players").update(toRow(PLAYER_COLUMNS, patch)).eq("id", id));
  },
  async listMatches(limit) {
    return (ok(await db().from("matches").select("data").order("played_at", { ascending: false }).limit(limit)) as { data: Match }[]).map((r) => r.data);
  },
  async getMatch(id) {
    return (ok(await db().from("matches").select("data").eq("id", id).maybeSingle()) as { data: Match } | null)?.data ?? null;
  },
  async getHands(id) {
    return (ok(await db().from("hands").select("data").eq("match_id", id).maybeSingle()) as { data: CompactHand[] } | null)?.data ?? [];
  },
  async listRatings() {
    return (ok(await db().from("ratings").select("data")) as { data: LiveRating }[]).map((r) => r.data);
  },
  async saveRound(r) {
    if ((await this.getLeague()).season !== r.season) return;
    ok(await db().from("matches").insert(r.matches.map((m) => ({ id: m.id, played_at: m.playedAt, data: m }))));
    ok(await db().from("hands").insert(Object.entries(r.hands).map(([match_id, data]) => ({ match_id, data }))));
    ok(await db().from("ratings").upsert(r.ratings.map((x) => ({ bot_id: x.botId, data: x }))));
    const old = ok(await db().from("hands").select("match_id").order("created_at", { ascending: false }).range(KEEP_HANDS, KEEP_HANDS + 99)) as { match_id: string }[];
    if (old.length) ok(await db().from("hands").delete().in("match_id", old.map((x) => x.match_id)));
  },
  async clearResults() {
    ok(await db().from("matches").delete().neq("id", ""));
    ok(await db().from("ratings").delete().neq("bot_id", ""));
  },
  async addLog(e) {
    ok(await db().from("log").insert(e));
  },
  async listLog(limit) {
    const rows = ok(await db().from("log").select("at,who,text").order("at", { ascending: false }).limit(limit)) as LogEntry[];
    return rows.map((r) => ({ ...r, at: iso(r.at)! }));
  },
};
