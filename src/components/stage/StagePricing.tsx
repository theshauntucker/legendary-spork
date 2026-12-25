"use client";

import { useState, type CSSProperties } from "react";
import Link from "next/link";
import { startCheckout, type CheckoutType } from "@/lib/checkout";

/**
 * Pricing as a short menu, not a card wall. Free first routine is the
 * headline; the three ways to get full reports read underneath it in one
 * line each, and Spotlight sits beside it as the deeper option.
 */
const LADDER: Array<[string, string, string, CheckoutType]> = [
  ["One full report", "$1.99", "Unlock your sample, or score any routine in full. Credits never expire.", "single"],
  ["Season Member", "$4.99/mo", "Four full reports every month, practice plans and the Season Tracker. Renews monthly until you cancel. Cancel any time from your profile.", "subscription"],
  ["Five full reports", "$9.99", "The Competition Pack. No subscription. Credits never expire.", "pack"],
];

export default function StagePricing({ hasSpotlightSample = false, heading = true }: { hasSpotlightSample?: boolean; /** Off on /pricing, which has its own. */ heading?: boolean }) {
  const [busy, setBusy] = useState<CheckoutType | null>(null);
  const [err, setErr] = useState("");
  const buy = async (type: CheckoutType) => {
    setBusy(type); setErr("");
    const r = await startCheckout(type);
    // No account yet: make one, and come back to this same purchase.
    if (!r.ok && (r.error === "Not authenticated" || /401/.test(r.error))) { window.location.href = `/signup?get=${type}`; return; }
    if (!r.ok) { if (!r.cancelled) setErr(r.error); setBusy(null); return; }
    if (!r.redirected) window.location.href = type === "spotlight" ? "/spotlight/new" : "/dashboard?from=iap";
  };

  return (
    <section id="pricing" className={`relative scroll-mt-24 ${heading ? "py-20 sm:py-28" : "pb-20 pt-12 sm:pb-28"}`}>
      <div className="st-wrap">
        {heading && (
          <>
            <h2 className="st-h2" data-reveal>Free to start. $1.99 for a full report.</h2>
            <p className="st-lede mb-12 mt-5" data-reveal style={{ "--d": 1 } as CSSProperties}>No card to start, no subscription required. Pay only when you want the whole report.</p>
          </>
        )}

        <div className="grid gap-8 lg:grid-cols-2 lg:gap-10">
          <div data-reveal className="relative overflow-hidden rounded-3xl border border-pink-400/25 bg-[linear-gradient(160deg,rgba(147,51,234,0.12),rgba(236,72,153,0.08)_50%,transparent)] p-7 sm:p-9">
            <div className="st-pool -right-10 -top-10 h-56 w-56 bg-[radial-gradient(closest-side,rgba(236,72,153,0.25),transparent)]" />
            <p className="text-sm text-pink-200/90">Routine scoring · start here</p>
            <div className="mt-2 flex items-baseline gap-3">
              <span className="st-display text-6xl">Free</span>
              <span className="text-zinc-300">your first routine</span>
            </div>
            <ul className="mt-6 space-y-2 text-[15.5px] text-zinc-200">
              <li>Score out of 300 with an award level</li>
              <li>All three judges across four categories</li>
              <li>Every timestamp and circled frame, one note in full</li>
              <li>Solos, duos, groups and teams. Dance and cheer.</li>
            </ul>
            <Link href="/signup" className="st-btn st-btn-sunset mt-8">Score my first routine free</Link>
            <p className="mt-6 text-sm text-zinc-500">Full reports — every note, the ranked fixes, a drill for each, the PDF</p>
            <ul className="mt-1 divide-y divide-white/10">
              {LADDER.map(([name, price, body, type]) => (
                <li key={name} className="flex items-start justify-between gap-6 py-4">
                  <div>
                    <p className="font-semibold">{name}</p>
                    <p className="mt-1 text-sm text-zinc-400">{body}</p>
                  </div>
                  <button onClick={() => buy(type)} disabled={busy !== null} className="shrink-0 rounded-full border border-white/15 px-4 py-2 text-sm font-semibold hover:bg-white/5 disabled:opacity-60">{busy === type ? "…" : price}</button>
                </li>
              ))}
            </ul>
            {err && <p role="alert" className="mt-3 text-sm text-pink-300">{err}</p>}
          </div>

          <div data-reveal style={{ "--d": 1.5 } as CSSProperties} className="relative self-start overflow-hidden rounded-3xl border border-amber-300/25 bg-[linear-gradient(160deg,rgba(251,191,36,0.08),rgba(236,72,153,0.06)_50%,transparent)] p-7 sm:p-9">
            <div className="st-pool -right-10 -top-10 h-56 w-56 bg-[radial-gradient(closest-side,rgba(251,191,36,0.25),transparent)]" />
            <p className="text-sm text-amber-200/80">RoutineX Spotlight · go deeper on one dancer</p>
            <div className="mt-2 flex items-baseline gap-3">
              <span className="st-display text-6xl">$14.99</span>
              <span className="text-zinc-400">one dancer, one routine</span>
            </div>
            <ul className="mt-6 space-y-2 text-[15.5px] text-zinc-200">
              <li>12–16 key moments with the correction drawn on the frame</li>
              <li>Seven category scores</li>
              <li>Drills with cues, competition-day cues, a four-week plan</li>
              <li>Web report plus a PDF for the teacher</li>
              <li>Group videos: tap your dancer, everyone else is blurred</li>
            </ul>
            <div className="mt-8 flex flex-wrap items-center gap-4">
              <button onClick={() => buy("spotlight")} disabled={busy !== null} className="st-btn st-btn-ghost disabled:opacity-60">{busy === "spotlight" ? "Opening checkout…" : "Get the Spotlight report"}</button>
              {/* /spotlight/sample only exists once a sample report is published.
                  Until then this link went to a 404 (found Dec 15 2026). */}
              {hasSpotlightSample ? (
                <Link href="/spotlight/sample" className="text-sm text-zinc-300 underline-offset-4 hover:underline">Read the sample first</Link>
              ) : (
                <Link href="/spotlight" className="text-sm text-zinc-300 underline-offset-4 hover:underline">See what&apos;s in it first</Link>
              )}
            </div>
            <p className="mt-4 text-xs text-zinc-500">One-time. Email us what was off and we credit your account.</p>
            <p className="mt-8 border-t border-white/10 pt-5 text-sm text-zinc-400">Studios: <Link href="/studio/signup" className="text-zinc-200 underline-offset-4 hover:underline">RoutineX Studio</Link>, $500/mo. Email <a href="mailto:danceroutinex@gmail.com?subject=RoutineX%20Studio" className="text-zinc-200 underline-offset-4 hover:underline">danceroutinex@gmail.com</a> to set up your studio account.</p>
          </div>
        </div>
      </div>
    </section>
  );
}
