import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getBotMap, getHand, getMatch, isSampleMatch, seatBots } from "@/lib/data";
import { HandReplay } from "@/features/history/HandReplay";
import { ExhibitionHand } from "@/features/history/ExhibitionPages";

type Params = { params: Promise<{ matchId: string; n: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { matchId, n } = await params;
  const m = await getMatch(matchId);
  return { title: m ? `Hand ${n} · round ${m.round}, table ${m.table}` : `Hand ${n}` };
}

export default async function HandPage({ params }: Params) {
  const { matchId, n } = await params;
  const index = Number.parseInt(n, 10);
  if (!Number.isFinite(index) || index < 1) notFound();
  const bots = await getBotMap();
  if (matchId.startsWith("ex-")) return <ExhibitionHand id={matchId} n={index} bots={bots} />;
  const match = await getMatch(matchId);
  const hand = match && (await getHand(matchId, index));
  if (!match || !hand) notFound();
  return (
    <HandReplay
      hand={hand}
      seatBots={seatBots(match, hand.session).map((id) => bots[id])}
      title={`Hand ${index}`}
      matchTitle={`Round ${match.round}, table ${match.table}`}
      matchHref={`/history/${match.id}`}
      total={match.handCount}
      sample={isSampleMatch(match.id)}
    />
  );
}
