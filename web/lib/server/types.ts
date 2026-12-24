import type { AvatarConfig } from "@/lib/avatar";
import type { HouseStyle, Match, Rating } from "@/lib/types";
import type { CompactHand } from "@/lib/poker/encode";

export type LeagueState = "stopped" | "running" | "ended";

export type League = {
  state: LeagueState;
  /** Goes up when results are cleared, so old match links never show new matches. */
  season: number;
  round: number;
  roundMinutes: number;
  /** While running, null means: waiting for a player's bot. */
  nextRoundAt: string | null;
  lastRoundAt: string | null;
  /** Set while a round is being played, so two servers never play the same one. */
  busyUntil: string | null;
  /** The round whose tables are with the match worker; null when none is. */
  openRound: number | null;
  /** Organisers close uploads near the end, so the ranking settles on final bots. */
  uploadsOpen: boolean;
};

export type Player = {
  id: string;
  /** Private: only the player and the organisers ever see it. */
  email: string;
  name: string;
  botName: string;
  style: string;
  avatar: AvatarConfig;
  inPool: boolean;
  createdAt: string;
  /** Number of the version that plays; null until one passes its check. */
  activeVersion: number | null;
};

export type CheckReport = {
  problems: { line: number; text: string }[];
  strikes?: number;
  slowestMs?: number;
  bbPer100?: number;
};

/** One uploaded bot.py. The code itself is stored apart and only ever sent to the worker. */
export type BotVersion = {
  id: string;
  playerId: string;
  number: number;
  status: "waiting" | "checking" | "passed" | "rejected";
  size: number;
  sha256: string;
  createdAt: string;
  checkedAt: string | null;
  report: CheckReport | null;
  /** Old files are deleted to save room; such a version can no longer be switched to. */
  hasFile: boolean;
};

export type PlanSeat = { botId: string; house?: HouseStyle; version?: number };
export type MatchPlan = { matchId: string; season: number; round: number; table: number; seats: PlanSeat[] };

/** Work for the match worker. Finished jobs are deleted once their result is saved. */
export type Job = {
  id: string;
  kind: "check" | "match";
  versionId: string | null;
  plan: MatchPlan | null;
  status: "waiting" | "running" | "done" | "failed";
  attempts: number;
  worker: string | null;
  leaseUntil: string | null;
  error: string | null;
  createdAt: string;
};

export type SeatReport = {
  decisions: number;
  strikes: number;
  slowestMs: number;
  lostSessions: number;
  outAt: number | null;
  errors: { hand: number; error: string }[];
};
export type MatchResult = { bbBySession: number[][]; hands: CompactHand[]; totalPot: number; reports: SeatReport[] };

/** What one player sees about one of their matches. Private: errors can quote their code. */
export type PlayerReport = SeatReport & { id: string; playerId: string; matchId: string; round: number; table: number; version: number; place: number; bb: number; playedAt: string };
export type WorkerInfo = { id: string; engine: string; seenAt: string; jobId: string | null };
export type Notice = { id: string; playerId: string; at: string; tone: "good" | "bad" | "info"; text: string; read: boolean };

export type LiveRating = Rating & { bb: number; hands: number };
export type LogEntry = { at: string; who: string; text: string };
export type RoundResult = { season: number; matches: Match[]; hands: Record<string, CompactHand[]>; ratings: LiveRating[] };

export interface Store {
  getLeague(): Promise<League>;
  /** Changes the league only if it still looks as expected; null when it does not. */
  updateLeague(patch: Partial<League>, expect?: { round?: number; state?: LeagueState; idleAt?: string }): Promise<League | null>;
  listPlayers(): Promise<Player[]>;
  getPlayerByEmail(email: string): Promise<Player | null>;
  addPlayer(p: Player): Promise<Player>;
  /** False when another bot already has that name. */
  updatePlayer(id: string, patch: Partial<Pick<Player, "name" | "botName" | "style" | "avatar" | "inPool" | "activeVersion">>): Promise<boolean>;
  listMatches(limit: number): Promise<Match[]>;
  getMatch(id: string): Promise<Match | null>;
  getHands(matchId: string): Promise<CompactHand[]>;
  listRatings(): Promise<LiveRating[]>;
  saveRound(r: RoundResult): Promise<void>;
  /** Deletes matches, ratings, match reports and unfinished match jobs. */
  clearResults(): Promise<void>;

  /** Saves an upload together with the job that checks it. False when that version number is already taken (two uploads at once). */
  addVersion(v: BotVersion, source: string, check: Job): Promise<boolean>;
  /** Newest first. */
  listVersions(playerId: string): Promise<BotVersion[]>;
  getVersion(id: string): Promise<BotVersion | null>;
  updateVersion(id: string, patch: Partial<Pick<BotVersion, "status" | "checkedAt" | "report">>): Promise<void>;
  getSource(versionId: string): Promise<string | null>;
  dropSource(versionId: string): Promise<void>;

  /** Jobs that already exist are left alone. */
  addJobs(jobs: Job[]): Promise<void>;
  /** Oldest first. */
  listJobs(): Promise<Job[]>;
  /** Changes a job only if it still looks as expected; false when it does not. */
  updateJob(id: string, patch: Partial<Job>, expect: { status: Job["status"]; attempts?: number; worker?: string }): Promise<boolean>;
  removeJobs(ids: string[]): Promise<void>;
  saveResult(jobId: string, result: MatchResult): Promise<void>;
  getResult(jobId: string): Promise<MatchResult | null>;

  seeWorker(w: WorkerInfo): Promise<void>;
  listWorkers(): Promise<WorkerInfo[]>;

  addReports(reports: PlayerReport[]): Promise<void>;
  /** Newest first. */
  listReports(playerId: string, limit: number): Promise<PlayerReport[]>;
  /** Notices that already exist are left alone. */
  addNotices(notices: Notice[]): Promise<void>;
  /** Newest first. */
  listNotices(playerId: string, limit: number): Promise<Notice[]>;
  readNotices(playerId: string): Promise<void>;

  addLog(e: LogEntry): Promise<void>;
  listLog(limit: number): Promise<LogEntry[]>;
}

/** Hand logs are the bulky part: only the newest matches keep theirs. */
export const KEEP_HANDS = 1000;
/** Match reports are for finding bugs in the current version, so old ones go. */
export const KEEP_REPORTS_MS = 3 * 86_400_000;
export const NEW_LEAGUE: League = { state: "stopped", season: 1, round: 0, roundMinutes: 15, nextRoundAt: null, lastRoundAt: null, busyUntil: null, openRound: null, uploadsOpen: true };
