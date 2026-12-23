import type { Bot } from "@/lib/types";

/**
 * House bots (levels 0-4) and the demo bots, which play until the first player's
 * bot is accepted.
 * Demo bots are labelled as such wherever they appear.
 */

export const HOUSE_BOTS: Bot[] = [
  { id: "house-random", name: "Random", owner: "House", style: "Random legal actions", isHouse: true, houseLevel: 0, icon: "dice", base: "random" },
  { id: "house-station", name: "Calling Station", owner: "House", style: "Always checks or calls", isHouse: true, houseLevel: 1, icon: "phone", base: "station" },
  { id: "house-rock", name: "Rock", owner: "House", style: "Plays only strong starting hands, raises them hard", isHouse: true, houseLevel: 2, icon: "rock", base: "rock" },
  { id: "house-maniac", name: "Maniac", owner: "House", style: "Raises most hands, bluffs a lot", isHouse: true, houseLevel: 3, icon: "flame", base: "maniac" },
  { id: "house-shark", name: "Shark", owner: "House", style: "Uses win odds and seat position, bluffs sometimes", isHouse: true, houseLevel: 4, icon: "fin", base: "shark" },
];

export const SAMPLE_BOTS: Bot[] = [
  { id: "bluff-stack", name: "Bluff Stack", owner: "Demo", style: "Maniac at heart: raises two hands in three and bluffs every other street", isHouse: false, icon: "stack", isSample: true, base: "maniac", params: { aggression: 0.66, bluff: 0.5 } },
  { id: "tight-lines", name: "Tight Lines", owner: "Demo", style: "A patient rock that waits for the top 30% of hands", isHouse: false, icon: "anchor", isSample: true, base: "rock", params: { tight: 0.6 } },
  { id: "pocket-rocket", name: "Pocket Rocket", owner: "Demo", style: "Odds-driven, quick to fold without a draw", isHouse: false, icon: "comet", isSample: true, base: "shark", params: { samples: 160, bluff: 0.08, margin: 0.06 } },
  { id: "river-rat", name: "River Rat", owner: "Demo", style: "Calls light and lets the river decide", isHouse: false, icon: "owl", isSample: true, base: "shark", params: { samples: 140, bluff: 0.05, margin: -0.04 } },
  { id: "fold-theory", name: "Fold Theory", owner: "Demo", style: "A rock that opens up a little in late position", isHouse: false, icon: "key", isSample: true, base: "rock", params: { tight: 0.5 } },
  { id: "monte", name: "Monte", owner: "Demo", style: "Runs 300 simulated deals before every decision", isHouse: false, icon: "spiral", isSample: true, base: "shark", params: { samples: 300, bluff: 0.12, margin: 0.03 } },
  { id: "gutshot", name: "Gutshot", owner: "Demo", style: "Aggressive, but folds to big bets more than a true maniac", isHouse: false, icon: "bolt", isSample: true, base: "maniac", params: { aggression: 0.5, bluff: 0.3 } },
  { id: "nash-potato", name: "Nash Potato", owner: "Demo", style: "Odds first, with a steady 20% bluff from the button", isHouse: false, icon: "leaf", isSample: true, base: "shark", params: { samples: 200, bluff: 0.2, margin: 0.04 } },
  { id: "overpair", name: "Overpair", owner: "Demo", style: "Plays a wide range for a rock and raises it hard", isHouse: false, icon: "moon", isSample: true, base: "rock", params: { tight: 0.45 } },
  { id: "check-raise-charlie", name: "Check-Raise Charlie", owner: "Demo", style: "Careful with odds, demands a clear edge before calling", isHouse: false, icon: "fox", isSample: true, base: "shark", params: { samples: 220, bluff: 0.1, margin: 0.09 } },
  { id: "dead-money", name: "Dead Money", owner: "Demo", style: "An early maniac build that never learned to slow down", isHouse: false, icon: "wave", isSample: true, base: "maniac", params: { aggression: 0.88, bluff: 0.62 } },
  { id: "small-blind-society", name: "Small Blind Society", owner: "Demo", style: "A rock with a slightly looser opening range", isHouse: false, icon: "hex", isSample: true, base: "rock", params: { tight: 0.55 } },
];

export const ALL_BOTS: Bot[] = [...SAMPLE_BOTS, ...HOUSE_BOTS];

/** Bots that can sit at a table. */
export const PLAYABLE_BOTS: Bot[] = ALL_BOTS;

export function botById(id: string): Bot | undefined {
  return ALL_BOTS.find((b) => b.id === id);
}
