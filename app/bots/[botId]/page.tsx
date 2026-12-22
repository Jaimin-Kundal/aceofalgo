import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getBenchmark, getBot, getBotMap, getBotMatches, getBots, getRatings } from "@/lib/data";
import { BotProfile } from "@/features/bots/BotProfile";

type Params = { params: Promise<{ botId: string }> };

export function generateStaticParams() {
  return getBots().map((b) => ({ botId: b.id }));
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { botId } = await params;
  const b = getBot(botId);
  return { title: b ? `${b.name} · ${b.team}` : "Bot" };
}

export default async function BotPage({ params }: Params) {
  const { botId } = await params;
  const bot = getBot(botId);
  if (!bot) notFound();
  const ratings = getRatings();
  const rating = ratings.find((r) => r.botId === botId) ?? null;
  const rank = bot.isHouse ? null : ratings.filter((r) => !getBot(r.botId)?.isHouse).findIndex((r) => r.botId === botId) + 1 || null;
  const matches = getBotMatches(botId);
  const bench = getBenchmark().find((b) => b.botId === botId) ?? null;
  return <BotProfile bot={bot} rating={rating} rank={rank} matches={matches} bots={getBotMap()} bench={bench} />;
}
