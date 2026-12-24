/** Runs the league on a real Supabase-style API. CLEARS RESULTS: use a throwaway project, with SUPABASE_TEST=1. */
import { expect, it } from "vitest";
import { supabaseStore as st } from "@/lib/server/supabaseStore";
import { usingSupabase } from "@/lib/server/store";
import { tick, playRound, tellResults, wakeLeague } from "@/lib/server/runner";
import { claimJob, finishCheck, finishMatch, keepJob } from "@/lib/server/jobs";
import { uploadBot } from "@/lib/server/bots";
import type { CompactHand } from "@/lib/poker/encode";
import { avatarFromSeed } from "@/lib/avatar";
import { createClient } from "@supabase/supabase-js";
import { newRating } from "@/lib/server/ratings";
import { KEEP_HANDS } from "@/lib/server/types";

const ok = (r: { error: unknown }) => expect(r.error).toBeNull();
it.skipIf(!process.env.SUPABASE_TEST)("runs the league on supabase", async () => {
  expect(usingSupabase).toBe(true);
  const past = new Date(Date.now() - 1000).toISOString();
  const p = (id: string, email: string) => ({ id, email, name: "X", botName: id, style: "", avatar: avatarFromSeed(id), inPool: true, createdAt: past, activeVersion: null });
  await st.addPlayer(p("p-1", "x@iiitdmj.ac.in"));
  expect(await st.addPlayer(p("p-2", "x@iiitdmj.ac.in"))).toEqual(p("p-1", "x@iiitdmj.ac.in"));
  await st.updatePlayer("p-1", { botName: "New", inPool: false });
  expect((await st.listPlayers())[0]).toMatchObject({ botName: "New", inPool: false });
  await st.updateLeague({ state: "running", nextRoundAt: past });
  expect((await Promise.all([tick(), tick()])).some(Boolean)).toBe(false); // no player's bot yet
  expect(await st.getLeague()).toMatchObject({ round: 0, state: "running", nextRoundAt: null, openRound: null });
  await st.addLog({ at: past, who: "a", text: "t" }); expect(await st.listLog(5)).toEqual([{ at: past, who: "a", text: "t" }]);

  // Uploads, the job queue and a round for the match worker.
  const v = (n: number) => ({ id: `p-1-v${n}`, playerId: "p-1", number: n, status: "waiting" as const, size: 3, sha256: "s", createdAt: past, checkedAt: null, report: null, hasFile: true });
  const job = { id: "c-p-1-v1", kind: "check" as const, versionId: "p-1-v1", plan: null, status: "waiting" as const, attempts: 0, worker: null, leaseUntil: null, error: null, createdAt: past };
  expect(await st.addVersion(v(1), "a = 'é'\n", job)).toBe(true);
  expect(await st.addVersion(v(1), "b", job)).toBe(false);
  await st.addJobs([job]); // already there
  expect(await st.getVersion("p-1-v1")).toEqual(v(1)); expect(await st.getSource("p-1-v1")).toBe("a = 'é'\n");
  expect(await st.listJobs()).toEqual([job]);
  const claims = await Promise.all(["a", "b", "c"].map((w) => claimJob(w)));
  const got = claims.filter(Boolean); expect(got).toHaveLength(1);
  expect((await st.getVersion("p-1-v1"))!.status).toBe("checking");
  expect(await keepJob(job.id, "nobody")).toBe(false); expect(await keepJob(job.id, got[0]!.worker!)).toBe(true);
  expect(await finishCheck(job.id, got[0]!.worker!, true, { problems: [], strikes: 1 })).toBe(true);
  expect(await st.listJobs()).toHaveLength(0);
  expect((await st.getPlayerByEmail("x@iiitdmj.ac.in"))!.activeVersion).toBe(1);
  expect((await st.listNotices("p-1", 5)).map((n) => [n.read, n.tone])).toEqual([[false, "good"]]);
  await st.readNotices("p-1"); expect((await st.listNotices("p-1", 5))[0].read).toBe(true);
  await st.updatePlayer("p-1", { inPool: true });
  await wakeLeague();
  expect((await Promise.all([tick(), tick(), tick()])).filter(Boolean).length).toBeGreaterThan(0);
  const open = await st.getLeague(); expect(open).toMatchObject({ round: 1, openRound: 1 });
  expect(await playRound(open)).toBe(false);
  const m = (await claimJob("a"))!; expect(m.plan!.seats).toHaveLength(6);
  const hands = Array.from({ length: 600 }, (_, i): CompactHand => [1, i + 1, 0, "AsKdQhQc2s2d3s3d4s4d5s5d", "", "0p1 1p2", "0:3"]);
  const report = { decisions: 9, strikes: 0, slowestMs: 1, lostSessions: 0, outAt: null, errors: [] };
  const done = { bbBySession: [5, 3, 1, -1, -3, -5].map((x) => Array(6).fill(x)), hands, totalPot: 9, reports: Array(6).fill(report) };
  expect(await finishMatch(m.id, "a", done)).toBe(true);
  expect((await Promise.all([tick(), tick(), tick()])).filter(Boolean)).toHaveLength(1);
  expect(await st.getLeague()).toMatchObject({ openRound: null, busyUntil: null, uploadsOpen: true });
  expect(await st.listJobs()).toHaveLength(0); expect(await st.listReports("p-1", 5)).toHaveLength(1);
  expect((await st.listRatings()).find((x) => x.botId === "p-1")!.matches).toBe(1);
  const [saved] = await st.listMatches(10); expect(saved.round).toBe(1);
  expect(await st.getHands(saved.id)).toEqual(hands); expect((await st.getMatch(saved.id))!.id).toBe(saved.id); expect(await st.getMatch("nope")).toBeNull();
  await st.dropSource("p-1-v1"); expect(await st.getSource("p-1-v1")).toBeNull(); expect((await st.getVersion("p-1-v1"))!.hasFile).toBe(false);
  const seen = { id: "w", engine: "e", seenAt: past, jobId: null }; await st.seeWorker(seen); await st.seeWorker(seen); expect(await st.listWorkers()).toEqual([seen]);
  for (const t of ["versions", "bot_files", "jobs", "job_results", "workers", "reports", "notices"]) {
    expect((await createClient(process.env.SUPABASE_URL!, process.env.ANON!).from(t).select("*")).error?.message, t).toMatch(/permission denied/);
  }
  // The API returns at most 1000 rows at a time; the league must still see every bot.
  const many = Array.from({ length: 1205 }, (_, i) => newRating(`many-${i}`));
  await st.saveRound({ season: 1, matches: [], hands: {}, ratings: many });
  expect((await st.listRatings()).filter((r) => r.botId.startsWith("many-"))).toHaveLength(1205);
  // However big the round, only the newest matches keep their hands.
  const lots = Array.from({ length: KEEP_HANDS + 150 }, (_, i) => ({ ...saved, id: `old-${i}` }));
  await st.saveRound({ season: 1, matches: lots, hands: Object.fromEntries(lots.map((x) => [x.id, hands.slice(0, 1)])), ratings: [] });
  const admin = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!);
  expect((await admin.from("hands").select("*", { count: "exact", head: true })).count).toBe(KEEP_HANDS);
  // An upload is saved whole or not at all: the version, its code and its check.
  const check = (n: number) => ({ ...job, id: `c-p-1-v${n}`, versionId: `p-1-v${n}` });
  await expect(st.addVersion(v(2), null as unknown as string, check(2))).rejects.toThrow();
  await expect(st.addVersion(v(2), "x", { ...check(2), versionId: "nobody" })).rejects.toThrow();
  expect(await st.getVersion("p-1-v2")).toBeNull(); expect(await st.getSource("p-1-v2")).toBeNull();
  // Two players cannot take the same name, however they write it.
  const leaver = await st.addPlayer(p("p-3", "y@iiitdmj.ac.in"));
  expect(await st.updatePlayer("p-3", { botName: "NEW" })).toBe(false);
  expect(await st.updatePlayer("p-3", { botName: "Other" })).toBe(true);
  // An account deleted while its match is being played does not hold up the round.
  expect((await uploadBot(leaver, "bot.py", new TextEncoder().encode("z"))).ok).toBe(true);
  const c = (await claimJob("a"))!; expect(c.versionId).toBe("p-3-v1");
  await finishCheck(c.id, "a", true, { problems: [] });
  expect(await playRound(await st.getLeague())).toBe(true);
  const last = (await claimJob("a"))!; expect(last.plan!.seats.some((x) => x.botId === "p-3")).toBe(true);
  expect(await finishMatch(last.id, "a", done)).toBe(true);
  ok(await admin.from("players").delete().eq("id", "p-3"));
  expect(await tick()).toBe(true);
  expect((await st.getLeague()).openRound).toBeNull(); expect(await st.listReports("p-1", 5)).toHaveLength(2);
  await tellResults([{ botId: "p-3" }, { botId: "p-1" }]);
  expect((await st.listNotices("p-1", 1))[0].text).toMatch(/champion/);
  // A player can only play a version that exists, and deleting a player removes what is theirs.
  await expect(st.updatePlayer("p-1", { activeVersion: 9 })).rejects.toThrow(/active_version/);
  expect((await createClient(process.env.SUPABASE_URL!, process.env.ANON!).rpc("prune_hands", { keep: 0 })).error?.message).toMatch(/permission denied/);

  await st.clearResults(); expect(await st.listMatches(5)).toHaveLength(0); expect(await st.getHands(saved.id)).toHaveLength(0);
  const anon = await createClient(process.env.SUPABASE_URL!, process.env.ANON!).from("players").select("*");
  expect(anon.error?.message).toMatch(/permission denied/);
  ok(await admin.from("players").delete().eq("id", "p-1"));
  expect(await st.listVersions("p-1")).toHaveLength(0); expect(await st.listNotices("p-1", 5)).toHaveLength(0);
}, 30000);
