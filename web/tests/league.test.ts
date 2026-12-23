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
let seating: typeof import("@/lib/server/seating");

beforeAll(async () => {
  process.env.LEAGUE_DATA_DIR = dir;
  process.env.ADMIN_EMAILS = "Boss@Example.com, other@example.com";
  delete process.env.SUPABASE_URL;
  store = (await import("@/lib/server/store")).store;
  runner = await import("@/lib/server/runner");
  auth = await import("@/lib/server/auth");
  seating = await import("@/lib/server/seating");
});
beforeEach(async () => {
  await store.clearResults();
  await store.updateLeague({ state: "stopped", season: 1, round: 0, nextRoundAt: null, lastRoundAt: null, busyUntil: null, openRound: null, uploadsOpen: true });
});
afterAll(() => rmSync(dir, { recursive: true, force: true }));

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

  it("plays a due round once, even when asked twice at the same time", async () => {
    await store.updateLeague({ state: "running", nextRoundAt: past() });
    const played = await Promise.all([runner.tick(), runner.tick()]);
    expect(played.filter(Boolean)).toHaveLength(1);
    const league = await store.getLeague();
    expect(league.round).toBe(1);
    expect(league.busyUntil).toBeNull();
    expect(Date.parse(league.nextRoundAt!)).toBeGreaterThan(Date.now());
    const matches = await store.listMatches(10);
    expect(matches.length).toBeGreaterThan(0);
    expect(await store.getHands(matches[0].id)).toHaveLength(matches[0].handCount);
    // Chips only move between seats, and so do rating points.
    for (const m of matches) {
      expect(Math.abs(m.seats.reduce((a, s) => a + s.bbWon, 0))).toBeLessThan(1);
      expect(Math.abs(m.seats.reduce((a, s) => a + (s.ratingChange ?? 0), 0))).toBeLessThan(1);
    }
  });

  it("stays stopped when an organiser stops matches during a round", async () => {
    await store.updateLeague({ state: "running", nextRoundAt: past() });
    const round = runner.tick();
    while (!(await store.getLeague()).busyUntil) await new Promise((r) => setImmediate(r));
    await store.updateLeague({ state: "stopped", nextRoundAt: null });
    await round;
    expect(await store.getLeague()).toMatchObject({ state: "stopped", nextRoundAt: null, round: 1 });
  });

  it("does not start a round when Stop lands just before it", async () => {
    await store.updateLeague({ state: "running", nextRoundAt: past() });
    const before = await store.getLeague();
    await store.updateLeague({ state: "stopped", nextRoundAt: null });
    expect(await runner.playRound(before)).toBe(false);
    expect(await store.getLeague()).toMatchObject({ state: "stopped", nextRoundAt: null, round: 0 });
  });

  it("seats each bot at most once a round, fewest matches first", () => {
    const bots = Array.from({ length: 17 }, (_, i) => ({ id: `b${i}` }) as never);
    const tables = seating.drawTables(bots, (id) => (id === "b0" || id === "b1" ? 5 : 0));
    const ids = tables.flat().map((b) => b.id);
    expect(tables).toHaveLength(2);
    expect(new Set(ids).size).toBe(12);
    expect(ids).not.toContain("b0");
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
