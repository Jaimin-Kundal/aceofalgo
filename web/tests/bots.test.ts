import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { NextRequest } from "next/server";
import { avatarFromSeed } from "@/lib/avatar";
import engine from "@/config/engine.json";
import type { Player, PlanSeat, Store } from "@/lib/server/types";

/** From an upload to the leaderboard, with a pretend worker. The real one: tests/test_worker.py. */
const dir = mkdtempSync(path.join(tmpdir(), "aoa-bots-"));
let store: Store;
let runner: typeof import("@/lib/server/runner");
let jobs: typeof import("@/lib/server/jobs");
let bots: typeof import("@/lib/server/bots");
let seating: typeof import("@/lib/server/seating");
let data: typeof import("@/lib/data");
let api: typeof import("@/app/api/worker/route");
let input: typeof import("@/lib/server/workerInput");
const TOKEN = "t".repeat(40);

beforeAll(async () => {
  process.env.LEAGUE_DATA_DIR = dir;
  process.env.WORKER_TOKEN = TOKEN;
  delete process.env.SUPABASE_URL;
  store = (await import("@/lib/server/store")).store;
  runner = await import("@/lib/server/runner");
  jobs = await import("@/lib/server/jobs");
  bots = await import("@/lib/server/bots");
  seating = await import("@/lib/server/seating");
  data = await import("@/lib/data");
  api = await import("@/app/api/worker/route");
  input = await import("@/lib/server/workerInput");
});
beforeEach(() => rmSync(dir, { recursive: true, force: true }));
afterAll(() => rmSync(dir, { recursive: true, force: true }));

const code = (text = "x = 1\n") => new TextEncoder().encode(text);
async function player(id: string): Promise<Player> {
  const p = { id, email: `${id}@iiitdmj.ac.in`, name: id, botName: id, style: "", avatar: avatarFromSeed(id), inPool: true, createdAt: new Date().toISOString(), activeVersion: null };
  return store.addPlayer(p);
}
const me = async (id: string) => (await store.listPlayers()).find((p) => p.id === id)!;
/** Lets the upload wait pass. */
const later = async (id: string) => {
  const v = (await store.listVersions(id))[0];
  (v as { createdAt: string }).createdAt = new Date(Date.now() - 3600_000).toISOString();
  await store.updateVersion(v.id, { ...v });
};
const report = (over = {}) => ({ decisions: 900, strikes: 0, slowestMs: 12, lostSessions: 0, outAt: null, errors: [], ...over });
const hands = Array.from({ length: 600 }, (_, i) => [1, i + 1, 0, "AsKdQhQc2s2d3s3d4s4d5s5d", "", "0p1 1p2", "0:3"]);
const result = (over: object[] = []) => ({ bbBySession: [5, 3, 1, -1, -3, -5].map((v) => Array(6).fill(v)), hands, totalPot: 1800, reports: Array.from({ length: 6 }, (_, i) => report(over[i])) });

async function accepted(id: string) {
  const p = await player(id);
  expect(await bots.uploadBot(p, "bot.py", code(`# ${id}\n`))).toMatchObject({ ok: true });
  const job = (await jobs.claimJob("w"))!;
  expect(job.versionId).toBe(`${id}-v1`);
  await jobs.finishCheck(job.id, "w", true, { problems: [] });
}
const call = async (body: object, token = TOKEN) => {
  const r = await api.POST({ headers: new Headers({ authorization: `Bearer ${token}` }), json: async () => body } as unknown as NextRequest);
  return { status: r.status, body: await r.json() };
};

describe("uploads", () => {
  it("refuses files that cannot be a bot, before saving anything", async () => {
    const p = await player("p-a");
    for (const [name, bytes, words] of [
      ["bot.zip", code(), /ending in .py/],
      ["bot.py", new Uint8Array(), /empty/],
      ["bot.py", new Uint8Array(1024 * 1024 + 1), /limit is 1 MB/],
      ["bot.py", new Uint8Array([0xff, 0xfe, 0x41]), /plain text/],
      ["bot.py", code("a\0b"), /plain text/],
    ] as const) {
      expect((await bots.uploadBot(p, name, bytes)).message).toMatch(words);
    }
    expect(await store.listVersions("p-a")).toHaveLength(0);
  });

  it("makes players wait between uploads and spots the same file", async () => {
    const p = await player("p-a");
    expect((await bots.uploadBot(p, "bot.py", code())).ok).toBe(true);
    expect((await bots.uploadBot(p, "bot.py", code())).message).toMatch(/same file as version 1/);
    expect((await bots.uploadBot(p, "bot.py", code("y"))).message).toMatch(/again in 10 min/);
    await later("p-a");
    expect((await bots.uploadBot(p, "bot.py", code("y"))).ok).toBe(true);
    expect((await store.listVersions("p-a")).map((v) => v.number)).toEqual([2, 1]);
  });

  it("keeps the old bot playing when a new version is rejected, and can go back", async () => {
    await accepted("p-a");
    expect((await me("p-a")).activeVersion).toBe(1);
    for (const ok of [false, true]) {
      await later("p-a");
      await bots.uploadBot(await me("p-a"), "bot.py", code(`v ${ok}`));
      const job = (await jobs.claimJob("w"))!;
      expect((await store.getVersion(job.versionId!))!.status).toBe("checking");
      expect(await jobs.finishCheck(job.id, "w", ok, { problems: ok ? [] : [{ line: 3, text: "oops" }] })).toBe(true);
      expect((await me("p-a")).activeVersion).toBe(ok ? 3 : 1);
    }
    expect((await bots.useVersion(await me("p-a"), 2)).ok).toBe(false);
    expect((await bots.useVersion(await me("p-a"), 1)).ok).toBe(true);
    expect((await me("p-a")).activeVersion).toBe(1);
    const said = (await store.listNotices("p-a", 9)).map((n) => n.text);
    expect(said).toEqual(["Version 3 passed its check and plays from the next round.", "Version 2 did not pass its check. Version 1 keeps playing.", "Version 1 passed its check and plays from the next round."]);
  });

  it("deletes old files but never the one that plays", async () => {
    await accepted("p-a");
    for (let i = 0; i < 6; i++) {
      await later("p-a");
      expect((await bots.uploadBot(await me("p-a"), "bot.py", code(`n${i}`))).ok).toBe(true);
    }
    const kept = (await store.listVersions("p-a")).filter((v) => v.hasFile).map((v) => v.number);
    expect(kept).toEqual([7, 6, 5, 4, 3, 1]);
    expect(await store.getSource("p-a-v2")).toBeNull();
    expect(await store.getSource("p-a-v1")).toBe("# p-a\n");
  });

  it("stays shut when uploads are closed, the league has ended or the player is out", async () => {
    await accepted("p-a");
    await later("p-a");
    await store.updateLeague({ uploadsOpen: false });
    expect((await bots.uploadBot(await me("p-a"), "bot.py", code("z"))).message).toMatch(/closed/);
    expect((await bots.useVersion(await me("p-a"), 1)).message).toMatch(/closed/);
    await store.updateLeague({ uploadsOpen: true, state: "ended" });
    expect((await bots.uploadBot(await me("p-a"), "bot.py", code("z"))).message).toMatch(/ended/);
    await store.updateLeague({ state: "running" });
    await store.updatePlayer("p-a", { inPool: false });
    expect((await bots.uploadBot(await me("p-a"), "bot.py", code("z"))).message).toMatch(/organiser/);
  });
});

describe("a running league without bots", () => {
  it("starts its first round when the first upload passes", async () => {
    await store.updateLeague({ state: "running", nextRoundAt: new Date(0).toISOString() });
    expect(await runner.tick()).toBe(false);
    expect((await data.getMeta()).nextRoundAt).toBeNull();
    expect(await data.getRatings()).toEqual([]);
    expect(await data.getMatches()).toEqual([]);
    await accepted("p-a");
    expect(await runner.tick()).toBe(true);
    expect((await store.getLeague()).openRound).toBe(1);
  });
});

describe("the job queue", () => {
  it("gives each job to one worker and takes it back when the worker vanishes", async () => {
    const p = await player("p-a");
    await bots.uploadBot(p, "bot.py", code());
    const [a, b] = await Promise.all([jobs.claimJob("one"), jobs.claimJob("two")]);
    expect([a, b].filter(Boolean)).toHaveLength(1);
    const [id, owner] = [(a ?? b)!.id, a ? "one" : "two"];
    expect(await jobs.keepJob(id, "someone else")).toBe(false);
    for (let i = 1; i <= 3; i++) {
      await store.updateJob(id, { leaseUntil: new Date(0).toISOString() }, { status: "running" });
      const again = await jobs.claimJob("three");
      if (i < 3) expect(again!.attempts).toBe(i + 1);
      else expect(again).toBeNull();
    }
    expect(await jobs.finishCheck(id, owner, true, { problems: [] })).toBe(false);
    expect((await store.listJobs())[0].status).toBe("failed");
    expect(await jobs.retryFailed()).toBe(1);
    expect((await jobs.claimJob("four"))!.id).toBe(id);
  });

  it("checks uploads before playing matches", async () => {
    await accepted("p-a");
    await runner.playRound(await store.getLeague());
    await bots.uploadBot(await player("p-b"), "bot.py", code("b"));
    expect((await jobs.claimJob("w"))!.kind).toBe("check");
    expect((await jobs.claimJob("w"))!.kind).toBe("match");
  });
});

describe("rounds with players", () => {
  const ids = Array.from({ length: 8 }, (_, i) => `p-${i}`);

  it("seats every accepted bot, then saves ratings once all tables are done", async () => {
    for (const id of ids) await accepted(id);
    await player("p-new"); // no bot yet
    await store.updateLeague({ state: "running", nextRoundAt: new Date(0).toISOString() });
    expect(await runner.tick()).toBe(true);
    expect(await runner.playRound(await store.getLeague())).toBe(false);
    const first = (await jobs.claimJob("w"))!;
    const second = (await jobs.claimJob("w"))!;
    const seats = [first, second].map((j) => j.plan!.seats);
    const count = (s: PlanSeat[]) => s.filter((x) => x.version).length;
    expect(seats.map(count)).toEqual([4, 4]);
    expect(new Set(seats.flat().filter((s) => s.version).map((s) => s.botId))).toEqual(new Set(ids));

    expect(await jobs.finishMatch(first.id, "w", input.readResult(result([{ strikes: 200, outAt: 77, errors: [{ hand: 70, error: "boom" }] }]))!)).toBe(true);
    expect(await runner.tick()).toBe(false);
    expect(await store.listMatches(9)).toHaveLength(0);
    expect(await jobs.finishMatch(second.id, "w", input.readResult(result())!)).toBe(true);
    expect((await Promise.all([runner.tick(), runner.tick()])).filter(Boolean)).toHaveLength(1);

    const league = await store.getLeague();
    expect(league).toMatchObject({ round: 1, openRound: null, busyUntil: null });
    expect(league.lastRoundAt).not.toBeNull();
    expect(await store.listJobs()).toHaveLength(0);
    const matches = await store.listMatches(9);
    expect(matches).toHaveLength(2);
    expect(await store.getHands(matches[0].id)).toHaveLength(600);
    // A house bot at both tables counts both matches and keeps one chart point for the round.
    const all = await store.listRatings();
    expect(all.reduce((a, r) => a + r.matches, 0)).toBe(12);
    expect(all.every((r) => r.history.length === 1)).toBe(true);
    expect(Math.abs(all.reduce((a, r) => a + r.rating - 1000, 0))).toBeLessThan(1e-6);

    const top = first.plan!.seats[0];
    if (top.version) {
      const [rep] = await store.listReports(top.botId, 5);
      expect(rep).toMatchObject({ outAt: 77, place: 1, errors: [{ hand: 70, error: "boom" }] });
      expect((await store.listNotices(top.botId, 9)).some((n) => /too many strikes/.test(n.text))).toBe(true);
    }
    // Private reports stay out of what everyone can load.
    expect(JSON.stringify(matches)).not.toContain("boom");
    const table = await data.getRatings();
    expect(table.filter((r) => ids.includes(r.botId))).toHaveLength(8);
    await store.updatePlayer("p-0", { inPool: false });
    expect((await data.getRatings()).some((r) => r.botId === "p-0")).toBe(false);
    expect((await data.getBotMap())["p-0"]).toBeDefined();
  });

  it("closes a round whose table cannot be played, without counting it", async () => {
    await accepted("p-a");
    await runner.playRound(await store.getLeague());
    for (let i = 0; i < 3; i++) await jobs.failJob((await jobs.claimJob("w"))!.id, "w", "disk full");
    expect(await runner.tick()).toBe(true);
    expect(await store.getLeague()).toMatchObject({ openRound: null, lastRoundAt: null });
    expect((await store.listLog(9)).map((l) => l.text).join()).toMatch(/could not be played: disk full/);
  });

  it("does not count a round twice when saving was interrupted", async () => {
    await accepted("p-a");
    await runner.playRound(await store.getLeague());
    const job = (await jobs.claimJob("w"))!;
    await jobs.finishMatch(job.id, "w", input.readResult(result())!);
    const real = store.addReports;
    store.addReports = async () => Promise.reject(new Error("connection lost"));
    await expect(runner.tick()).rejects.toThrow("connection lost");
    store.addReports = real;
    const before = await store.listRatings();
    expect(await runner.tick()).toBe(true);
    expect(await store.listRatings()).toEqual(before);
    expect(await store.listMatches(9)).toHaveLength(1);
    expect(await store.listReports("p-a", 9)).toHaveLength(1);
  });

  it("closes the round of a player whose account was deleted meanwhile", async () => {
    await accepted("p-a");
    await accepted("p-b");
    await runner.playRound(await store.getLeague());
    const job = (await jobs.claimJob("w"))!;
    await jobs.finishMatch(job.id, "w", input.readResult(result())!);
    const list = store.listPlayers;
    store.listPlayers = async () => (await list()).filter((p) => p.id !== "p-b");
    try {
      expect(await runner.tick()).toBe(true);
    } finally {
      store.listPlayers = list;
    }
    expect(await store.listReports("p-a", 9)).toHaveLength(1);
    expect(await store.listReports("p-b", 9)).toHaveLength(0);
  });

  it("drops a cancelled round", async () => {
    await accepted("p-a");
    await runner.playRound(await store.getLeague());
    const job = (await jobs.claimJob("w"))!;
    expect(await runner.cancelRound()).toBe(true);
    expect(await jobs.finishMatch(job.id, "w", input.readResult(result())!)).toBe(false);
    expect(await runner.tick()).toBe(false);
    expect(await store.listMatches(9)).toHaveLength(0);
  });
});

describe("the end of the league", () => {
  it("tells every ranked player their place, once", async () => {
    await player("p-a");
    await player("p-b");
    const ranked = [{ botId: "house-shark" }, { botId: "p-b" }, { botId: "p-a" }];
    await runner.tellResults(ranked);
    await runner.tellResults(ranked);
    expect((await store.listNotices("p-b", 5)).map((n) => n.text)).toEqual(["The league has ended and your bot is the champion!"]);
    expect((await store.listNotices("p-a", 5)).map((n) => n.text)).toEqual(["The league has ended. Your bot finished 2nd of 2."]);
  });
});

describe("seating", () => {
  const rng = (seed = 1) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  it("shares players out evenly and fills with different house bots", () => {
    for (let n = 1; n <= 40; n++) {
      const ids = Array.from({ length: n }, (_, i) => `p-${i}`);
      const tables = seating.seatPlayers(ids, () => 1000, [], rng(n));
      expect(tables).toHaveLength(Math.ceil(n / 6));
      expect(tables.every((t) => t.length === 6 && new Set(t).size === 6)).toBe(true);
      const players = tables.map((t) => t.filter((id) => id.startsWith("p-")).length);
      expect(players.reduce((a, b) => a + b)).toBe(n);
      expect(Math.max(...players) - Math.min(...players)).toBeLessThanOrEqual(1);
    }
  });

  it("puts similar ratings together and avoids the same group", () => {
    const ids = Array.from({ length: 12 }, (_, i) => `p-${i}`);
    const far = seating.seatPlayers(ids, (id) => (Number(id.slice(2)) < 6 ? 2000 : 1000), [], rng());
    expect(new Set(far[0].map((id) => Number(id.slice(2)) < 6)).size).toBe(1);
    let last: string[][] = [];
    for (let i = 0; i < 30; i++) {
      const now = seating.seatPlayers(ids, () => 1000, last, rng(i + 5));
      const same = now.filter((t) => last.some((g) => t.every((id) => g.includes(id))));
      expect(same).toHaveLength(0);
      last = now;
    }
  });
});

describe("the worker's address", () => {
  const w = { worker: "w1", engine: engine.engine };
  it("needs the right secret and engine", async () => {
    expect((await call({ do: "claim", ...w }, "wrong")).status).toBe(401);
    expect((await call({ do: "claim", ...w }, "")).status).toBe(401);
    const old = await call({ do: "claim", worker: "w1", engine: "old" });
    expect(old.status).toBe(409);
    expect((await store.listWorkers())[0]).toMatchObject({ id: "w1", engine: "old" });
    expect((await call({ do: "claim", ...w })).body).toEqual({ job: null });
    process.env.WORKER_TOKEN = "short";
    expect((await call({ do: "claim", ...w }, "short")).status).toBe(401);
    process.env.WORKER_TOKEN = TOKEN;
  });

  it("still hands out checks while a round cannot be saved", async () => {
    await accepted("p-a");
    await runner.playRound(await store.getLeague());
    const { job } = (await call({ do: "claim", ...w })).body;
    await bots.uploadBot(await player("p-b"), "bot.py", code("b"));
    const real = store.saveRound;
    store.saveRound = async () => Promise.reject(new Error("disk full"));
    const quiet = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      expect(await call({ do: "played", ...w, job: job.id, result: result() })).toEqual({ status: 200, body: { saved: true } });
      expect((await call({ do: "claim", ...w })).body.job).toMatchObject({ kind: "check", version: "p-b-v1" });
      expect(quiet).toHaveBeenCalled();
    } finally {
      store.saveRound = real;
      quiet.mockRestore();
    }
    expect((await store.getLeague()).openRound).toBe(1);
    expect(await runner.tick()).toBe(true);
  });

  it("hands out files, and turns down broken results", async () => {
    await bots.uploadBot(await player("p-a"), "bot.py", code("hello"));
    const { job } = (await call({ do: "claim", ...w })).body;
    expect(job).toEqual({ id: "c-p-a-v1", kind: "check", version: "p-a-v1" });
    expect((await call({ do: "file", ...w, version: job.version })).body).toEqual({ source: "hello" });
    expect((await call({ do: "file", ...w, version: "../league" })).status).toBe(404);
    expect((await call({ do: "checked", ...w, job: job.id, result: { ok: "yes" } })).status).toBe(400);
    expect(input.readResult({ ...result(), hands: hands.slice(1) })).toBeNull();
    expect(input.readResult({ ...result(), bbBySession: [[1]] })).toBeNull();
    expect(input.readResult({ ...result(), reports: [null] })).toBeNull();
    expect(input.readResult(null)).toBeNull();
  });
});
