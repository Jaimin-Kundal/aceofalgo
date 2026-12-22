import { getBenchmark, getBotMap, getMeta, getRatings } from "@/lib/data";
import { Leaderboard } from "@/features/leaderboard/Leaderboard";

export const metadata = { title: "Leaderboard", description: "Ladder rankings by cautious Elo rating, every bot’s rating chart and the house-bot benchmark." };

export default function LeaderboardPage() {
  return <Leaderboard ratings={getRatings()} bots={getBotMap()} benchmark={getBenchmark()} meta={getMeta()} />;
}
