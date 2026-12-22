import { getBotMap, getLatestMatches, getRatings } from "@/lib/data";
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
import { KeyDates, RulesAtAGlance, LadderPreview, Closing } from "@/features/landing/InfoSections";
import { Faq } from "@/features/landing/Faq";

export default function Home() {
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
      <KeyDates />
      <RulesAtAGlance />
      <LadderPreview ratings={getRatings()} matches={getLatestMatches(5)} bots={getBotMap()} />
      <Faq />
      <Closing fan={<RoyalFan />} />
    </SmoothScroll>
  );
}
