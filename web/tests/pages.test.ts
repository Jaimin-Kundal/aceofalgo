import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { awards } from "@/features/results/awards";
import { messageLink } from "@/features/player/messageLink";
import { progress } from "@/features/start/steps";
import { getRules } from "@/lib/learn";
import type { Rating } from "@/lib/types";

describe("the guide", () => {
  const p = (botName: string, activeVersion: number | null = null) => ({ botName, activeVersion });
  it("points at the first step that is not done", () => {
    expect(progress({ player: null, versions: [], played: false }).next).toBe("register");
    expect(progress({ player: p("Bot 3fa2c"), versions: [], played: false }).next).toBe("name");
    expect(progress({ player: p("Bot of Doom"), versions: [], played: false }).next).toBe("library");
    expect(progress({ player: p("Doom"), versions: [{ status: "rejected" }], played: false }).next).toBe("upload");
    expect(progress({ player: p("Doom", 1), versions: [{ status: "passed" }], played: false }).next).toBe("watch");
    expect(progress({ player: p("Doom", 1), versions: [{ status: "passed" }], played: true }).next).toBeNull();
  });
});

describe("the results page", () => {
  const r = (botId: string, matches: number, bbPer100: number, ...points: number[]) =>
    ({ botId, matches, bbPer100, rating: points.at(-1), cautious: 0, peak: Math.max(...points), last5: [], history: points.map((rating, i) => ({ round: i + 1, rating })) }) as unknown as Rating;
  it("honours only bots that played their share", () => {
    const list = awards([r("a", 10, 4, 1010, 1100), r("b", 9, 9, 1190, 1050), r("c", 8, -3, 700, 1040), r("lucky", 1, 99, 1500)]);
    expect(list.map((x) => x.botId)).toEqual(["b", "b", "c"]);
  });
  it("skips honours when there is nobody to compare", () => {
    expect(awards([])).toEqual([]);
    expect(awards([r("a", 3, 1, 1000), r("b", 3, 1, 1000)])).toEqual([]);
  });
});

it("the rules page shows the current problem statement", () => {
  expect(readFileSync("content/rules.md", "utf8"), "run: node scripts/sync-rules.mjs").toBe(readFileSync("../PROBLEM_STATEMENT.md", "utf8"));
  expect(getRules().headings.map((h) => h.id)).toContain("7-fair-play");
  expect(getRules().body).not.toContain("# Ace of Algo 2027");
});

it("messages lead to what they are about", () => {
  expect(messageLink("end-s1-r9-p-1")?.href).toBe("/results");
  expect(messageLink("pool-p-1-x")).toBeNull();
});
