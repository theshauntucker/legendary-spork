import type { Metadata } from "next";
import { headers } from "next/headers";
import StageHero from "@/components/stage/StageHero";
import AppShowcase from "@/components/stage/AppShowcase";
import SampleMoments from "@/components/stage/SampleMoments";
import ProblemSolution from "@/components/stage/ProblemSolution";
import HowScoringWorks from "@/components/stage/HowScoringWorks";
import ReportPreview from "@/components/stage/ReportPreview";
import SpotlightShowcase from "@/components/stage/SpotlightShowcase";
import StagePricing from "@/components/stage/StagePricing";
import { SAMPLE } from "@/lib/spotlight/sample";
import PrivacyStage from "@/components/stage/PrivacyStage";
import StageFAQ, { FAQ_ITEMS } from "@/components/stage/StageFAQ";
import FinalCurtain from "@/components/stage/FinalCurtain";
import StickyBottomCTA from "@/components/StickyBottomCTA";
import StageMotion from "@/components/stage/StageMotion";
import { HERO_IMAGE } from "@/lib/stage-assets";
import AppWelcome from "@/components/app/AppWelcome";
import { isNativeIosShell } from "@/lib/native-shell";

export const metadata: Metadata = {
  alternates: { canonical: "/" },
};

const faqJsonLd = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: FAQ_ITEMS.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
};

/**
 * Homepage — marketing first, in the order a parent decides (Dec 13 2026):
 *   1. the problem and the offer (first routine free)
 *   2. proof from real families
 *   3. the SAMPLE — circled frames, what is free, what unlocks — then the
 *      iPhone app itself, in real screens (Dec 24 2026)
 *   4. the three questions families ask, answered
 *   5. exactly how to use it, in three steps
 *   6. the judge sheet that comes back
 *   7. the price
 *   8. the deeper option (Spotlight), privacy, FAQ
 * One primary action throughout — score your first routine free. SEO copy
 * lives in the FAQ at the bottom and on /guides, /events and /pricing.
 */
export default async function Home() {
  // The iPhone app opens here signed out. It gets its own first screen;
  // signed-in people are sent to their dashboard by the middleware.
  if (await isNativeIosShell()) return <AppWelcome />;
  const onIphone = /iPhone|iPod/.test((await headers()).get("user-agent") ?? "");
  return (
    <div data-stage-page>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }} />
      <StageHero image={HERO_IMAGE} onIphone={onIphone} />
      <SampleMoments />
      <AppShowcase />
      <ProblemSolution />
      <HowScoringWorks />
      <ReportPreview />
      <StagePricing hasSpotlightSample={!!SAMPLE.report} />
      <SpotlightShowcase home />
      <PrivacyStage />
      <StageFAQ />
      <FinalCurtain lead="scoring" />
      <StickyBottomCTA />
      <StageMotion />
    </div>
  );
}
