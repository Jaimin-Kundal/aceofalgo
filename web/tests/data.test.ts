import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { decodeHand, type CompactHand } from "@/lib/poker/encode";
import { verifyHand } from "@/lib/poker/replay";

/** Recorded matches in the top tests folder. The Python engine replays the same files in tests/test_engine.py. */
const DIR = path.resolve(import.meta.dirname, "../../tests/hands");

describe("recorded hands", () => {
  it("replay to their recorded chips", () => {
    const files = readdirSync(DIR);
    expect(files.length).toBeGreaterThan(20);
    for (const f of files) {
      const hands = JSON.parse(readFileSync(path.join(DIR, f), "utf8")) as CompactHand[];
      expect(hands).toHaveLength(600);
      for (const h of hands) expect(verifyHand(decodeHand(h, f))).toBe(true);
    }
  }, 120_000);
});
