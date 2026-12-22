import { getBots, getLatestMatches } from "@/lib/data";
import { Arena } from "@/features/arena/Arena";

export const metadata = {
  title: "Arena",
  description: "Watch poker bots play six-seat No-Limit Hold’em move by move, with every card and the win odds if you want them.",
};

export default function ArenaPage() {
  return <Arena bots={getBots()} leagueMatches={getLatestMatches(8)} />;
}
