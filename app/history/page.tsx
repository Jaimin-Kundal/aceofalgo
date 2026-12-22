import { getBotMap, getMatches, getMeta } from "@/lib/data";
import { HistoryList } from "@/features/history/HistoryList";

export const metadata = { title: "History", description: "Every match played on the ladder, with a replay of every hand." };

export default async function HistoryPage() {
  const [matches, bots, meta] = await Promise.all([getMatches(), getBotMap(), getMeta()]);
  return <HistoryList matches={matches} bots={bots} meta={meta} />;
}
