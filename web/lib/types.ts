/**
 * League data shapes. Phase 1 reads them from JSON in data/; later the same
 * shapes come from Supabase tables with the same names.
 *
 * Cards are two-character strings: rank (2-9, T, J, Q, K, A) then suit
 * (s, h, d, c), e.g. "As", "Td".
 */

import type { AvatarConfig } from "./avatar";

export type Bot = {
  id: string;
  name: string;
  /** Who runs it: a player's name, "House" or "Demo". */
  owner: string;
  style: string; // one-line description
  isHouse: boolean;
  houseLevel?: number;
  icon: string; // id of one of our own SVG icons
  /** Built-in demo entries that play until the first player's bot is accepted. */
  isSample?: boolean;
  /** A registered player's bot. */
  isPlayer?: boolean;
  /** Version of the player's bot that plays; missing until one passes its check. */
  version?: number;
  avatar?: AvatarConfig;
  /** Which house style a sample bot is built on, and its tuned settings. */
  base?: HouseStyle;
  params?: Record<string, number>;
};

export type HouseStyle = "random" | "station" | "rock" | "maniac" | "shark";

export type Rating = {
  botId: string;
  rating: number;
  matches: number;
  cautious: number; // rating - 2 * 350 / sqrt(1 + matches)
  bbPer100: number;
  last5: number[]; // placements 1-6
  history: { round: number; rating: number }[];
  badges: number[]; // house levels beaten
  peak: number;
};

export type MatchSeat = {
  botId: string;
  place: number;
  bbWon: number;
  bbBySession: number[];
  ratingChange?: number;
};

export type Match = {
  id: string;
  kind: "league" | "exhibition";
  round?: number;
  table?: number;
  playedAt: string; // ISO date-time
  /**
   * seats[i] is the bot that sits at seat i in session 1. In session s
   * (1-based) that bot sits at seat (i + s - 1) % 6.
   */
  seats: MatchSeat[];
  handCount: number;
  /** Sum of every pot in the match, in chips. */
  totalPot?: number;
};

export type Street = "preflop" | "flop" | "turn" | "river";
export type ActionKind = "post" | "fold" | "check" | "call" | "raise" | "allin";

export type Action = {
  seat: number;
  street: Street;
  kind: ActionKind;
  amount: number; // total bet on this street after the action
};

export type HandResult = { seat: number; won: number; handName?: string };

export type Hand = {
  matchId: string;
  session: number; // 1-6
  index: number; // hand number within the match, 1-600
  button: number; // seat 0-5
  holeCards: [string, string][]; // by seat
  board: string[]; // up to 5
  actions: Action[];
  result: HandResult[];
};

/** A hand as the match page lists it, without the full action log. */
export type HandSummary = {
  index: number;
  session: number;
  winners: { seat: number; botId: string; won: number; handName?: string }[];
  pot: number;
  showdown: boolean;
};

export type BenchmarkRow = {
  botId: string;
  /** bb/100 against house levels 0-4, by level. */
  byLevel: number[];
};

export type LeagueMeta = {
  updatedAt: string;
  rounds: number;
  /** True until the first live round has been played. */
  sample: boolean;
  state: "stopped" | "running" | "ended";
  season: number;
  nextRoundAt: string | null;
  roundMinutes: number;
  uploadsOpen: boolean;
};
