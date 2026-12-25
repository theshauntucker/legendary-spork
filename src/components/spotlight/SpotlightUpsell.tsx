"use client";

import Link from "next/link";
import { useOfferPrice } from "@/components/app/OfferPicker";

/**
 * The Spotlight card for signed-in screens (home, report). One clear offer:
 * this is the deep product. The picture is the public sample's own frame, so
 * people see lines drawn on a dancer before they read a word about it.
 */
export default function SpotlightUpsell({ dancerName }: { dancerName?: string | null; compact?: boolean }) {
  const first = dancerName?.split(" ")[0];
  const price = useOfferPrice();
  return (
    <section className="rx-card rx-card-lit" aria-label="RoutineX Spotlight">
      <div className="relative h-52 overflow-hidden sm:h-64">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/app/tracked-dancer.webp" alt="A dancer with leg height and posture measured on the frame" loading="lazy" className="h-full w-full object-cover object-[50%_16%]" />
        <span className="rx-demo-tag absolute left-3 top-3">Demo · AI-generated dancer</span>
        <span className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#131015] via-transparent to-transparent" />
      </div>
      <div className="rx-pad !pt-2">
        <h3 className="rx-h2">{first ? `${first}, frame by frame` : "One dancer, frame by frame"}</h3>
        <p className="rx-sub mt-1.5 !text-[0.95rem]">
          Spotlight tracks 60 to 80 frames of one dancer and draws the corrections on them, with measured angles, drills and a four-week plan. Works on group videos too.
        </p>
        <div className="mt-4 flex flex-wrap gap-2.5">
          <Link href="/spotlight/new" className="rx-btn rx-btn-quiet rx-btn-sm">Get Spotlight, {price("spotlight")}</Link>
          <Link href="/spotlight/sample" className="inline-flex min-h-10 items-center px-2 text-[0.92rem] text-[#C9C6D2] underline decoration-white/25 underline-offset-4">See a full one</Link>
        </div>
      </div>
    </section>
  );
}
