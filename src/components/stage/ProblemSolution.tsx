import type { CSSProperties } from "react";
import StageImage from "@/components/stage/StageImage";
import { STAGE_1_IMAGE } from "@/lib/stage-assets";

/**
 * The problem, in the customer's own words. These three questions are the
 * ones families pick most when they upload — so the page answers them
 * before it explains anything else.
 */
const ANSWERS = [
  {
    q: "What’s costing us points?",
    a: "Timestamped notes on the exact moment it happens, circled on the frame — like the arm that drops in the pirouette at 1:23, or the section where the energy dips.",
  },
  {
    q: "Is the technique clean?",
    a: "Three AI judges score Technique, Performance, Choreography and Overall Impression, and each number comes with the reason behind it.",
  },
  {
    q: "Are we competition-ready?",
    a: "A score out of 300 and an award level — High Gold, Platinum or Diamond — while there is still time to do something about it.",
  },
];

export default function ProblemSolution() {
  return (
    <section className="relative overflow-hidden py-20 sm:py-28">
      <div className="st-pool -left-24 top-10 h-80 w-80 bg-[radial-gradient(closest-side,rgba(147,51,234,0.18),transparent)]" />
      <div className="st-wrap relative">
        <div className="grid items-end gap-10 lg:grid-cols-[1.15fr_1fr] lg:gap-16">
          <div data-reveal>
            <p className="st-runner">The problem</p>
            <h2 className="st-h2 mt-3">A score sheet gives you a number. It doesn&apos;t tell you what to fix.</h2>
            <p className="mt-6 max-w-xl text-[17px] leading-relaxed text-zinc-300">
              You pay the entry fees, sit through the whole weekend, and go home with three numbers and no explanation. By then the competition is over. RoutineX gives you the judge&apos;s-eye view at practice, when a fix can still change the score.
            </p>
          </div>
          <div className="st-frame relative hidden aspect-[16/9] lg:block" data-reveal="frame" style={{ "--d": 2 } as CSSProperties}>
            <StageImage asset={STAGE_1_IMAGE} sizes="40vw" className="h-full w-full object-cover" />
            <div className="absolute inset-0 bg-[linear-gradient(180deg,transparent_40%,rgba(9,9,11,0.7))]" />
          </div>
        </div>

        <p className="mt-16 text-sm uppercase tracking-[0.18em] text-zinc-500" data-reveal="fade">The three questions families ask most</p>
        <ul className="mt-6 grid gap-5 md:grid-cols-3">
          {ANSWERS.map((x, i) => (
            <li key={x.q} className="rounded-3xl border border-white/10 bg-white/[0.035] p-7" data-reveal style={{ "--d": i } as CSSProperties}>
              <h3 className="st-display text-[1.7rem] leading-tight text-white">&ldquo;{x.q}&rdquo;</h3>
              <p className="mt-4 text-[15.5px] leading-relaxed text-zinc-300">{x.a}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
