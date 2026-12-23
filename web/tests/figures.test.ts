import { readFileSync, readdirSync } from "node:fs";
import { expect, test } from "vitest";
import { COVERS } from "@/features/learn/figures/Cover";
import { blend, flushOuts, HAND_RANKS, houseHabits, RAISES, sampleDeals, SEVEN } from "@/features/learn/figures/data";
import * as poker from "@/features/learn/figures/poker";
import * as training from "@/features/learn/figures/training";
import { getLessons } from "@/lib/learn";
import { CATEGORY_NAMES, categoryOf, evaluate } from "@/lib/poker/evaluator";

test("the ranking picture shows the hands it names, best first", () => {
  const scores = HAND_RANKS.map((r) => evaluate(r.cards));
  expect(scores).toEqual([...scores].sort((a, b) => b - a));
  expect(HAND_RANKS.map((r) => r.name.toLowerCase())).toEqual(scores.map((x) => CATEGORY_NAMES[categoryOf(x)].replace(/^a (?=pair)/, "one ").replace(/^a /, "")));
});

test("the numbers in the pictures match the lessons", () => {
  expect(evaluate([...SEVEN.hole, ...SEVEN.board])).toBe(evaluate(SEVEN.best));
  expect(flushOuts()).toHaveLength(9);
  expect(RAISES.map((r) => r.total)).toEqual([10, 15, 25]);
  expect(blend(0, 0.75)).toBeCloseTo(0.4);
  const deals = sampleDeals(400);
  expect(deals.reduce((a, b) => a + b, 0) / 400).toBeCloseTo(0.7, 1);
});

test("the house bots play the way the map says", () => {
  const by = Object.fromEntries(houseHabits().map((b) => [b.id, b]));
  expect(by["house-station"].aggressive).toBe(0);
  expect(by["house-station"].loose).toBeGreaterThan(0.5);
  expect(by["house-maniac"].aggressive).toBeGreaterThan(0.5);
  expect(by["house-rock"].loose).toBeLessThan(0.2);
});

test("every lesson has a cover and at least two illustrations, and none is unused", () => {
  const names = [...Object.keys(poker), ...Object.keys(training)];
  const dir = "content/learn/";
  const used = readdirSync(dir).flatMap((f) => [...readFileSync(dir + f, "utf8").matchAll(/^<(\w+(?:Figure|Ranks)) \/>$/gm)].map((m) => ({ f, name: m[1] })));
  expect(used.map((u) => u.name).sort()).toEqual(names.sort());
  for (const { slug } of getLessons()) {
    expect(COVERS).toContain(slug);
    expect(used.filter((u) => u.f === `${slug}.mdx`).length, slug).toBeGreaterThanOrEqual(2);
  }
});
