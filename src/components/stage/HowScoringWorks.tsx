import type { CSSProperties } from "react";
import Link from "next/link";
import AppStoreBadge from "@/components/AppStoreBadge";

/**
 * Exact instructions, three steps, nothing to interpret. The numbers are a
 * real sequence, so they earn their place.
 */
const STEPS = [
  {
    n: "1",
    title: "Film one full run-through",
    body: "Use your phone, held sideways, whole body in the shot. A studio rehearsal, a living-room take or last weekend's competition all work. Solos, duos, groups and full teams.",
  },
  {
    n: "2",
    title: "Choose the video",
    body: "Create your free account, choose the video, pick the style, solo or group and the age division, and tap Score my routine. No card. The video stays on your phone — only still frames are sent.",
  },
  {
    n: "3",
    title: "Read your free sample report",
    body: "In one to three minutes you have the score, the award level, all three judges and the first moment circled on the frame. Unlock the rest from $1.99: every note, the ranked fixes and a drill for each.",
  },
];

export default function HowScoringWorks() {
  return (
    <section id="how-it-works" className="relative scroll-mt-24 border-y border-white/[0.06] bg-[#0C0B10] py-20 sm:py-28">
      <div className="st-wrap">
        <p className="st-runner" data-reveal>How it works</p>
        <h2 className="st-h2 mt-3 max-w-2xl" data-reveal style={{ "--d": 1 } as CSSProperties}>Three steps. About two minutes.</h2>
        <ol className="mt-12 grid gap-10 md:grid-cols-3 md:gap-8">
          {STEPS.map((s, i) => (
            <li key={s.n} className="border-t border-white/10 pt-6" data-reveal style={{ "--d": i * 1.5 } as CSSProperties}>
              <span className="st-display bg-[linear-gradient(100deg,#C084FC,#F472B6,#FBBF24)] bg-clip-text text-6xl text-transparent">{s.n}</span>
              <h3 className="mt-3 text-2xl font-semibold text-white">{s.title}</h3>
              <p className="mt-3 text-[16px] leading-relaxed text-zinc-300">{s.body}</p>
            </li>
          ))}
        </ol>
        <div className="mt-12 flex flex-col gap-4 sm:flex-row sm:items-center" data-reveal>
          <Link href="/signup" className="st-btn st-btn-sunset justify-center">Score my first routine free</Link>
          <AppStoreBadge variant="white" height={44} />
        </div>
        <p className="mt-4 text-sm text-zinc-500">Works in any phone or computer browser, or in the iPhone app.</p>
      </div>
    </section>
  );
}
