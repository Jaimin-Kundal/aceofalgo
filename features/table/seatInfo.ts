import type { Bot } from "@/lib/types";
import type { SeatInfo } from "@/components/table/PokerTable";

export function seatInfo(bot: Bot | undefined): SeatInfo {
  if (!bot) return { name: "Empty", icon: "info" };
  return { name: bot.name, team: bot.team, icon: bot.icon, isHouse: bot.isHouse };
}
