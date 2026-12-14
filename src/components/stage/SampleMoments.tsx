import type { CSSProperties } from "react";
import Link from "next/link";
import StageImage from "@/components/stage/StageImage";
import { ARABESQUE_IMAGE, ARABESQUE_2_IMAGE, HERO_IMAGE, type StageAsset } from "@/lib/stage-assets";

/**
 * The product, shown before it is explained: the frame, the timestamp, the
 * circle, the note. One note is open and two are blurred — exactly how a free
 * sample report looks — so the offer needs no paragraph to explain it.
 *
 * The figures are generated stage photographs, labelled as a sample. The
 * blurred lines are placeholder letters, the same as in a real locked report.
 *
 * Motion: each card rises in turn, then its circle tightens onto the spot
 * and rings once (st-lock in stage.css) — the product's one gesture.
 */
type Moment = {
  asset: StageAsset;
  time: string;
  spot: string;
  x: number;
  y: number;
  good: boolean;
  open: boolean;
  note: string;
};

const MOMENTS: Moment[] = [
  {
    asset: HERO_IMAGE,
    time: "0:32",
    spot: "Back leg",
    x: 43,
    y: 57,
    good: true,
    open: true,
    note: "Grand jeté hits a full split at the top of the leap and the back leg stays straight through the knee. This is the picture a judge remembers.",
  },
  {
    asset: ARABESQUE_IMAGE,
    time: "1:23",
    spot: "Supporting ankle",
    x: 51.5,
    y: 82,
    good: false,
    open: false,
    note: "Routi nexscore sthewh oleroutin elikea panelo fjudges routin exscores thewhole routinel ikeapan elofjud gesrou tinexsc.",
  },
  {
    asset: ARABESQUE_2_IMAGE,
    time: "2:15",
    spot: "Working foot",
    x: 31,
    y: 36,
    good: false,
    open: false,
    note: "Oresthe wholero utinelik eapanel ofjudge sroutine xscores thewho leroutine likeap anelofju dgesrout inexsco.",
  },
];

const FREE = ["The score out of 300 and the award level", "All three judges, category by category", "Every timestamp and every circled frame", "One note, in full"];
const UNLOCK = ["What the judges saw at every circled moment", "The fixes, ranked by how many points each is worth", "A drill for each fix", "Written feedback on all four categories, plus the PDF"];

export default function SampleMoments() {
  return (
    <section id="sample" className="relative scroll-mt-24 overflow-hidden py-20 sm:py-28">
      <div className="st-pool -right-24 top-0 h-96 w-96 bg-[radial-gradient(closest-side,rgba(236,72,153,0.16),transparent)]" />
      <div className="st-wrap relative">
        <p className="st-runner" data-reveal>See it before you try it</p>
        <h2 className="st-h2 mt-3 max-w-3xl" data-reveal style={{ "--d": 1 } as CSSProperties}>The exact second it happens. Circled on the frame.</h2>
        <p className="st-lede mt-5" data-reveal style={{ "--d": 2 } as CSSProperties}>
          Every report marks the moments that earned points and the moments that cost them, on your dancer&apos;s own frames. Your first routine is scored free. Here is what that sample looks like.
        </p>

        <ul className="mt-12 grid gap-6 lg:grid-cols-3">
          {MOMENTS.map((m, i) => (
            <li key={m.time} className="overflow-hidden rounded-3xl border border-white/10 bg-white/[0.035]" data-reveal="frame" style={{ "--d": i } as CSSProperties}>
              <div className="relative">
                <StageImage asset={m.asset} sizes="(min-width: 1024px) 33vw, 100vw" className="block h-auto w-full" />
                <span
                  aria-hidden
                  className={`st-lock absolute rounded-full border-[3px] ${m.good ? "border-emerald-300 text-emerald-300 shadow-[0_0_0_2px_rgba(0,0,0,0.5),0_0_22px_rgba(110,231,183,0.55)]" : "border-amber-300 text-amber-300 shadow-[0_0_0_2px_rgba(0,0,0,0.5),0_0_22px_rgba(251,191,36,0.6)]"}`}
                  style={{ left: `${m.x}%`, top: `${m.y}%`, width: "17%", aspectRatio: "1 / 1" }}
                />
                <span className="absolute left-3 top-3 rounded-md bg-black/70 px-2 py-1 font-mono text-xs font-bold text-white">{m.time}</span>
                <span className={`absolute right-3 top-3 rounded-full px-2.5 py-1 text-[11px] font-bold ${m.open ? "bg-emerald-300 text-black" : "bg-amber-300 text-black"}`}>
                  {m.open ? "Open in your free sample" : "Unlocks with the full report"}
                </span>
              </div>
              <div className="p-6">
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-zinc-400">
                  {m.time} · {m.spot} · {m.good ? "Earned points" : "Cost points"}
                </p>
                <p className={`mt-3 text-[15.5px] leading-relaxed text-zinc-200 ${m.open ? "" : "select-none blur-[5px]"}`} aria-hidden={!m.open}>
                  {m.note}
                </p>
              </div>
            </li>
          ))}
        </ul>
        <p className="mt-4 text-xs text-zinc-500">Sample. AI-generated figures, not a real dancer. Blurred notes are placeholders.</p>

        <div className="mt-12 grid gap-6 md:grid-cols-2">
          <div className="rounded-3xl border border-emerald-300/25 bg-emerald-300/[0.05] p-7" data-reveal>
            <p className="text-sm font-semibold text-emerald-200">Free — your first routine</p>
            <ul className="mt-4 space-y-2.5 text-[15.5px] text-zinc-200">
              {FREE.map((t) => (
                <li key={t} className="flex gap-3"><span aria-hidden className="text-emerald-300">✓</span>{t}</li>
              ))}
            </ul>
          </div>
          <div className="rounded-3xl border border-amber-300/25 bg-amber-300/[0.05] p-7" data-reveal style={{ "--d": 1 } as CSSProperties}>
            <p className="text-sm font-semibold text-amber-200">Unlock the full report — from $1.99</p>
            <ul className="mt-4 space-y-2.5 text-[15.5px] text-zinc-200">
              {UNLOCK.map((t) => (
                <li key={t} className="flex gap-3"><span aria-hidden className="text-amber-300">+</span>{t}</li>
              ))}
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col gap-3 sm:flex-row sm:items-center" data-reveal>
          <Link href="/signup" className="st-btn st-btn-sunset justify-center">Score my first routine free</Link>
          <Link href="/sample-analysis" className="st-btn st-btn-ghost justify-center">Read a full sample report</Link>
        </div>
        <p className="mt-4 text-sm text-zinc-500">No card to start. Your video never leaves your phone.</p>
      </div>
    </section>
  );
}
