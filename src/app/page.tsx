import type { Metadata } from "next";
import StageHero from "@/components/stage/StageHero";
import ReviewStrip from "@/components/stage/ReviewStrip";
import ProblemSolution from "@/components/stage/ProblemSolution";
import HowScoringWorks from "@/components/stage/HowScoringWorks";
import ReportPreview from "@/components/stage/ReportPreview";
import SpotlightShowcase from "@/components/stage/SpotlightShowcase";
import StagePricing from "@/components/stage/StagePricing";
import PrivacyStage from "@/components/stage/PrivacyStage";
import StageFAQ, { FAQ_ITEMS } from "@/components/stage/StageFAQ";
import FinalCurtain from "@/components/stage/FinalCurtain";
import StickyBottomCTA from "@/components/StickyBottomCTA";
import { HERO_IMAGE } from "@/lib/stage-assets";

export const metadata: Metadata = {
  alternates: { canonical: "/" },
};

const faqJsonLd = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: FAQ_ITEMS.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
};

/**
 * Homepage, in the order a parent decides: the problem, what RoutineX is,
 * exactly how to use it, what comes back, the deeper option, the price.
 * One primary action throughout — score a routine, first one 99¢.
 */
export default function Home() {
  return (
    <div data-stage-page>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }} />
      <StageHero image={HERO_IMAGE} />
      <ReviewStrip />
      <ProblemSolution />
      <HowScoringWorks />
      <ReportPreview />
      <SpotlightShowcase home />
      <StagePricing />
      <PrivacyStage />
      <StageFAQ />
      <FinalCurtain lead="scoring" />
      <StickyBottomCTA />
    </div>
  );
}
