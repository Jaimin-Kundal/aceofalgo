import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getBotMap, getHandSummaries, getMatch, getMatches } from "@/lib/data";
import { MatchView } from "@/features/history/MatchView";
import { ExhibitionMatch } from "@/features/history/ExhibitionPages";

type Params = { params: Promise<{ matchId: string }> };

export function generateStaticParams() {
  return getMatches().map((m) => ({ matchId: m.id }));
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { matchId } = await params;
  const m = getMatch(matchId);
  return { title: m ? `Round ${m.round}, table ${m.table}` : "Exhibition session" };
}

export default async function MatchPage({ params }: Params) {
  const { matchId } = await params;
  const bots = getBotMap();
  if (matchId.startsWith("ex-")) return <ExhibitionMatch id={matchId} bots={bots} />;
  const match = getMatch(matchId);
  if (!match) notFound();
  return <MatchView match={match} bots={bots} summaries={getHandSummaries(match)} />;
}
