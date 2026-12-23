import { event } from "@/config/event";
import type { CompactHand } from "@/lib/poker/encode";
import type { CheckReport, MatchResult, SeatReport } from "./types";

/**
 * Reads what the worker sends. The worker is ours, but a bug there must not
 * leave broken data on every page, so shapes are checked before saving.
 */
const { seats: SEATS, sessionsPerMatch: SESSIONS, handsPerMatch: HANDS } = event.rules;

const num = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const text = (v: unknown, max: number) => String(v ?? "").slice(0, max);
type Raw = Record<string, unknown>;

function seatReport(v: unknown): SeatReport | null {
  const r = v as Raw | null;
  if (!r || !num(r.decisions) || !num(r.strikes) || !num(r.slowestMs) || !num(r.lostSessions)) return null;
  const errors = list(r.errors)
    .slice(0, 8)
    .map((e) => ({ hand: Number((e as Raw).hand) || 0, error: text((e as Raw).error, 400) }));
  return { decisions: r.decisions, strikes: r.strikes, slowestMs: r.slowestMs, lostSessions: r.lostSessions, outAt: num(r.outAt) ? r.outAt : null, errors };
}

const isHand = (h: unknown): h is CompactHand => Array.isArray(h) && h.length === 7 && h.slice(0, 3).every(num) && h.slice(3).every((x) => typeof x === "string");

export function readResult(v: unknown): MatchResult | null {
  const r = v as Raw | null;
  const bb = list(r?.bbBySession);
  const hands = list(r?.hands);
  const reports = list(r?.reports).map(seatReport);
  if (bb.length !== SEATS || !bb.every((s) => Array.isArray(s) && s.length === SESSIONS && s.every(num))) return null;
  if (hands.length !== HANDS || !hands.every(isHand)) return null;
  if (reports.length !== SEATS || reports.includes(null) || !num(r!.totalPot)) return null;
  return { bbBySession: bb as number[][], hands: hands as CompactHand[], totalPot: r!.totalPot, reports: reports as SeatReport[] };
}

export function readCheck(v: unknown): { ok: boolean; report: CheckReport } | null {
  const r = v as Raw | null;
  if (typeof r?.ok !== "boolean") return null;
  const problems = list(r.problems)
    .slice(0, 20)
    .map((p) => ({ line: Number((p as Raw).line) || 0, text: text((p as Raw).text, 400) }));
  const optional = (k: string) => (num(r[k]) ? { [k]: r[k] } : {});
  return { ok: r.ok, report: { problems, ...optional("strikes"), ...optional("slowestMs"), ...optional("bbPer100") } };
}
