import type { Metadata } from "next";
import { SAMPLE_CHEER } from "@/lib/sample-routine";
import SamplePage from "../SamplePage";

export const metadata: Metadata = {
  title: "Sample Cheer Score Report: 282 out of 300",
  description:
    "Read a full cheer report: a score out of 300, three judges in four categories, a circled toe touch, and the fixes ranked with a drill for each. Sample only, AI-generated athlete.",
  alternates: { canonical: "/sample-analysis/cheer" },
  robots: { index: true, follow: true },
};

export default function SampleCheerPage() {
  return <SamplePage report={SAMPLE_CHEER} />;
}
