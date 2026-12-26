import type { Metadata } from "next";
import StagePricing from "@/components/stage/StagePricing";
import { SAMPLE } from "@/lib/spotlight/sample";
import StageFAQ from "@/components/stage/StageFAQ";
import FinalCurtain from "@/components/stage/FinalCurtain";

export const metadata: Metadata = {
  title: "Pricing — first routine free, full reports from $1.99",
  description:
    "RoutineX pricing: your first routine is scored free with a sample report. Full reports are $1.99 each, $9.99 for five, or $4.99/mo for four as a Season Member. RoutineX Spotlight, the frame-by-frame technique breakdown of one dancer, is $14.99.",
  alternates: { canonical: "/pricing" },
  robots: { index: true, follow: true },
};

export default function PricingPage() {
  return (
    <div data-stage-page>
      <div className="st-wrap pt-8 sm:pt-14">
        <h1 className="st-display text-4xl sm:text-6xl">Free to start. $1.99 for a full report.</h1>
        <p className="st-lede mt-5">No card to start, no subscription required. Single and pack credits never expire; Season Member reports reset each month.</p>
      </div>
      <StagePricing hasSpotlightSample={!!SAMPLE.report} heading={false} />
      <StageFAQ />
      <FinalCurtain lead="scoring" />
    </div>
  );
}
