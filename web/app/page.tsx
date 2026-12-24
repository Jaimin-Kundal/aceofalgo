import { getBotMap, getMatches, getRatings } from "@/lib/data";
import { SmoothScroll } from "@/features/landing/motion";
import { LiveHandProvider } from "@/features/landing/LiveHand";
import { Stage } from "@/features/landing/Stage";
import { RoyalFan } from "@/features/landing/RoyalFan";
import { Hero } from "@/features/landing/Hero";
import { Ticker } from "@/features/landing/Ticker";
import { Statement } from "@/features/landing/Statement";
import { HandWalkthrough } from "@/features/landing/HandWalkthrough";
import { InsideBot } from "@/features/landing/InsideBot";
import { LuckCancelled } from "@/features/landing/LuckCancelled";
import { Roadmap } from "@/features/landing/Roadmap";
import { RulesAtAGlance, LadderPreview, Closing } from "@/features/landing/InfoSections";
import { Quickstart } from "@/features/landing/Quickstart";
import { Opponents } from "@/features/landing/Opponents";
import { Faq } from "@/features/landing/Faq";

export default async function Home() {
  const [ratings, matches, bots] = await Promise.all([getRatings(), getMatches(5), getBotMap()]);
  return (
    <SmoothScroll>
      <Stage>
        <LiveHandProvider>
          <Hero />
          <Ticker />
        </LiveHandProvider>
        <Statement />
        <HandWalkthrough />
        <InsideBot />
        <LuckCancelled />
      </Stage>
      <Roadmap />
      <Quickstart />
      <Opponents />
      <RulesAtAGlance />
      {matches.length ? <LadderPreview ratings={ratings} matches={matches} bots={bots} /> : null}
      <Faq />
      <Closing fan={<RoyalFan />} />
    </SmoothScroll>
  );
}
