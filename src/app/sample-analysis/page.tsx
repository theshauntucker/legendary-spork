import type { Metadata } from "next";
import { SAMPLE_ROUTINE } from "@/lib/sample-routine";
import SamplePage from "./SamplePage";

export const metadata: Metadata = {
  title: "Sample Dance Score Report: 284 out of 300",
  description:
    "Read a full RoutineX report: a score out of 300, three judges in four categories, circled moments with timestamps, and the fixes ranked with a drill for each. Sample only, AI-generated dancer.",
  alternates: { canonical: "/sample-analysis" },
  robots: { index: true, follow: true },
};

export default function SampleAnalysisPage() {
  return <SamplePage report={SAMPLE_ROUTINE} />;
}
