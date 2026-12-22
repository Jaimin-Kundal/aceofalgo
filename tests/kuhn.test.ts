import { describe, expect, it } from "vitest";
import { KuhnCfr } from "@/features/learn/demos/kuhn";

describe("Kuhn poker CFR demo", () => {
  it("converges to the known game value of -1/18", () => {
    const cfr = new KuhnCfr();
    cfr.run(3000);
    expect(cfr.value()).toBeCloseTo(-1 / 18, 2);
    // Player 2 always calls a bet with the King and never with the Jack.
    expect(cfr.average("2b")).toBeGreaterThan(0.97);
    expect(cfr.average("0b")).toBeLessThan(0.03);
  });
});
