/** Runs the league on a real Supabase-style API. CLEARS RESULTS: use a throwaway project, with SUPABASE_TEST=1. */
import { expect, it } from "vitest";
import { supabaseStore as st } from "@/lib/server/supabaseStore";
import { usingSupabase } from "@/lib/server/store";
import { tick, playRound, wakeLeague } from "@/lib/server/runner";
import { claimJob, finishCheck, finishMatch, keepJob } from "@/lib/server/jobs";
import type { CompactHand } from "@/lib/poker/encode";
import { avatarFromSeed } from "@/lib/avatar";
import { createClient } from "@supabase/supabase-js";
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
  expect(await st.addVersion(v(1), "a = 'é'\n")).toBe(true);
  expect(await st.addVersion(v(1), "b")).toBe(false);
  expect(await st.getVersion("p-1-v1")).toEqual(v(1)); expect(await st.getSource("p-1-v1")).toBe("a = 'é'\n");
  const job = { id: "c-p-1-v1", kind: "check" as const, versionId: "p-1-v1", plan: null, status: "waiting" as const, attempts: 0, worker: null, leaseUntil: null, error: null, createdAt: past };
  await st.addJobs([job]); await st.addJobs([job]);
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
  await st.clearResults(); expect(await st.listMatches(5)).toHaveLength(0); expect(await st.getHands(saved.id)).toHaveLength(0);
  const anon = await createClient(process.env.SUPABASE_URL!, process.env.ANON!).from("players").select("*");
  expect(anon.error?.message).toMatch(/permission denied/);
}, 30000);
