"use client";

import Image from "next/image";
import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import TrackedClip from "./TrackedClip";
import { haptics } from "@/lib/haptics";

/**
 * What the iPhone app opens on before anyone signs in.
 *
 * It used to open on the marketing homepage: a web page, with a web menu,
 * inside an app. This is one screen: the product measuring a dancer, one
 * line, one button.
 */
export default function AppWelcome() {
  return (
    <div className="app-welcome">
      <TrackedClip eager className="app-welcome-stage" />

      <div className="app-welcome-top">
        <span className="flex items-center gap-2">
          <Image src="/sunset-x.png" alt="" width={28} height={28} priority />
          <span className="font-[family-name:var(--font-display)] text-[1.25rem] font-extrabold tracking-tight">
            Routine<span className="app-x">X</span>
          </span>
        </span>
        <span className="rx-demo-tag">Demo · AI-generated dancer</span>
      </div>

      <div className="app-welcome-copy">
        <h1 className="font-[family-name:var(--font-display)] text-[clamp(2.35rem,11.2vw,3.4rem)] font-semibold leading-[1.02] tracking-[-0.02em]">
          Score a routine.
          <br />
          Fix it fast.
        </h1>
        <p className="mt-3 max-w-[23rem] text-[1.02rem] leading-relaxed text-[#C9C6D2]">
          Pick a dance or cheer video. Get a judge-style score out of 300 and the exact moments to fix, in minutes.
        </p>
        <Link href="/signup" onClick={() => haptics.tap()} className="rx-btn rx-btn-main rx-block mt-6">
          Score your first routine free
        </Link>
        <Link href="/login" onClick={() => haptics.tap()} className="rx-btn rx-btn-quiet rx-block mt-3">
          I have an account
        </Link>
        <div className="app-welcome-foot">
          <span className="flex items-center gap-1.5">
            <ShieldCheck className="h-4 w-4 text-[#FBBF24]" aria-hidden />
            Your video never leaves your phone
          </span>
          <Link href="/sample-analysis" className="-my-2 py-2 font-semibold text-white underline decoration-white/30 underline-offset-4">
            See a sample
          </Link>
        </div>
      </div>
    </div>
  );
}
