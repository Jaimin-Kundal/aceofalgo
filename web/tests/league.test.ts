import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { AVATAR_PARTS, avatarFromSeed, cleanAvatar } from "@/lib/avatar";
import type { Player, Store } from "@/lib/server/types";

const dir = mkdtempSync(path.join(tmpdir(), "aoa-test-"));
let store: Store;
let runner: typeof import("@/lib/server/runner");
let auth: typeof import("@/lib/server/auth");

beforeAll(async () => {
  process.env.LEAGUE_DATA_DIR = dir;
  process.env.ADMIN_EMAILS = "Boss@Example.com, other@example.com";
  delete process.env.SUPABASE_URL;
  store = (await import("@/lib/server/store")).store;
  runner = await import("@/lib/server/runner");
  auth = await import("@/lib/server/auth");
});
beforeEach(() => {
  rmSync(dir, { recursive: true, force: true });
});
afterAll(() => rmSync(dir, { recursive: true, force: true }));

async function bot(id: string, activeVersion: number | null) {
  await store.addPlayer({ id, email: `${id}@iiitdmj.ac.in`, name: "X", botName: id, style: "", avatar: avatarFromSeed(id), inPool: true, createdAt: past(), activeVersion });
}
const past = () => new Date(Date.now() - 1000).toISOString();

describe("league runner", () => {
  it("plays nothing while stopped, ended or not yet due", async () => {
    expect(await runner.tick()).toBe(false);
    await store.updateLeague({ state: "ended", nextRoundAt: past() });
    expect(await runner.tick()).toBe(false);
    await store.updateLeague({ state: "running", nextRoundAt: new Date(Date.now() + 60_000).toISOString() });
    expect(await runner.tick()).toBe(false);
    expect(await store.listMatches(10)).toHaveLength(0);
  });

  it("waits for a player's bot, then starts at once", async () => {
    await bot("p-w", null);
    await store.updateLeague({ state: "running", nextRoundAt: past() });
    expect(await runner.tick()).toBe(false);
    expect(await store.getLeague()).toMatchObject({ round: 0, openRound: null, nextRoundAt: null });
    await runner.wakeLeague(); // still nobody
    expect((await store.getLeague()).nextRoundAt).toBeNull();
    await store.updatePlayer("p-w", { activeVersion: 1 });
    await runner.wakeLeague();
    expect(await runner.tick()).toBe(true);
    expect(await store.getLeague()).toMatchObject({ round: 1, openRound: 1 });
  });

  it("starts a due round once, even when asked twice at the same time", async () => {
    await bot("p-r", 1);
    await store.updateLeague({ state: "running", nextRoundAt: past() });
    const l = await store.getLeague();
    const started = await Promise.all([runner.playRound(l), runner.playRound(l)]);
    expect(started.filter(Boolean)).toHaveLength(1);
    const league = await store.getLeague();
    expect(league).toMatchObject({ round: 1, openRound: 1, busyUntil: null });
    expect(Date.parse(league.nextRoundAt!)).toBeGreaterThan(Date.now());
    const jobs = await store.listJobs();
    expect(jobs).toHaveLength(1);
    expect(jobs[0].plan!.seats.filter((s) => s.house)).toHaveLength(5);
  });

  it("does not start a round when Stop lands just before it", async () => {
    await bot("p-r", 1);
    await store.updateLeague({ state: "running", nextRoundAt: past() });
    const before = await store.getLeague();
    await store.updateLeague({ state: "stopped", nextRoundAt: null });
    expect(await runner.playRound(before)).toBe(false);
    expect(await store.getLeague()).toMatchObject({ state: "stopped", nextRoundAt: null, round: 0 });
    await runner.wakeLeague();
    expect((await store.getLeague()).nextRoundAt).toBeNull();
  });
});

describe("players", () => {
  it("allows only institute addresses and listed organisers", () => {
    expect(auth.isInstituteEmail("23bcs001@iiitdmj.ac.in")).toBe(true);
    for (const bad of ["a@gmail.com", "a@iiitdmj.ac.in.evil.com", "a@eviliiitdmj.ac.in", "a@iiitdmjxac.in", "a@b@iiitdmj.ac.in", "@iiitdmj.ac.in"]) {
      expect(auth.isInstituteEmail(bad), bad).toBe(false);
    }
    expect(auth.isAdminEmail("boss@example.com")).toBe(true);
    expect(auth.isAdminEmail("23bcs001@iiitdmj.ac.in")).toBe(false);
  });

  it("sends people only to pages of this site after signing in", () => {
    expect(auth.safeNext("/admin")).toBe("/admin");
    for (const bad of ["https://evil.com", "//evil.com", "/\\evil.com", "javascript:alert(1)", null]) expect(auth.safeNext(bad)).toBe("/me");
  });

  it("shows new players the guide, unless they were going somewhere else", () => {
    expect(auth.landing("/me", true)).toBe("/start");
    expect(auth.landing("/me", false)).toBe("/me");
    expect(auth.landing("/learn", true)).toBe("/learn");
  });

  it("keeps one bot per address", async () => {
    const p = (id: string): Player => ({ id, email: "x@iiitdmj.ac.in", name: "X", botName: id, style: "", avatar: avatarFromSeed(id), inPool: true, createdAt: past(), activeVersion: null });
    await store.addPlayer(p("p-1"));
    expect((await store.addPlayer(p("p-2"))).id).toBe("p-1");
    expect(await store.listPlayers()).toHaveLength(1);
  });

  it("drops unknown avatar parts", () => {
    const a = cleanAvatar({ hat: "<script>", eyes: "wink", bgColor: "url(x)", extra: 1 }, "seed");
    expect(a.eyes).toBe("wink");
    expect(AVATAR_PARTS.hat).toContain(a.hat);
    expect(a).not.toHaveProperty("extra");
    expect(avatarFromSeed("same")).toEqual(avatarFromSeed("same"));
  });
});
