import type { Metadata } from "next";
import Link from "next/link";
import FinalCurtain from "@/components/stage/FinalCurtain";
import ReadingCta from "@/components/stage/ReadingCta";

export const metadata: Metadata = {
  title: "Our Approach: What an AI Dance Score Can and Can't Do",
  description: "How RoutineX scores a dance or cheer routine, what the number means, where AI gets it wrong, and what happens to your video.",
  alternates: { canonical: "/our-approach" },
};

export default function OurApproachPage() {
  return (
    <div data-stage-page>
      <article className="st-wrap max-w-3xl pb-20 pt-8 sm:pt-14">
        <h1 className="st-display text-balance text-[2.6rem] sm:text-6xl">What an AI score can do, and what it can&apos;t</h1>
        <p className="st-lede mt-5">A straight answer from the dance parents who built this.</p>

        <div className="st-prose mt-10">
          <p>Good feedback is hard to get, and it usually only comes on competition day. Between events you&apos;re left guessing what to work on. That gap is the reason RoutineX exists.</p>

          <h2>What it does well</h2>
          <p>It catches things you might miss from the wings. The left arm that drops in the pirouette at 1:23. The energy dip in the bridge. The formation that breaks for half a second at 2:15. You get the timestamp, the frame, and a drill, on a practice video you already have.</p>
          <p>It also doesn&apos;t get tired and it doesn&apos;t have favorites. Every run is scored against the same categories, so you can tell whether the routine is getting better.</p>

          <h2>What it gets wrong</h2>
          <p>AI isn&apos;t perfect. The score is an estimate based on competition judging categories, not an official result. A real panel may land higher or lower, and it sees things a camera doesn&apos;t.</p>
          <p>When the number is off by a few points, the notes underneath are still worth reading. Work on the notes, not the number.</p>

          <h2>How to use it</h2>
          <p>Film a run-through. Read the report. Pick the top two or three fixes and work on those. Film it again in a week or two and see what moved. It sits alongside your coach and your studio. It doesn&apos;t replace either one.</p>

          <h2>What happens to your video</h2>
          <p>The video never leaves your phone. RoutineX pulls still frames from it on the device and sends only those frames to the AI. They&apos;re deleted within 24 hours, and you can delete them sooner from the report. We don&apos;t store videos and we don&apos;t sell data. The <Link href="/privacy">privacy policy</Link> has the details.</p>

          <h2>The fine print, in plain words</h2>
          <ul>
            <li>Scores are AI estimates for practice, not official competition results.</li>
            <li>Your competition scores will differ. This is a training tool, not a prediction.</li>
            <li>Every company grades on its own chart. See <Link href="/guides/scoring-by-company">what your score means at each competition</Link>.</li>
          </ul>
        </div>
        <div className="mt-16"><ReadingCta from="our-approach" title="Try it on one routine" /></div>
      </article>
      <FinalCurtain lead="scoring" />
    </div>
  );
}
