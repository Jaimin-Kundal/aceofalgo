import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getBot, getBotMap, getBotMatches, getRatings } from "@/lib/data";
import { HOUSE_BOTS } from "@/lib/poker/roster";
import { BotProfile } from "@/features/bots/BotProfile";

type Params = { params: Promise<{ botId: string }> };

export function generateStaticParams() {
  return HOUSE_BOTS.map((b) => ({ botId: b.id }));
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { botId } = await params;
  const b = await getBot(botId);
  return { title: b ? b.name : "Bot" };
}

export default async function BotPage({ params }: Params) {
  const { botId } = await params;
  const bot = await getBot(botId);
  if (!bot) notFound();
  const [ratings, matches, bots] = await Promise.all([getRatings(), getBotMatches(botId), getBotMap()]);
  const rating = ratings.find((r) => r.botId === botId) ?? null;
  const rank = bot.isHouse ? null : ratings.filter((r) => !bots[r.botId]?.isHouse).findIndex((r) => r.botId === botId) + 1 || null;
  return <BotProfile bot={bot} rating={rating} rank={rank} matches={matches} bots={bots} />;
}
