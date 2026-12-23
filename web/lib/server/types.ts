import type { AvatarConfig } from "@/lib/avatar";
import type { Match, Rating } from "@/lib/types";
import type { CompactHand } from "@/lib/poker/encode";

export type LeagueState = "stopped" | "running" | "ended";

export type League = {
  state: LeagueState;
  /** Goes up when results are cleared, so old match links never show new matches. */
  season: number;
  round: number;
  roundMinutes: number;
  nextRoundAt: string | null;
  lastRoundAt: string | null;
  /** Set while a round is being played, so two servers never play the same one. */
  busyUntil: string | null;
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
};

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
  updatePlayer(id: string, patch: Partial<Pick<Player, "name" | "botName" | "style" | "avatar" | "inPool">>): Promise<void>;
  listMatches(limit: number): Promise<Match[]>;
  getMatch(id: string): Promise<Match | null>;
  getHands(matchId: string): Promise<CompactHand[]>;
  listRatings(): Promise<LiveRating[]>;
  saveRound(r: RoundResult): Promise<void>;
  clearResults(): Promise<void>;
  addLog(e: LogEntry): Promise<void>;
  listLog(limit: number): Promise<LogEntry[]>;
}

/** Hand logs are the bulky part: only the newest matches keep theirs. */
export const KEEP_HANDS = 1000;
export const NEW_LEAGUE: League = { state: "stopped", season: 1, round: 0, roundMinutes: 15, nextRoundAt: null, lastRoundAt: null, busyUntil: null };
