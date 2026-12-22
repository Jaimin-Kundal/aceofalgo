import { getBotMap, getMatches } from "@/lib/data";
import { HistoryList } from "@/features/history/HistoryList";

export const metadata = { title: "History", description: "Every match played on the ladder, with a replay of every hand." };

export default function HistoryPage() {
  return <HistoryList matches={getMatches()} bots={getBotMap()} />;
}
