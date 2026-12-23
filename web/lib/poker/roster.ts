import type { Bot } from "@/lib/types";

/** The league's own bots, levels 0-4. They fill empty seats and cannot win. */
export const HOUSE_BOTS: Bot[] = [
  { id: "house-random", name: "Random", owner: "House", style: "Random legal actions", isHouse: true, houseLevel: 0, icon: "dice", base: "random" },
  { id: "house-station", name: "Calling Station", owner: "House", style: "Always checks or calls", isHouse: true, houseLevel: 1, icon: "phone", base: "station" },
  { id: "house-rock", name: "Rock", owner: "House", style: "Plays only strong starting hands, raises them hard", isHouse: true, houseLevel: 2, icon: "rock", base: "rock" },
  { id: "house-maniac", name: "Maniac", owner: "House", style: "Raises most hands, bluffs a lot", isHouse: true, houseLevel: 3, icon: "flame", base: "maniac" },
  { id: "house-shark", name: "Shark", owner: "House", style: "Uses win odds and seat position, bluffs sometimes", isHouse: true, houseLevel: 4, icon: "fin", base: "shark" },
];

/** Six house bots for the tables on the site itself: the Shark sits twice. */
export const HOUSE_LINEUP = ["house-shark", "house-maniac", "house-rock", "house-shark", "house-station", "house-random"];

export function houseBot(id: string): Bot | undefined {
  return HOUSE_BOTS.find((b) => b.id === id);
}

/** Tells two copies of a bot at one table apart: Shark, Shark 2. */
export function numbered(bots: (Bot | undefined)[]): (Bot | undefined)[] {
  return bots.map((b, i) => {
    const before = b ? bots.slice(0, i).filter((x) => x?.id === b.id).length : 0;
    return b && before ? { ...b, name: `${b.name} ${before + 1}` } : b;
  });
}
