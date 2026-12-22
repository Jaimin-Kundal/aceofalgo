import type { Bot } from "@/lib/types";

/**
 * House bots (levels 0-4 and the secret Oracle) and the sample league bots.
 * Sample bots and their teams are fictional and labelled as sample data.
 */

export const HOUSE_BOTS: Bot[] = [
  { id: "house-random", name: "Random", team: "House", style: "Random legal actions", isHouse: true, houseLevel: 0, icon: "dice", base: "random" },
  { id: "house-station", name: "Calling Station", team: "House", style: "Always checks or calls", isHouse: true, houseLevel: 1, icon: "phone", base: "station" },
  { id: "house-rock", name: "Rock", team: "House", style: "Plays only strong starting hands, raises them hard", isHouse: true, houseLevel: 2, icon: "rock", base: "rock" },
  { id: "house-maniac", name: "Maniac", team: "House", style: "Raises most hands, bluffs a lot", isHouse: true, houseLevel: 3, icon: "flame", base: "maniac" },
  { id: "house-shark", name: "Shark", team: "House", style: "Uses win odds and seat position, bluffs sometimes", isHouse: true, houseLevel: 4, icon: "fin", base: "shark" },
  { id: "house-oracle", name: "Oracle", team: "House", style: "The secret gate bot for the final. Only its name is public.", isHouse: true, houseLevel: 5, icon: "eye", isSecret: true },
];

export const SAMPLE_BOTS: Bot[] = [
  { id: "bluff-stack", name: "Bluff Stack", team: "Hostel C Coders", style: "Maniac at heart: raises two hands in three and bluffs every other street", isHouse: false, icon: "stack", isSample: true, base: "maniac", params: { aggression: 0.66, bluff: 0.5 } },
  { id: "tight-lines", name: "Tight Lines", team: "Room 214", style: "A patient rock that waits for the top 30% of hands", isHouse: false, icon: "anchor", isSample: true, base: "rock", params: { tight: 0.6 } },
  { id: "pocket-rocket", name: "Pocket Rocket", team: "Mech Bay Two", style: "Odds-driven, quick to fold without a draw", isHouse: false, icon: "comet", isSample: true, base: "shark", params: { samples: 160, bluff: 0.08, margin: 0.06 } },
  { id: "river-rat", name: "River Rat", team: "Night Owls", style: "Calls light and lets the river decide", isHouse: false, icon: "owl", isSample: true, base: "shark", params: { samples: 140, bluff: 0.05, margin: -0.04 } },
  { id: "fold-theory", name: "Fold Theory", team: "Kernel Panic", style: "A rock that opens up a little in late position", isHouse: false, icon: "key", isSample: true, base: "rock", params: { tight: 0.5 } },
  { id: "monte", name: "Monte", team: "Lab 3 Leftovers", style: "Runs 300 simulated deals before every decision", isHouse: false, icon: "spiral", isSample: true, base: "shark", params: { samples: 300, bluff: 0.12, margin: 0.03 } },
  { id: "gutshot", name: "Gutshot", team: "ECE Batch ’29", style: "Aggressive, but folds to big bets more than a true maniac", isHouse: false, icon: "bolt", isSample: true, base: "maniac", params: { aggression: 0.5, bluff: 0.3 } },
  { id: "nash-potato", name: "Nash Potato", team: "Mess Hall Theorists", style: "Odds first, with a steady 20% bluff from the button", isHouse: false, icon: "leaf", isSample: true, base: "shark", params: { samples: 200, bluff: 0.2, margin: 0.04 } },
  { id: "overpair", name: "Overpair", team: "Two Rooms Down", style: "Plays a wide range for a rock and raises it hard", isHouse: false, icon: "moon", isSample: true, base: "rock", params: { tight: 0.45 } },
  { id: "check-raise-charlie", name: "Check-Raise Charlie", team: "The Late Submitters", style: "Careful with odds, demands a clear edge before calling", isHouse: false, icon: "fox", isSample: true, base: "shark", params: { samples: 220, bluff: 0.1, margin: 0.09 } },
  { id: "dead-money", name: "Dead Money", team: "Solo Act", style: "An early maniac build that never learned to slow down", isHouse: false, icon: "wave", isSample: true, base: "maniac", params: { aggression: 0.88, bluff: 0.62 } },
  { id: "small-blind-society", name: "Small Blind Society", team: "Design Dept Duo", style: "A rock with a slightly looser opening range", isHouse: false, icon: "hex", isSample: true, base: "rock", params: { tight: 0.55 } },
];

export const ALL_BOTS: Bot[] = [...SAMPLE_BOTS, ...HOUSE_BOTS];

/** Bots that can sit at a table (the Oracle never plays in public). */
export const PLAYABLE_BOTS: Bot[] = ALL_BOTS.filter((b) => !b.isSecret);

export function botById(id: string): Bot | undefined {
  return ALL_BOTS.find((b) => b.id === id);
}
