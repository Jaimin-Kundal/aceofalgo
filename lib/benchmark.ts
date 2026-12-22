import rows from "@/data/benchmark.json";

/** House levels a built-in bot beats on the fixed benchmark deals. */
export function getBenchmarkBadges(botId: string): number[] {
  const row = rows.find((r) => r.botId === botId);
  return row ? row.byLevel.flatMap((v, level) => (v > 0 ? [level] : [])) : [];
}
