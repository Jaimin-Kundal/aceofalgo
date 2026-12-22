import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getBotMap, getHandSummaries, getMatch, getSampleMatchIds, isSampleMatch } from "@/lib/data";
import { MatchView } from "@/features/history/MatchView";
import { ExhibitionMatch } from "@/features/history/ExhibitionPages";

type Params = { params: Promise<{ matchId: string }> };

export function generateStaticParams() {
  return getSampleMatchIds().map((matchId) => ({ matchId }));
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { matchId } = await params;
  const m = await getMatch(matchId);
  return { title: m ? `Round ${m.round}, table ${m.table}` : "Exhibition session" };
}

export default async function MatchPage({ params }: Params) {
  const { matchId } = await params;
  const bots = await getBotMap();
  if (matchId.startsWith("ex-")) return <ExhibitionMatch id={matchId} bots={bots} />;
  const match = await getMatch(matchId);
  if (!match) notFound();
  return <MatchView match={match} bots={bots} summaries={await getHandSummaries(match)} sample={isSampleMatch(match.id)} />;
}
