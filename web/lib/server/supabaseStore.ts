import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Match } from "@/lib/types";
import type { CompactHand } from "@/lib/poker/encode";
import { KEEP_HANDS, KEEP_REPORTS_MS, type BotVersion, type Job, type League, type LiveRating, type LogEntry, type MatchResult, type Notice, type Player, type PlayerReport, type Store, type WorkerInfo } from "./types";

/** League data in Supabase. Tables: supabase/migrations. The key stays on the server. */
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

/** Supabase answers with at most 1000 rows and does not say when it left some out, so long lists are read in pages. */
const PAGE = 1000;
async function all(page: (from: number, to: number) => PromiseLike<{ data: unknown; error: { message: string } | null }>): Promise<Row[]> {
  const rows: Row[] = [];
  for (;;) {
    const next = ok(await page(rows.length, rows.length + PAGE - 1)) as Row[];
    rows.push(...next);
    if (next.length < PAGE) return rows;
  }
}
/** Postgres refused a second row with the same unique value. */
const TAKEN = "23505";
/** Hands of this many matches are sent at a time; a big round is several megabytes. */
const HANDS_AT_ONCE = 20;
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
  openRound: "open_round",
  uploadsOpen: "uploads_open",
};
const toLeague = (r: Row): League => ({
  state: r.state as League["state"],
  season: r.season as number,
  round: r.round as number,
  roundMinutes: r.round_minutes as number,
  nextRoundAt: iso(r.next_round_at),
  lastRoundAt: iso(r.last_round_at),
  busyUntil: iso(r.busy_until) === IDLE ? null : iso(r.busy_until),
  openRound: r.open_round as number | null,
  uploadsOpen: r.uploads_open as boolean,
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
  activeVersion: "active_version",
};
const VERSION_COLUMNS: Record<keyof BotVersion, string> = {
  id: "id",
  playerId: "player_id",
  number: "number",
  status: "status",
  size: "size",
  sha256: "sha256",
  createdAt: "created_at",
  checkedAt: "checked_at",
  report: "report",
  hasFile: "has_file",
};
const JOB_COLUMNS: Record<keyof Job, string> = {
  id: "id",
  kind: "kind",
  versionId: "version_id",
  plan: "plan",
  status: "status",
  attempts: "attempts",
  worker: "worker",
  leaseUntil: "lease_until",
  error: "error",
  createdAt: "created_at",
};
const WORKER_COLUMNS: Record<keyof WorkerInfo, string> = { id: "id", engine: "engine", seenAt: "seen_at", jobId: "job_id" };
const NOTICE_COLUMNS: Record<keyof Notice, string> = { id: "id", playerId: "player_id", at: "at", tone: "tone", text: "text", read: "read" };

const TIMES = new Set(["createdAt", "checkedAt", "leaseUntil", "seenAt", "at"]);
const fromRow = <T>(columns: Record<string, string>, r: Row) => Object.fromEntries(Object.entries(columns).map(([k, c]) => [k, TIMES.has(k) ? iso(r[c]) : r[c]])) as T;
const toPlayer = (r: Row) => fromRow<Player>(PLAYER_COLUMNS, r);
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
    return (await all((a, b) => db().from("players").select("*").order("created_at").order("id").range(a, b))).map(toPlayer);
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
    const r = await db().from("players").update(toRow(PLAYER_COLUMNS, patch)).eq("id", id);
    if (r.error?.code === TAKEN) return false;
    ok(r);
    return true;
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
    return (await all((a, b) => db().from("ratings").select("data").order("bot_id").range(a, b))).map((r) => r.data as LiveRating);
  },
  async saveRound(r) {
    if ((await this.getLeague()).season !== r.season) return;
    // Safe to repeat: a round interrupted halfway is saved again from the start.
    ok(await db().from("matches").upsert(r.matches.map((m) => ({ id: m.id, played_at: m.playedAt, data: m }))));
    const hands = Object.entries(r.hands).map(([match_id, data]) => ({ match_id, data }));
    for (let i = 0; i < hands.length; i += HANDS_AT_ONCE) ok(await db().from("hands").upsert(hands.slice(i, i + HANDS_AT_ONCE)));
    ok(await db().from("ratings").upsert(r.ratings.map((x) => ({ bot_id: x.botId, data: x }))));
    ok(await db().rpc("prune_hands", { keep: KEEP_HANDS }));
  },
  async clearResults() {
    ok(await db().from("matches").delete().neq("id", ""));
    ok(await db().from("ratings").delete().neq("bot_id", ""));
    ok(await db().from("reports").delete().neq("id", ""));
    ok(await db().from("jobs").delete().eq("kind", "match"));
  },

  async addVersion(v, source, check) {
    const r = await db().rpc("add_version", { version: toRow(VERSION_COLUMNS, v), source, job: toRow(JOB_COLUMNS, check) });
    if (r.error?.code === TAKEN) return false;
    ok(r);
    return true;
  },
  async listVersions(playerId) {
    return (ok(await db().from("versions").select("*").eq("player_id", playerId).order("number", { ascending: false })) as Row[]).map((r) => fromRow<BotVersion>(VERSION_COLUMNS, r));
  },
  async getVersion(id) {
    const r = ok(await db().from("versions").select("*").eq("id", id).maybeSingle()) as Row | null;
    return r ? fromRow<BotVersion>(VERSION_COLUMNS, r) : null;
  },
  async updateVersion(id, patch) {
    ok(await db().from("versions").update(toRow(VERSION_COLUMNS, patch)).eq("id", id));
  },
  async getSource(id) {
    return (ok(await db().from("bot_files").select("source").eq("version_id", id).maybeSingle()) as { source: string } | null)?.source ?? null;
  },
  async dropSource(id) {
    ok(await db().from("versions").update({ has_file: false }).eq("id", id));
    ok(await db().from("bot_files").delete().eq("version_id", id));
  },

  async addJobs(jobs) {
    ok(await db().from("jobs").upsert(jobs.map((j) => toRow(JOB_COLUMNS, j)), { onConflict: "id", ignoreDuplicates: true }));
  },
  async listJobs() {
    return (await all((a, b) => db().from("jobs").select("*").order("created_at").order("id").range(a, b))).map((r) => fromRow<Job>(JOB_COLUMNS, r));
  },
  async updateJob(id, patch, expect) {
    // Supabase re-applies these filters to the changed row, so ask for the count instead of the row.
    let q = db().from("jobs").update(toRow(JOB_COLUMNS, patch), { count: "exact" }).eq("id", id).eq("status", expect.status);
    if (expect.attempts !== undefined) q = q.eq("attempts", expect.attempts);
    if (expect.worker !== undefined) q = q.eq("worker", expect.worker);
    const r = await q;
    ok(r);
    return r.count === 1;
  },
  async removeJobs(ids) {
    if (ids.length) ok(await db().from("jobs").delete().in("id", ids));
  },
  async saveResult(job_id, data) {
    ok(await db().from("job_results").upsert({ job_id, data }));
  },
  async getResult(id) {
    return (ok(await db().from("job_results").select("data").eq("job_id", id).maybeSingle()) as { data: MatchResult } | null)?.data ?? null;
  },

  async seeWorker(w) {
    ok(await db().from("workers").upsert(toRow(WORKER_COLUMNS, w)));
  },
  async listWorkers() {
    return (ok(await db().from("workers").select("*")) as Row[]).map((r) => fromRow<WorkerInfo>(WORKER_COLUMNS, r));
  },

  async addReports(reports) {
    ok(await db().from("reports").upsert(reports.map((r) => ({ id: r.id, player_id: r.playerId, played_at: r.playedAt, data: r }))));
    ok(await db().from("reports").delete().lt("played_at", new Date(Date.now() - KEEP_REPORTS_MS).toISOString()));
  },
  async listReports(playerId, limit) {
    return (ok(await db().from("reports").select("data").eq("player_id", playerId).order("played_at", { ascending: false }).limit(limit)) as { data: PlayerReport }[]).map((r) => r.data);
  },
  async addNotices(notices) {
    if (notices.length) ok(await db().from("notices").upsert(notices.map((n) => toRow(NOTICE_COLUMNS, n)), { onConflict: "id", ignoreDuplicates: true }));
  },
  async listNotices(playerId, limit) {
    return (ok(await db().from("notices").select("*").eq("player_id", playerId).order("at", { ascending: false }).limit(limit)) as Row[]).map((r) => fromRow<Notice>(NOTICE_COLUMNS, r));
  },
  async readNotices(playerId) {
    ok(await db().from("notices").update({ read: true }).eq("player_id", playerId).eq("read", false));
  },
  async addLog(e) {
    ok(await db().from("log").insert(e));
  },
  async listLog(limit) {
    const rows = ok(await db().from("log").select("at,who,text").order("at", { ascending: false }).limit(limit)) as LogEntry[];
    return rows.map((r) => ({ ...r, at: iso(r.at)! }));
  },
};
