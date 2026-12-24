import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import type { Match } from "@/lib/types";
import type { CompactHand } from "@/lib/poker/encode";
import { KEEP_HANDS, KEEP_REPORTS_MS, NEW_LEAGUE, type BotVersion, type Job, type League, type LiveRating, type LogEntry, type MatchResult, type Notice, type Player, type PlayerReport, type Store, type WorkerInfo } from "./types";

/**
 * League data in one JSON file, for running the site on a single computer with
 * no accounts to set up. Hosted copies use Supabase instead.
 */
export const DATA_DIR = process.env.LEAGUE_DATA_DIR || path.join(/* turbopackIgnore: true */ process.cwd(), ".data");
const FILE = path.join(DATA_DIR, "league.json");
const HANDS = path.join(DATA_DIR, "hands");
const BOTS = path.join(DATA_DIR, "bots");
const RESULTS = path.join(DATA_DIR, "results");

type Db = {
  league: League;
  players: Player[];
  matches: Match[];
  ratings: LiveRating[];
  log: LogEntry[];
  versions: BotVersion[];
  jobs: Job[];
  workers: WorkerInfo[];
  reports: PlayerReport[];
  notices: Notice[];
};

function read(): Db {
  const saved = existsSync(FILE) ? (JSON.parse(readFileSync(FILE, "utf8")) as Partial<Db>) : {};
  // Files saved by an older copy of the site lack the newer lists and fields.
  return {
    matches: [],
    ratings: [],
    log: [],
    versions: [],
    jobs: [],
    workers: [],
    reports: [],
    notices: [],
    ...saved,
    league: { ...NEW_LEAGUE, ...saved.league },
    players: (saved.players ?? []).map((p) => ({ ...p, activeVersion: p.activeVersion ?? null })),
  };
}

function writeAtomic(file: string, text: string) {
  mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 });
  writeFileSync(file + ".tmp", text, { mode: 0o600 });
  renameSync(file + ".tmp", file);
}

/** Reading, changing and writing happen in one go, so changes never overlap. */
function change<T>(fn: (db: Db) => T): T {
  const db = read();
  const out = fn(db);
  writeAtomic(FILE, JSON.stringify(db));
  return out;
}

const safe = (id: string) => id.replace(/[^a-z0-9-]/g, "");
const handsFile = (id: string) => path.join(HANDS, `${safe(id)}.json`);
const botFile = (id: string) => path.join(BOTS, `${safe(id)}.py`);
const resultFile = (id: string) => path.join(RESULTS, `${safe(id)}.json`);

export const fileStore: Store = {
  async getLeague() {
    return read().league;
  },
  async updateLeague(patch, expect) {
    return change((db) => {
      const l = db.league;
      if (expect?.round !== undefined && l.round !== expect.round) return null;
      if (expect?.state && l.state !== expect.state) return null;
      if (expect?.idleAt && l.busyUntil && l.busyUntil > expect.idleAt) return null;
      db.league = { ...l, ...patch };
      return db.league;
    });
  },
  async listPlayers() {
    return read().players;
  },
  async getPlayerByEmail(email) {
    return read().players.find((p) => p.email === email) ?? null;
  },
  async addPlayer(p) {
    return change((db) => {
      const old = db.players.find((x) => x.email === p.email);
      if (old) return old;
      db.players.push(p);
      return p;
    });
  },
  async updatePlayer(id, patch) {
    return change((db) => {
      const name = patch.botName?.toLowerCase();
      if (name && db.players.some((x) => x.id !== id && x.botName.toLowerCase() === name)) return false;
      const p = db.players.find((x) => x.id === id);
      if (p) Object.assign(p, patch);
      return true;
    });
  },
  async listMatches(limit) {
    return read().matches.slice(0, limit);
  },
  async getMatch(id) {
    return read().matches.find((m) => m.id === id) ?? null;
  },
  async getHands(id) {
    const f = handsFile(id);
    return existsSync(f) ? (JSON.parse(readFileSync(f, "utf8")) as CompactHand[]) : [];
  },
  async listRatings() {
    return read().ratings;
  },
  async saveRound(r) {
    for (const [id, hands] of Object.entries(r.hands)) writeAtomic(handsFile(id), JSON.stringify(hands));
    const dropped = change((db) => {
      if (db.league.season !== r.season) return r.matches;
      const old = db.matches.slice(Math.max(0, KEEP_HANDS - r.matches.length), KEEP_HANDS);
      const again = new Set(r.matches.map((m) => m.id));
      db.matches = [...r.matches, ...db.matches.filter((m) => !again.has(m.id))];
      const changed = new Map(r.ratings.map((x) => [x.botId, x]));
      db.ratings = [...db.ratings.filter((x) => !changed.has(x.botId)), ...r.ratings];
      return old;
    });
    for (const m of dropped) rmSync(handsFile(m.id), { force: true });
  },
  async clearResults() {
    change((db) => {
      db.matches = [];
      db.ratings = [];
      db.reports = [];
      db.jobs = db.jobs.filter((j) => j.kind !== "match");
    });
    rmSync(HANDS, { recursive: true, force: true });
    rmSync(RESULTS, { recursive: true, force: true });
  },

  async addVersion(v, source, check) {
    if (read().versions.some((x) => x.id === v.id)) return false;
    writeAtomic(botFile(v.id), source);
    change((db) => {
      db.versions.push(v);
      db.jobs.push(check);
    });
    return true;
  },
  async listVersions(playerId) {
    return read()
      .versions.filter((v) => v.playerId === playerId)
      .sort((a, b) => b.number - a.number);
  },
  async getVersion(id) {
    return read().versions.find((v) => v.id === id) ?? null;
  },
  async updateVersion(id, patch) {
    change((db) => {
      const v = db.versions.find((x) => x.id === id);
      if (v) Object.assign(v, patch);
    });
  },
  async getSource(id) {
    const f = botFile(id);
    return existsSync(f) ? readFileSync(f, "utf8") : null;
  },
  async dropSource(id) {
    change((db) => {
      const v = db.versions.find((x) => x.id === id);
      if (v) v.hasFile = false;
    });
    rmSync(botFile(id), { force: true });
  },

  async addJobs(jobs) {
    change((db) => {
      const have = new Set(db.jobs.map((j) => j.id));
      db.jobs.push(...jobs.filter((j) => !have.has(j.id)));
    });
  },
  async listJobs() {
    return read().jobs;
  },
  async updateJob(id, patch, expect) {
    return change((db) => {
      const j = db.jobs.find((x) => x.id === id);
      if (!j || j.status !== expect.status) return false;
      if (expect.attempts !== undefined && j.attempts !== expect.attempts) return false;
      if (expect.worker !== undefined && j.worker !== expect.worker) return false;
      Object.assign(j, patch);
      return true;
    });
  },
  async removeJobs(ids) {
    change((db) => {
      db.jobs = db.jobs.filter((j) => !ids.includes(j.id));
    });
    for (const id of ids) rmSync(resultFile(id), { force: true });
  },
  async saveResult(id, result) {
    writeAtomic(resultFile(id), JSON.stringify(result));
  },
  async getResult(id) {
    const f = resultFile(id);
    return existsSync(f) ? (JSON.parse(readFileSync(f, "utf8")) as MatchResult) : null;
  },

  async seeWorker(w) {
    change((db) => {
      db.workers = [...db.workers.filter((x) => x.id !== w.id), w];
    });
  },
  async listWorkers() {
    return read().workers;
  },

  async addReports(reports) {
    const oldest = new Date(Date.now() - KEEP_REPORTS_MS).toISOString();
    change((db) => {
      const again = new Set(reports.map((r) => r.id));
      db.reports = [...reports, ...db.reports.filter((r) => !again.has(r.id) && r.playedAt > oldest)];
    });
  },
  async listReports(playerId, limit) {
    return read()
      .reports.filter((r) => r.playerId === playerId)
      .slice(0, limit);
  },
  async addNotices(notices) {
    change((db) => {
      const have = new Set(db.notices.map((n) => n.id));
      db.notices = [...notices.filter((n) => !have.has(n.id)), ...db.notices];
    });
  },
  async listNotices(playerId, limit) {
    return read()
      .notices.filter((n) => n.playerId === playerId)
      .slice(0, limit);
  },
  async readNotices(playerId) {
    change((db) => {
      for (const n of db.notices) if (n.playerId === playerId) n.read = true;
    });
  },
  async addLog(e) {
    change((db) => {
      db.log = [e, ...db.log].slice(0, 200);
    });
  },
  async listLog(limit) {
    return read().log.slice(0, limit);
  },
};
