import Link from "next/link";
import AnnotatedFrame from "@/components/spotlight/AnnotatedFrame";
import { formatTime, type Crop, type Pose } from "@/lib/spotlight/landmarks";
import { reportCrops } from "@/lib/spotlight/present";
import type { Annotation } from "@/lib/spotlight/types";
import { SAMPLE } from "@/lib/spotlight/sample";
import { DEMO_FRAMES } from "@/lib/spotlight/demo";
import MoveRail from "@/components/stage/MoveRail";
import type { CSSProperties } from "react";

const SAMPLE_PICKS = [5, 17, 22, 7, 4, 28];

/**
 * The product, shown. Annotated frames in a horizontal rail — the lines on
 * the dancer are the memorable thing, so everything around them stays quiet.
 * The homepage shows the demo frames (generated photographs run through the
 * real tracker) because they cover dance and cheer. The Spotlight page shows
 * moments from the public sample report. Both carry a label saying the dancer
 * is AI-generated; keep it. The rail steps with arrows and dots; each frame's lines
 * trace in when it scrolls into view.
 */
export default function SpotlightShowcase({ home = false }: { home?: boolean }) {
  const { report, frames, urls } = SAMPLE;
  // The moments that say the most on their own: the top of the extension, the
  // jump, the fix after the landing, the frame to copy, the way up.
  const moments = report && !home ? SAMPLE_PICKS.flatMap((i) => report.moments.filter((m) => m.frame === i && urls[i])) : [];
  const crops = report ? reportCrops(report, frames) : {};
  const label = moments.length ? "Sample · AI-generated dancer · real pose measurements" : "Demo · AI-generated figure · real pose measurements";
  const cards: Array<{ key: string; src: string; pose: Pose | null; w: number; h: number; annotations: Annotation[]; title: string; time: string; analysis: string; crop?: Crop }> = moments.length
    ? moments.map((m) => { const f = frames[m.frame]; return { key: String(m.frame), src: urls[m.frame], pose: f.pose, w: f.w, h: f.h, annotations: m.annotations, title: m.title, time: formatTime(f.t), analysis: m.analysis, crop: crops[m.frame] }; })
    : DEMO_FRAMES.map((d) => ({ key: d.key, src: `${d.src}.jpg`, pose: d.pose, w: d.w, h: d.h, annotations: d.annotations, title: d.title, time: "", analysis: d.analysis }));
  return (
    <section id="spotlight" className="relative py-20 sm:py-28">
      <div className="st-wrap">
        <div className="grid gap-10 lg:grid-cols-[minmax(0,22rem)_1fr] lg:gap-14">
          <div className="lg:sticky lg:top-28 lg:self-start" data-reveal>
            <p className="st-runner">{home ? "Want to go deeper? RoutineX Spotlight" : "RoutineX Spotlight"}</p>
            <h2 className="st-h2 mt-3">{home ? "One dancer. The fix drawn right on the picture." : "The breakdown, drawn on her."}</h2>
            {home ? (
              <>
                <p className="mt-5 text-[17px] leading-relaxed text-zinc-300">
                  Spotlight freezes the key moments of one dancer&apos;s routine and draws the correction on the frame: where the leg is, and where it should be. Gold is what&apos;s working. Pink is what to change.
                </p>
                <ul className="mt-6 space-y-2 text-[15.5px] text-zinc-300">
                  <li>12–16 key moments, measured on the dancer&apos;s own frames</li>
                  <li>Drills with sets and reps, plus a four-week plan</li>
                  <li>A PDF you can hand to the teacher</li>
                </ul>
              </>
            ) : (
              <>
                <p className="mt-5 text-[17px] leading-relaxed text-zinc-300">
                  Every angle on these frames is measured from the figure&apos;s pose. Gold marks what is working. Pink marks what to change. The dashed line is where the line should be.
                </p>
                <ul className="mt-6 space-y-2 text-[15px] text-zinc-400">
                  <li>12–16 key moments, chosen from 60–80 tracked frames</li>
                  <li>The corrected limb drawn beside hers, so she sees the difference</li>
                  <li>Seven category scores and how it reads on a judge&apos;s card</li>
                  <li>Priorities with the cause, drills with sets, reps and a cue</li>
                  <li>Competition-day cues, a four-week plan, a PDF for her teacher</li>
                </ul>
              </>
            )}
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link href={home ? "/spotlight" : "/spotlight/new"} className={`st-btn ${home ? "st-btn-ghost" : "st-btn-sunset"}`}>{home ? "See Spotlight — $14.99" : "Get her breakdown — $14.99"}</Link>
              {report && <Link href="/spotlight/sample" className="st-btn st-btn-ghost">Read the full sample</Link>}
            </div>
            <p className="mt-4 text-xs text-zinc-400">{label}</p>
          </div>
          <div className="min-w-0">
            <MoveRail>
              {cards.map((c, i) => (
                <figure key={c.key} className={moments.length ? "w-[82vw] max-w-[440px] sm:w-[420px] lg:w-[440px]" : "w-[82vw] max-w-[640px] sm:w-[560px] lg:w-[640px]"} data-reveal="frame" style={{ "--d": Math.min(i, 1) } as CSSProperties}>
                  <div className="relative">
                    <AnnotatedFrame src={c.src} pose={c.pose} annotations={c.annotations} w={c.w} h={c.h} crop={c.crop} className="st-frame" alt={c.title} draw />
                    <p className="pointer-events-none absolute left-3 top-3 max-w-[calc(100%-1.5rem)] whitespace-nowrap rounded-full bg-black/80 px-2.5 py-1.5 text-[10px] font-medium leading-snug tracking-wide text-zinc-100 ring-1 ring-white/20 sm:px-3 sm:text-[11px]">
                      {label}
                    </p>
                  </div>
                  <figcaption className="mt-3 flex items-baseline justify-between gap-4 text-sm">
                    <span className="font-[family-name:var(--font-display)] text-lg text-zinc-100">{c.title}</span>
                    {c.time && <span className="text-zinc-500">{c.time}</span>}
                  </figcaption>
                  <p className={`mt-1 text-sm leading-relaxed text-zinc-400 ${home ? "line-clamp-2" : "line-clamp-3"}`}>{c.analysis}</p>
                </figure>
              ))}
            </MoveRail>
          </div>
        </div>
      </div>
    </section>
  );
}
