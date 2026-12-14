"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { animate, motion, useInView, useReducedMotion, useScroll, useTransform } from "framer-motion";

/**
 * What comes back. The card is the public sample report (same routine and
 * numbers as /sample-analysis), so the total always reconciles with the
 * judge sheet: 93.0 + 89.5 + 95.5 = 278. It tilts flat as it scrolls into
 * view and the score counts up once.
 */
const CATEGORIES: Array<[string, number, number]> = [
  ["Technique", 32.2, 35],
  ["Performance", 33.2, 35],
  ["Choreography", 18.3, 20],
  ["Overall Impression", 9.0, 10],
];
const NOTES: Array<[string, string, boolean]> = [
  ["0:32", "Leap sequence: excellent height, watch the left arm", false],
  ["1:23", "Arm placement dropped during the pirouette — easy fix", false],
  ["2:15", "Floor work: creative and well executed — standout moment", true],
];
const POINTS = [
  ["A score out of 300 and an award level", "High Gold, Platinum or Diamond — the same kind of award levels you see at competitions."],
  ["Three judges, four categories", "Technique, Performance, Choreography and Overall Impression, each with written feedback."],
  ["Timestamped notes, circled on the frame", "The exact second something worked or cost points, and where on the dancer to look."],
  ["A fix-first list with drills", "The top priorities in order, how long each usually takes to clean up, and a drill for each."],
];
const TOTAL = 278;

export default function ReportPreview() {
  const ref = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const inView = useInView(ref, { once: true, amount: 0.35 });
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "center center"] });
  const rotateX = useTransform(scrollYProgress, [0, 1], [reduce ? 0 : 18, 0]);
  const scale = useTransform(scrollYProgress, [0, 1], [reduce ? 1 : 0.92, 1]);
  const glow = useTransform(scrollYProgress, [0, 1], [0.25, 1]);
  const [score, setScore] = useState(TOTAL);

  useEffect(() => {
    if (!inView || reduce) return;
    const c = animate(271, TOTAL, { duration: 1.4, ease: [0.16, 1, 0.3, 1], onUpdate: (v) => setScore(Math.round(v)) });
    return () => c.stop();
  }, [inView, reduce]);

  return (
    <section id="report" className="relative scroll-mt-24 overflow-hidden py-20 sm:py-28">
      <div className="st-wrap grid gap-x-16 gap-y-10 lg:grid-cols-[1fr_1.05fr]">
        <div className="lg:col-start-1 lg:row-start-1 lg:self-end" data-reveal>
          <p className="st-runner">What you get back</p>
          <h2 className="st-h2 mt-3">A judge&apos;s sheet you can actually use.</h2>
        </div>
        <div className="order-3 lg:order-none lg:col-start-1 lg:row-start-2" data-reveal>
          <ul className="space-y-6">
            {POINTS.map(([t, b]) => (
              <li key={t} className="flex gap-4">
                <span aria-hidden className="mt-2 h-2.5 w-2.5 shrink-0 rounded-full bg-[linear-gradient(135deg,#EC4899,#FBBF24)]" />
                <div>
                  <p className="text-xl font-semibold text-white">{t}</p>
                  <p className="mt-1 text-[15.5px] leading-relaxed text-zinc-400">{b}</p>
                </div>
              </li>
            ))}
          </ul>
          <div className="mt-9 flex flex-col gap-3 sm:flex-row">
            <Link href="/sample-analysis" className="st-btn st-btn-ghost justify-center">Read the full sample report</Link>
            <Link href="/signup" className="st-btn st-btn-sunset justify-center">Score my first routine free</Link>
          </div>
        </div>

        <div ref={ref} className="relative order-2 [perspective:1400px] lg:order-none lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:self-center">
          <motion.div style={{ opacity: glow }} className="st-pool left-1/2 top-1/2 h-[26rem] w-[26rem] -translate-x-1/2 -translate-y-1/2 bg-[radial-gradient(closest-side,rgba(236,72,153,0.28),rgba(251,191,36,0.12),transparent)]" />
          <motion.div style={{ rotateX, scale, transformOrigin: "50% 100%" }} className="relative overflow-hidden rounded-[1.75rem] border border-white/12 bg-[#121016] shadow-[0_60px_120px_-40px_rgba(0,0,0,0.95)]">
            <div className="bg-[linear-gradient(120deg,rgba(147,51,234,0.38),rgba(236,72,153,0.3)_55%,rgba(245,158,11,0.26))] p-6 sm:p-7">
              <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-amber-200">Sample report</p>
              <div className="mt-3 flex items-end justify-between gap-4">
                <div className="min-w-0">
                  <p className="text-lg font-semibold leading-snug text-white sm:text-xl">Teen Jazz Solo — &ldquo;Into the Light&rdquo;</p>
                  <p className="mt-1 text-sm text-zinc-200/80">Teen division · Jazz · 2:45</p>
                </div>
                <div className="shrink-0 text-right">
                  <p className="st-display text-6xl leading-none text-white tabular-nums sm:text-7xl">{score}</p>
                  <p className="mt-1 text-xs text-zinc-200/80">out of 300</p>
                </div>
              </div>
              <div className="mt-5 flex items-center gap-3">
                <span className="rounded-full bg-amber-300 px-3 py-1 text-xs font-bold text-black">High Gold</span>
                <div className="relative h-2 flex-1 overflow-hidden rounded-full bg-black/35">
                  <motion.div initial={{ width: 0 }} animate={inView ? { width: `${((TOTAL - 270) / 30) * 100}%` } : {}} transition={{ duration: 1.4, ease: [0.16, 1, 0.3, 1] }} className="h-full rounded-full bg-[linear-gradient(90deg,#F472B6,#FBBF24)]" />
                </div>
                <span className="text-[11px] text-zinc-200/70">Diamond 290</span>
              </div>
            </div>

            <div className="grid gap-x-8 gap-y-4 p-6 sm:grid-cols-2 sm:p-7">
              {CATEGORIES.map(([name, avg, max], i) => (
                <div key={name}>
                  <div className="flex items-baseline justify-between text-sm">
                    <span className="text-zinc-300">{name}</span>
                    <span className="font-semibold tabular-nums text-white">{avg.toFixed(1)}<span className="font-normal text-zinc-500"> / {max}</span></span>
                  </div>
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10">
                    <motion.div initial={{ width: 0 }} animate={inView ? { width: `${(avg / max) * 100}%` } : {}} transition={{ duration: 1.1, delay: 0.15 + i * 0.1, ease: [0.16, 1, 0.3, 1] }} className="h-full rounded-full bg-[linear-gradient(90deg,#9333EA,#EC4899,#F59E0B)]" />
                  </div>
                </div>
              ))}
            </div>

            <div className="border-t border-white/10 p-6 sm:p-7">
              <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-zinc-500">Timestamped notes</p>
              <ul className="mt-4 space-y-3">
                {NOTES.map(([t, note, good], i) => (
                  <motion.li key={t} initial={{ opacity: 0, x: reduce ? 0 : 16 }} animate={inView ? { opacity: 1, x: 0 } : {}} transition={{ duration: 0.6, delay: 0.5 + i * 0.14 }} className="flex items-start gap-3 text-[15px]">
                    <span className={`mt-0.5 shrink-0 rounded-md px-2 py-0.5 text-xs font-semibold tabular-nums ${good ? "bg-amber-300/15 text-amber-200" : "bg-pink-400/15 text-pink-200"}`}>{t}</span>
                    <span className="leading-snug text-zinc-200">{note}</span>
                  </motion.li>
                ))}
              </ul>
              <div className="mt-6 rounded-2xl border border-white/10 bg-white/[0.04] p-4">
                <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-zinc-500">Fix first</p>
                <p className="mt-1.5 font-semibold text-white">Arm placement consistency during turns</p>
                <p className="mt-0.5 text-sm text-zinc-400">High impact · usually 1–2 weeks</p>
              </div>
            </div>
          </motion.div>
          <p className="mt-4 text-center text-xs text-zinc-500">Sample report. Not a real dancer&apos;s score.</p>
        </div>
      </div>
    </section>
  );
}
