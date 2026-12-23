import type { Rating } from "@/lib/types";

export type Award = { title: string; botId: string; detail: string };

const best = (list: Rating[], score: (r: Rating) => number) => list.reduce((a, b) => (score(b) > score(a) ? b : a));
const climb = (r: Rating) => r.rating - Math.min(...r.history.map((h) => h.rating));

/** Side honours besides the ranking, among bots that played at least half as much as the busiest one. */
export function awards(players: Rating[]): Award[] {
  const most = Math.max(0, ...players.map((r) => r.matches));
  const regulars = players.filter((r) => r.matches * 2 >= most && r.history.length);
  if (regulars.length < 3) return [];
  const [chips, top, back] = [best(regulars, (r) => r.bbPer100), best(regulars, (r) => r.peak), best(regulars, climb)];
  return [
    { title: "Most chips won per hand", botId: chips.botId, detail: `${chips.bbPer100 > 0 ? "+" : ""}${chips.bbPer100} big blinds per 100 hands` },
    { title: "Highest rating ever reached", botId: top.botId, detail: `${Math.round(top.peak)}` },
    { title: "Biggest comeback", botId: back.botId, detail: `${Math.round(climb(back))} points up from its lowest` },
  ];
}
