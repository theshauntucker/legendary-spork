import Link from "next/link";
import AnalysisReport from "@/app/analysis/[id]/AnalysisReport";
import FinalCurtain from "@/components/stage/FinalCurtain";
import GetTheApp from "@/components/app/GetTheApp";
import type { AnalysisData } from "@/components/report/types";

/** The report itself, not a picture of it: the same screen a customer opens. */
export default function SamplePage({ report }: { report: AnalysisData }) {
  const cheer = report.demo === "cheer";
  return (
    <>
      <AnalysisReport analysis={report} />
      <div className="rx-screen !pt-0">
        <section className="rx-card rx-card-lit rx-pad">
          <h2 className="rx-h1 !text-[1.9rem]">Now score yours</h2>
          <p className="rx-sub mt-2">
            Your first routine is free: the score, the judge sheet and the first circled moment. The full report opens from $1.99. No card to start, and the video never leaves your phone.
          </p>
          <Link href="/signup" className="rx-btn rx-btn-main rx-block mt-5">Score my first routine free</Link>
        </section>
        <div className="mt-3.5"><GetTheApp from={cheer ? "sample-cheer" : "sample-report"} /></div>
        <p className="mt-6 text-center text-[0.95rem] text-[#A9A7B2]">
          Want one {cheer ? "athlete" : "dancer"} measured frame by frame? <Link href="/spotlight/sample" className="text-white underline decoration-white/30 underline-offset-4">Read a Spotlight sample</Link>
        </p>
      </div>
      <div className="web-only"><FinalCurtain lead="scoring" /></div>
    </>
  );
}
