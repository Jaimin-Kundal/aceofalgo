import { getBenchmark, getBotMap, getMeta, getPlayers, getRatings } from "@/lib/data";
import { Leaderboard } from "@/features/leaderboard/Leaderboard";

export const metadata = { title: "Leaderboard", description: "One pool, one leaderboard: rankings by cautious Elo rating, every bot’s rating chart and the house-bot benchmark." };

export default async function LeaderboardPage() {
  const [ratings, bots, meta, players] = await Promise.all([getRatings(), getBotMap(), getMeta(), getPlayers()]);
  return <Leaderboard ratings={ratings} bots={bots} benchmark={getBenchmark()} meta={meta} players={players} />;
}
