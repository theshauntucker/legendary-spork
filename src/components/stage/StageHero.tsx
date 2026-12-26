"use client";

import { useRef, type CSSProperties } from "react";
import Link from "next/link";
import { motion, useReducedMotion, useScroll, useTransform } from "framer-motion";
import AppStoreBadge from "@/components/AppStoreBadge";
import StageImage from "@/components/stage/StageImage";
import { ARABESQUE_2_IMAGE, type StageAsset } from "@/lib/stage-assets";

/**
 * Hero — a dark competition stage. The generated stage photograph sits
 * behind a haze and drifts up slower than the page (parallax), the warm
 * spotlight pool tracks the scroll.
 * One orchestrated load: the image settles from 1.06→1 while the headline,
 * the offer and the proof row rise in sequence. The entrance is CSS
 * (st-settle / st-enter in stage.css), so it starts at first paint instead of
 * waiting for the script — the headline is never held invisible.
 */
export default function StageHero({ image, onIphone = false }: { image?: StageAsset; /** Reading this on an iPhone, in the browser. */ onIphone?: boolean }) {
  const ref = useRef<HTMLElement>(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end start"] });
  const imgY = useTransform(scrollYProgress, [0, 1], ["0%", reduce ? "0%" : "18%"]);
  const imgScale = useTransform(scrollYProgress, [0, 1], [1, reduce ? 1 : 1.08]);
  const fade = useTransform(scrollYProgress, [0, 0.6], [1, 0.15]);
  const poolY = useTransform(scrollYProgress, [0, 1], ["0%", reduce ? "0%" : "-30%"]);

  return (
    <section ref={ref} className="st-hero relative isolate min-h-[100svh] overflow-hidden">
      {/* Stage photograph */}
      <motion.div style={{ y: imgY, scale: imgScale }} className="absolute inset-x-0 top-0 -z-20 h-[58svh] lg:inset-0 lg:h-auto">
        {image ? (
          <div className="st-settle h-full w-full">
            <StageImage asset={image} portrait={ARABESQUE_2_IMAGE} priority sizes="100vw" className="h-full w-full object-cover object-[50%_40%] lg:object-[62%_40%] lg:translate-x-[15%] lg:scale-[1.26]" />
          </div>
        ) : (
          <div className="h-full w-full bg-[radial-gradient(70%_60%_at_70%_35%,rgba(249,115,22,0.18),transparent_60%),radial-gradient(50%_50%_at_20%_60%,rgba(147,51,234,0.16),transparent_60%)]" />
        )}
      </motion.div>
      {/* Haze + vignette so type always sits on black */}
      <div className="absolute inset-x-0 top-0 -z-10 h-[58svh] bg-[linear-gradient(180deg,rgba(9,9,11,0.45)_0%,rgba(9,9,11,0.05)_26%,rgba(9,9,11,0.5)_52%,rgba(9,9,11,0.92)_70%,#09090B_86%)] lg:hidden" />
      <div className="absolute inset-0 -z-10 hidden bg-[linear-gradient(180deg,rgba(9,9,11,0.45)_0%,rgba(9,9,11,0.08)_35%,rgba(9,9,11,0.78)_80%,#09090B_100%)] lg:block" />
      <div className="absolute inset-0 -z-10 hidden bg-[linear-gradient(90deg,rgba(9,9,11,0.8)_0%,rgba(9,9,11,0.28)_42%,rgba(9,9,11,0)_70%)] lg:block" />
      <motion.div style={{ y: poolY, opacity: fade }} className="st-pool -z-10 left-[55%] top-[5%] h-[60vh] w-[60vw] bg-[radial-gradient(closest-side,rgba(251,191,36,0.22),rgba(249,115,22,0.1),transparent)]" />

      <div className="st-wrap relative flex min-h-[100svh] flex-col pt-[28svh] pb-14 lg:pt-28">
        <motion.div style={{ opacity: fade }} className="mt-auto max-w-[54rem]">
          <p className="st-runner st-enter hidden sm:block">For competitive dance and cheer families</p>
          <h1 className="st-display st-enter text-[2.3rem] sm:mt-4 sm:text-6xl xl:text-[4.6rem]" style={{ "--d": 1 } as CSSProperties}>
            Find out what&apos;s costing your dancer points.
          </h1>
          <p className="st-lede st-enter mt-5 !text-zinc-200 sm:mt-6" style={{ "--d": 2 } as CSSProperties}>
            RoutineX scores a routine the way a competition panel does. Film it on your phone. In about two minutes you get a score out of 300 and the exact moments to fix, circled on the frame. Your first routine is free.
          </p>
          <div className="st-enter mt-6 flex flex-col gap-3 sm:mt-8 sm:flex-row sm:items-center" style={{ "--d": 3 } as CSSProperties}>
            <Link href="/signup" className="st-btn st-btn-sunset justify-center">Score my first routine free</Link>
            {onIphone ? (
              <a href="/app?from=hero" className="st-btn justify-center !bg-white !text-black"><AppleMark /> Get the iPhone app</a>
            ) : (
              <Link href="#sample" className="st-btn st-btn-ghost justify-center">See what you get</Link>
            )}
          </div>
          <p className="st-enter mt-3 text-xs text-zinc-400" style={{ "--d": 3 } as CSSProperties}>AI practice score, not an official competition score.</p>
          <dl className="st-enter mt-9 grid max-w-xl grid-cols-3 gap-4 border-t border-white/10 pt-6" style={{ "--d": 4 } as CSSProperties}>
            <div className="flex flex-col-reverse gap-1"><dt className="text-xs leading-snug text-zinc-400 sm:text-sm">Score and award level</dt><dd className="st-display text-2xl text-white sm:text-3xl">Out of 300</dd></div>
            <div className="flex flex-col-reverse gap-1"><dt className="text-xs leading-snug text-zinc-400 sm:text-sm">From upload to report</dt><dd className="st-display text-2xl text-white sm:text-3xl">1–3 min</dd></div>
            <div className="flex flex-col-reverse gap-1"><dt className="text-xs leading-snug text-zinc-400 sm:text-sm">Your first routine</dt><dd className="st-display text-2xl text-white sm:text-3xl">Free</dd></div>
          </dl>
          <div className="st-enter mt-7 flex flex-wrap items-center gap-x-6 gap-y-3 text-sm text-zinc-400" style={{ "--d": 5 } as CSSProperties}>
            <span className="inline-flex items-center gap-2"><span aria-hidden className="text-amber-300">★★★★★</span> 5.0 on the App Store</span>
            <span>Dance and cheer</span>
            <span>No card to start</span>
            <span>Your video never leaves your phone</span>
            {!onIphone && <AppStoreBadge variant="white" height={44} from="hero" />}
          </div>
        </motion.div>
      </div>
    </section>
  );
}

function AppleMark() {
  return (
    <svg viewBox="0 0 24 24" className="h-[1.15rem] w-[1.15rem]" fill="currentColor" aria-hidden>
      <path d="M17.05 12.54c-.03-2.72 2.22-4.03 2.32-4.09-1.27-1.85-3.24-2.1-3.94-2.13-1.67-.17-3.27.99-4.12.99-.85 0-2.16-.97-3.55-.94-1.83.03-3.51 1.06-4.45 2.7-1.9 3.29-.49 8.16 1.36 10.83.91 1.31 1.98 2.77 3.39 2.72 1.37-.05 1.88-.88 3.53-.88s2.11.88 3.55.85c1.47-.02 2.4-1.33 3.29-2.65 1.04-1.52 1.47-2.99 1.49-3.07-.03-.01-2.85-1.09-2.87-4.33ZM14.34 4.55c.75-.91 1.26-2.17 1.12-3.43-1.08.04-2.39.72-3.17 1.62-.69.8-1.3 2.09-1.14 3.32 1.21.09 2.44-.61 3.19-1.51Z" />
    </svg>
  );
}
