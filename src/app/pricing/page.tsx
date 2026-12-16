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
    <main data-stage-page className="pt-10">
      <div className="st-wrap pt-20 sm:pt-24">
        <p className="st-runner">Pricing</p>
        <h1 className="st-display mt-3 text-4xl sm:text-6xl">Score a routine. Or break one dancer down.</h1>
        <p className="st-lede mt-5">Your first routine is free. Full reports start at $1.99. Put one dancer under the Spotlight for $14.99. Single and pack credits never expire. Season Member credits reset each month.</p>
      </div>
      <StagePricing hasSpotlightSample={!!SAMPLE.report} />
      <StageFAQ />
      <FinalCurtain />
    </main>
  );
}
