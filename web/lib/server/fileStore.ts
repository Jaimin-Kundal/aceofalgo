import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import type { Match } from "@/lib/types";
import type { CompactHand } from "@/lib/poker/encode";
import { KEEP_HANDS, NEW_LEAGUE, type League, type LiveRating, type LogEntry, type Player, type Store } from "./types";

/**
 * League data in one JSON file, for running the site on a single computer with
 * no accounts to set up. Hosted copies use Supabase instead.
 */
export const DATA_DIR = process.env.LEAGUE_DATA_DIR || path.join(/* turbopackIgnore: true */ process.cwd(), ".data");
const FILE = path.join(DATA_DIR, "league.json");
const HANDS = path.join(DATA_DIR, "hands");

type Db = { league: League; players: Player[]; matches: Match[]; ratings: LiveRating[]; log: LogEntry[] };

function read(): Db {
  if (!existsSync(FILE)) return { league: { ...NEW_LEAGUE }, players: [], matches: [], ratings: [], log: [] };
  return JSON.parse(readFileSync(FILE, "utf8")) as Db;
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

const handsFile = (id: string) => path.join(HANDS, `${id.replace(/[^a-z0-9-]/g, "")}.json`);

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
    change((db) => {
      const p = db.players.find((x) => x.id === id);
      if (p) Object.assign(p, patch);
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
      db.matches = [...r.matches, ...db.matches];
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
    });
    rmSync(HANDS, { recursive: true, force: true });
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
