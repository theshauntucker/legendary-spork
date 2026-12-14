"use client";

import React, { useEffect } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import RoutineXLogo from "@/components/RoutineXLogo";
import {
  Sparkles,
  Upload,
  Video,
  BarChart3,
  Clock,
  CheckCircle,
  Loader2,
  AlertCircle,
  ArrowRight,
  LogOut,
  TrendingUp,
  TrendingDown,
  Trophy,
  Star,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { startCheckout, type CheckoutType } from "@/lib/checkout";
import SpotlightUpsell from "@/components/spotlight/SpotlightUpsell";
import { Guarantee } from "@/components/Guarantee";

interface DashProgression {
  isTracked?: boolean;
  totalDelta?: number;
  isPersonalBest?: boolean;
  submissionNumber?: number;
  seasonReport?: { nextFocus?: string; headline?: string } | null;
  carriedPriorities?: string[];
}

interface VideoRecord {
  id: string;
  routine_name: string;
  dancer_name: string | null;
  style: string;
  age_group: string;
  entry_type: string;
  status: string;
  created_at: string;
  thumbnail_path: string | null;
  analyses: Array<{
    id: string;
    total_score: number;
    award_level: string;
    progression?: DashProgression | null;
    created_at?: string;
    is_sample?: boolean | null;
    unlocked_at?: string | null;
  }>;
}

/** A free sample report that has not been unlocked — the one thing to do next. */
function SampleWaitingHero({ video }: { video: VideoRecord }) {
  const a = video.analyses[0];
  const who = video.dancer_name ? `${video.dancer_name}'s` : "Your";
  return (
    <motion.a
      href={`/analysis/${video.id}#unlock`}
      data-rx-stage="sample-waiting"
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5 }}
      className="block mb-8 rounded-3xl p-6 sm:p-8 border-2 border-gold-400/50 bg-gradient-to-br from-primary-600/20 via-accent-500/10 to-gold-500/15 hover:border-gold-400/80 transition-colors group"
    >
      <div className="flex flex-col sm:flex-row sm:items-center gap-6">
        <div className="flex-1">
          <p className="text-xs font-bold uppercase tracking-widest text-gold-400 mb-2">Free sample report</p>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-white">
            {who} score is {a?.total_score}/300. The reasons are one tap away.
          </h2>
          <p className="mt-2 text-surface-200 text-sm sm:text-base">
            &ldquo;{video.routine_name || "Your routine"}&rdquo; — every note, the ranked fixes and a drill for each unlock from $1.99.
          </p>
        </div>
        <div className="w-full sm:w-56 py-4 rounded-2xl font-extrabold text-lg text-center text-white bg-gradient-to-r from-primary-600 via-accent-500 to-gold-500 shadow-lg group-hover:opacity-90 transition-all">
          Unlock the full report →
        </div>
      </div>
    </motion.a>
  );
}

const statusConfig: Record<
  string,
  { label: string; color: string; icon: React.ElementType }
> = {
  uploaded: {
    label: "Uploaded",
    color: "text-blue-400 bg-blue-400/10",
    icon: Clock,
  },
  processing: {
    label: "Processing",
    color: "text-yellow-400 bg-yellow-400/10",
    icon: Loader2,
  },
  ready: {
    label: "Ready",
    color: "text-green-400 bg-green-400/10",
    icon: CheckCircle,
  },
  analyzed: {
    label: "Analyzed",
    color: "text-primary-400 bg-primary-400/10",
    icon: BarChart3,
  },
  error: {
    label: "Error",
    color: "text-red-400 bg-red-400/10",
    icon: AlertCircle,
  },
};

// Big hero-style card for one-time purchases — variant: "gold" | "purple"
function HeroPurchaseCard({
  variant, badge, title, price, subPrice, tagline, features, buttonText, type
}: {
  variant: "gold" | "purple";
  badge: string; title: string; price: string; subPrice: string; tagline: string;
  features: string[]; buttonText: string; type: string;
}) {
  const [loading, setLoading] = React.useState(false);

  const handlePurchase = async () => {
    setLoading(true);
    const result = await startCheckout(type as CheckoutType);
    if (!result.ok) {
      if (!result.cancelled) alert(result.error || "Something went wrong. Please try again.");
      setLoading(false);
      return;
    }
    if (!result.redirected) window.location.href = "/dashboard?from=iap";
  };

  const isGold = variant === "gold";

  return (
    <div
      className={`relative rounded-3xl overflow-hidden flex flex-col ${isGold ? "border-2 border-yellow-500/50" : "border-2 border-violet-500/50"}`}
      style={{ boxShadow: isGold ? "0 0 30px rgba(234,179,8,0.2), 0 0 60px rgba(234,179,8,0.1)" : "0 0 30px rgba(139,92,246,0.2), 0 0 60px rgba(139,92,246,0.1)" }}
    >
      <div className="absolute inset-0 bg-gradient-to-br from-surface-900/95 via-surface-900/80 to-surface-800/90" />

      {/* Badge stripe */}
      <div className="absolute top-0 left-0 right-0 flex justify-center">
        {isGold
          ? <div className="bg-gradient-to-r from-yellow-500 to-amber-400 text-white text-xs font-extrabold uppercase tracking-widest px-6 py-1 rounded-b-xl">{badge}</div>
          : <div className="bg-gradient-to-r from-violet-600 to-purple-500 text-white text-xs font-extrabold uppercase tracking-widest px-6 py-1 rounded-b-xl">{badge}</div>
        }
      </div>

      <div className="relative px-6 pt-10 pb-6 flex flex-col flex-1">
        <h3 className="text-xl sm:text-2xl font-extrabold text-white mb-1">{title}</h3>
        <div className="flex items-baseline gap-2 mb-1">
          <span className="text-4xl sm:text-5xl font-black text-white">{price}</span>
        </div>
        {isGold
          ? <p className="text-sm font-semibold mb-3 text-yellow-300">{subPrice}</p>
          : <p className="text-sm font-semibold mb-3 text-violet-300">{subPrice}</p>
        }
        <ul className="space-y-2 mb-4 flex-1">
          {features.map(f => (
            <li key={f} className="flex items-center gap-2 text-sm text-surface-200">
              {isGold
                ? <span className="text-yellow-400 font-bold">✓</span>
                : <span className="text-violet-400 font-bold">✓</span>
              }
              {f}
            </li>
          ))}
        </ul>
        <p className="text-xs text-surface-200/60 italic mb-4">{tagline}</p>
        {isGold
          ? <button onClick={handlePurchase} disabled={loading} className="w-full py-3.5 rounded-2xl font-extrabold text-base text-white bg-gradient-to-r from-yellow-500 to-amber-400 hover:opacity-90 transition-all shadow-lg disabled:opacity-50">{loading ? "Loading..." : buttonText}</button>
          : <button onClick={handlePurchase} disabled={loading} className="w-full py-3.5 rounded-2xl font-extrabold text-base text-white bg-gradient-to-r from-violet-600 to-purple-500 hover:opacity-90 transition-all shadow-lg disabled:opacity-50">{loading ? "Loading..." : buttonText}</button>
        }
      </div>
    </div>
  );
}

// Small card (used in out-of-credits 3-col grid only)
function PurchaseCard({
  badge, badgeColor, title, price, description, features, buttonText, buttonStyle, type
}: {
  badge: string; badgeColor: string; title: string; price: string;
  description: string; features: string[]; buttonText: string;
  buttonStyle: string; type: string;
}) {
  const [loading, setLoading] = React.useState(false);

  const handlePurchase = async () => {
    setLoading(true);
    const result = await startCheckout(type as CheckoutType);
    if (!result.ok) {
      if (!result.cancelled) alert(result.error || "Something went wrong. Please try again.");
      setLoading(false);
      return;
    }
    if (!result.redirected) window.location.href = "/dashboard?from=iap";
  };

  return (
    <div className="glass rounded-2xl p-6 border border-white/10 flex flex-col">
      <span className={`inline-block text-xs font-bold px-3 py-1 rounded-full mb-3 w-fit ${badgeColor}`}>{badge}</span>
      <h3 className="text-xl font-bold text-white mb-1">{title}</h3>
      <p className="text-3xl font-extrabold text-white mb-1">{price}</p>
      <p className="text-sm text-surface-200 mb-4">{description}</p>
      <ul className="space-y-2 mb-6 flex-1">
        {features.map(f => (
          <li key={f} className="flex items-center gap-2 text-sm text-surface-200">
            <span className="text-primary-400">✓</span> {f}
          </li>
        ))}
      </ul>
      <button
        onClick={handlePurchase}
        disabled={loading}
        className={`w-full py-3 rounded-full font-bold text-white transition-all ${buttonStyle} disabled:opacity-50`}
      >
        {loading ? "Loading..." : buttonText}
      </button>
    </div>
  );
}

// Big hero card for Season Member — shown to brand-new signups
function SubscriptionHeroCard() {
  const [loading, setLoading] = React.useState(false);

  const handleSubscribe = async () => {
    setLoading(true);
    const result = await startCheckout("subscription");
    if (!result.ok) {
      if (!result.cancelled) alert(result.error || "Something went wrong. Please try again.");
      setLoading(false);
      return;
    }
    if (!result.redirected) window.location.href = "/dashboard?from=iap";
  };

  return (
    <div className="relative rounded-3xl overflow-hidden border-2 border-primary-500/60 mb-4"
      style={{ boxShadow: "0 0 40px rgba(139,92,246,0.25), 0 0 80px rgba(139,92,246,0.1)" }}>
      {/* Background gradient */}
      <div className="absolute inset-0 bg-gradient-to-br from-primary-900/80 via-accent-900/60 to-surface-900/90" />
      <div className="absolute inset-0 bg-gradient-to-r from-primary-600/10 via-transparent to-gold-500/10" />

      {/* Badge */}
      <div className="absolute top-0 left-0 right-0 flex justify-center">
        <div className="bg-gradient-to-r from-primary-500 via-accent-500 to-gold-500 text-white text-xs font-extrabold uppercase tracking-widest px-8 py-1.5 rounded-b-xl">
          👑 Most Popular — Introductory Rate
        </div>
      </div>

      <div className="relative px-6 pt-10 pb-6 sm:px-10 sm:pt-12 sm:pb-8">
        <div className="flex flex-col sm:flex-row items-center gap-6">
          {/* Left: price + details */}
          <div className="flex-1 text-center sm:text-left">
            <h3 className="text-2xl sm:text-3xl font-extrabold text-white mb-1">Season Member</h3>
            <div className="flex items-baseline gap-2 justify-center sm:justify-start mb-3">
              <span className="text-5xl sm:text-6xl font-black text-white">$4.99</span>
              <span className="text-surface-200 text-lg">/month</span>
            </div>
            <p className="text-primary-300 text-sm font-semibold mb-4">
              🔒 Rate locked while you stay subscribed
            </p>
            <ul className="space-y-2 text-sm text-surface-200 text-left inline-block">
              {[
                "4 AI-powered analyses every month",
                "Full season progress tracking",
                "All styles: dance, cheer, duo, group",
                "Cancel anytime — no contracts",
              ].map(f => (
                <li key={f} className="flex items-center gap-2">
                  <span className="text-primary-400 font-bold">✓</span> {f}
                </li>
              ))}
            </ul>
            <p className="mt-4 text-sm text-surface-200/70 italic max-w-sm">
              "Upload after every rehearsal. Watch your scores climb. Walk into competition already knowing what the judges will say."
            </p>
          </div>

          {/* Right: CTA */}
          <div className="w-full sm:w-64 flex flex-col items-center gap-3">
            <button
              onClick={handleSubscribe}
              disabled={loading}
              className="w-full py-4 rounded-2xl font-extrabold text-lg text-white bg-gradient-to-r from-primary-600 via-accent-500 to-gold-500 hover:opacity-90 transition-all shadow-lg disabled:opacity-50"
            >
              {loading ? "Loading..." : "Start Membership →"}
            </button>
            <p className="text-xs text-surface-200/60 text-center">
              $4.99 a month. Renews automatically until you cancel. Cancel any time from Manage subscription on this page.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

/** 99¢ intro card — "free first, 99¢ second, then regular pricing". Only rendered
 *  for accounts that have never completed a purchase (server-checked). */
function IntroOfferCard() {
  const [loading, setLoading] = React.useState(false);
  const handlePurchase = async () => {
    setLoading(true);
    const result = await startCheckout("intro");
    if (!result.ok) {
      if (!result.cancelled) alert(result.error || "Something went wrong. Please try again.");
      setLoading(false);
      return;
    }
    if (!result.redirected) window.location.href = "/dashboard?from=iap";
  };
  return (
    <div
      className="relative rounded-3xl overflow-hidden border-2 border-emerald-400/50 mb-5"
      style={{ boxShadow: "0 0 30px rgba(52,211,153,0.18), 0 0 60px rgba(52,211,153,0.08)" }}
    >
      <div className="absolute inset-0 bg-gradient-to-br from-surface-900/95 via-surface-900/85 to-emerald-950/60" />
      <div className="absolute top-0 left-0 right-0 flex justify-center">
        <div className="bg-gradient-to-r from-emerald-500 to-teal-400 text-white text-xs font-extrabold uppercase tracking-widest px-6 py-1 rounded-b-xl">
          ✨ Welcome offer — one time only
        </div>
      </div>
      <div className="relative px-6 pt-10 pb-6 flex flex-col sm:flex-row sm:items-center gap-6">
        <div className="flex-1">
          <h3 className="text-xl sm:text-2xl font-extrabold text-white mb-1">Your first analysis for 99¢</h3>
          <p className="text-sm text-emerald-200/90 font-semibold mb-3">Half the regular price. Just once, just for you.</p>
          <ul className="space-y-1.5 text-sm text-surface-200">
            {["1 full AI analysis — all three judges, out of 300", "Timestamped notes + Coach's Playbook", "Never expires", "Email us what was off and we credit your account."].map((f) => (
              <li key={f} className="flex items-center gap-2"><span className="text-emerald-400 font-bold">✓</span>{f}</li>
            ))}
          </ul>
        </div>
        <div className="w-full sm:w-60 flex flex-col items-center gap-2">
          <div className="flex items-baseline gap-2">
            <span className="text-5xl font-black text-white">99¢</span>
            <span className="text-sm text-surface-200/60 line-through">$1.99</span>
          </div>
          <button
            onClick={handlePurchase}
            disabled={loading}
            className="w-full py-3.5 rounded-2xl font-extrabold text-white bg-gradient-to-r from-emerald-500 to-teal-400 hover:opacity-90 transition-all shadow-lg disabled:opacity-50"
          >
            {loading ? "Loading..." : "Get it for 99¢ →"}
          </button>
          <p className="text-[11px] text-surface-200/50 text-center">Then $1.99 each, or $4.99/mo for 4.</p>
        </div>
      </div>
    </div>
  );
}

/** Fresh account with a free credit and no report yet — send them to upload,
 *  not to a wall of prices. */
function FreeAnalysisHero({ remaining }: { remaining: number }) {
  return (
    <motion.a
      href="/upload"
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5 }}
      className="block mb-10 rounded-3xl p-6 sm:p-8 border-2 border-emerald-400/50 bg-gradient-to-br from-emerald-500/15 via-surface-900/80 to-surface-900 hover:border-emerald-300/70 transition-colors group"
      style={{ boxShadow: "0 0 30px rgba(52,211,153,0.18)" }}
    >
      <div className="flex flex-col sm:flex-row sm:items-center gap-6">
        <div className="flex-1">
          <p className="text-xs font-bold uppercase tracking-widest text-emerald-300 mb-2">✨ Ready when you are</p>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-white">
            {remaining === 1 ? "1 analysis" : `${remaining} analyses`} waiting on your account.
          </h2>
          <p className="mt-2 text-surface-200 text-sm sm:text-base">
            Upload any routine — practice run, last comp, phone video. Three judges, a 300-point scorecard, and timestamped notes in a few minutes.
          </p>
        </div>
        <div className="w-full sm:w-56 py-4 rounded-2xl font-extrabold text-lg text-center text-white bg-gradient-to-r from-emerald-500 to-teal-400 shadow-lg group-hover:opacity-90 transition-all">
          Upload a routine →
        </div>
      </div>
    </motion.a>
  );
}

/** The full purchase stack — subscription hero + one-time cards. */
function PurchaseBlock({ introEligible }: { introEligible: boolean }) {
  return (
    <div className="mb-10">
      {/* 99¢ intro — first purchase only */}
      {introEligible && <IntroOfferCard />}

      {/* Season Member — HERO CARD */}
      <SubscriptionHeroCard />

      {/* Divider */}
      <div className="flex items-center gap-3 my-5">
        <div className="flex-1 border-t border-white/10" />
        <span className="text-xs text-surface-200/50 uppercase tracking-widest">or pay per routine</span>
        <div className="flex-1 border-t border-white/10" />
      </div>

      {/* Single + BOGO + Pack — big hero cards */}
      <div className="grid sm:grid-cols-3 gap-4">
        <HeroPurchaseCard
          variant="purple"
          badge="✨ Pay Per Routine"
          title="Single Analysis"
          price="$1.99"
          subPrice="One full analysis — no commitment"
          tagline="Just need one score before the next comp? This is it."
          features={[
            "1 full AI analysis",
            "Competition-standard scoring (out of 300)",
            "Timestamped judge feedback",
            "Never expires",
          ]}
          buttonText="Get 1 Analysis — $1.99"
          type="single"
        />
        <HeroPurchaseCard
          variant="gold"
          badge="⚡ Buy One Get One Free"
          title="BOGO — 2 Analyses"
          price="$2.99"
          subPrice="Just $1.50 each — buy one, get one free"
          tagline="Perfect for a single competition day or trying us out."
          features={[
            "2 full AI analyses",
            "Competition-standard scoring (out of 300)",
            "Timestamped judge feedback",
            "Never expire",
          ]}
          buttonText="Get 2 Analyses — $2.99"
          type="bogo"
        />
        <HeroPurchaseCard
          variant="purple"
          badge="🏆 Stock Up for the Season"
          title="Competition Pack"
          price="$9.99"
          subPrice="5 analyses in one checkout — never expire"
          tagline="Stock up for the whole season. Use them whenever you need."
          features={[
            "5 full AI analyses",
            "One checkout for the whole comp stretch",
            "All styles: dance, cheer, duo, group",
            "Never expire — use all season",
          ]}
          buttonText="Get 5 Analyses — $9.99"
          type="pack"
        />
      </div>

      <Guarantee variant="compact" className="mt-5" />
    </div>
  );
}

/**
 * My Season — the report hub a returning parent actually comes back for.
 * Latest report front and center with its honest delta, then every dancer's
 * season at a glance. Purchases live BELOW the story for returning users.
 */
function SeasonHub({ videos }: { videos: VideoRecord[] }) {
  const analyzed = videos.filter((v) => v.status === "analyzed" && v.analyses?.length > 0);
  if (analyzed.length === 0) return null;

  // videos arrive newest-first from the server
  const latest = analyzed[0];
  const latestA = latest.analyses[0];
  const prog = latestA.progression;
  const delta = prog?.isTracked ? (prog.totalDelta ?? null) : null;
  const nextFocus = prog?.seasonReport?.nextFocus ?? null;

  // Group by dancer for the season strip
  const byDancer = new Map<
    string,
    { name: string; scores: number[]; best: number; latest: number; latestAward: string; count: number }
  >();
  for (const v of analyzed) {
    const name = (v.dancer_name || "Unnamed Dancer").trim();
    const score = v.analyses[0]?.total_score ?? 0;
    const award = v.analyses[0]?.award_level ?? "—";
    const d = byDancer.get(name);
    if (d) {
      d.scores.unshift(score); // videos are newest-first; unshift → oldest-first
      d.best = Math.max(d.best, score);
      d.count += 1;
    } else {
      byDancer.set(name, { name, scores: [score], best: score, latest: score, latestAward: award, count: 1 });
    }
  }
  const dancers = [...byDancer.values()].sort((a, b) => b.count - a.count).slice(0, 4);

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay: 0.05 }}
      className="mb-10"
    >
      {/* Latest report */}
      <a
        href={`/analysis/${latest.id}`}
        className="block rounded-2xl border border-primary-500/25 bg-gradient-to-br from-primary-500/10 via-transparent to-gold-500/10 p-6 hover:border-primary-400/40 transition-colors group"
      >
        <div className="flex flex-wrap items-center gap-x-6 gap-y-4">
          <div className="flex-1 min-w-[200px]">
            <div className="text-[11px] uppercase tracking-wider text-primary-300 font-bold mb-1.5">
              Latest Report{latest.dancer_name ? ` · ${latest.dancer_name}` : ""}
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-white leading-tight mb-1">
              {latest.routine_name || "Untitled"}
            </h2>
            <p className="text-sm text-surface-200">
              {latest.style || "—"}{latest.entry_type ? ` · ${latest.entry_type}` : ""}
            </p>
            {nextFocus && (
              <p className="mt-3 text-sm text-zinc-300 leading-relaxed">
                <span className="text-primary-300 font-semibold">Next focus:</span> {nextFocus}
              </p>
            )}
          </div>
          <div className="text-right">
            <div className="text-4xl font-extrabold text-white leading-none">
              {latestA.total_score}
              <span className="text-lg text-surface-200 font-semibold">/300</span>
            </div>
            <div className="text-sm font-bold text-gold-400 mt-1">{latestA.award_level}</div>
            {delta !== null && (
              <div
                className={`mt-2 inline-block text-xs font-bold px-2.5 py-1 rounded-full ${
                  delta > 0
                    ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30"
                    : delta === 0
                      ? "bg-white/5 text-surface-200 border border-white/10"
                      : "bg-amber-500/15 text-amber-400 border border-amber-500/30"
                }`}
              >
                {delta > 0 ? `▲ +${delta} vs last time` : delta === 0 ? "± 0 vs last time" : `${delta} vs last time`}
              </div>
            )}
            {prog?.isPersonalBest && (
              <div className="mt-1.5 text-[11px] font-bold text-gold-400">★ Personal Best</div>
            )}
          </div>
          <ArrowRight className="h-5 w-5 text-surface-200 group-hover:text-white group-hover:translate-x-1 transition-all hidden sm:block" />
        </div>
      </a>

      {/* Dancer season strip */}
      {dancers.length > 0 && (
        <div className="grid gap-3 sm:grid-cols-2 mt-4">
          {dancers.map((d) => {
            const lo = Math.min(...d.scores);
            const hi = Math.max(...d.scores);
            const span = Math.max(1, hi - lo);
            const trendDelta =
              d.scores.length > 1 ? d.scores[d.scores.length - 1] - d.scores[d.scores.length - 2] : null;
            return (
              <a
                key={d.name}
                href={`/dancers/${encodeURIComponent(d.name)}`}
                className="rounded-xl border border-white/10 bg-white/[0.03] p-4 hover:border-primary-500/30 transition-colors group"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="font-bold text-white truncate">{d.name}</div>
                    <div className="text-xs text-surface-200 mt-0.5">
                      {d.count} {d.count === 1 ? "routine" : "routines"} · best {d.best}
                      {trendDelta !== null && (
                        <span
                          className={
                            trendDelta > 0
                              ? "text-emerald-400 font-semibold"
                              : trendDelta < 0
                                ? "text-amber-400 font-semibold"
                                : "text-surface-200"
                          }
                        >
                          {" "}· {trendDelta > 0 ? `+${trendDelta}` : trendDelta} last time
                        </span>
                      )}
                    </div>
                  </div>
                  {d.scores.length > 1 && (
                    <div className="flex items-end gap-[3px] h-8 shrink-0">
                      {d.scores.slice(-8).map((s, i, arr) => (
                        <div
                          key={i}
                          className={`w-1.5 rounded-t ${
                            i === arr.length - 1
                              ? "bg-gradient-to-t from-primary-500 to-gold-400"
                              : "bg-white/20"
                          }`}
                          style={{ height: `${25 + ((s - lo) / span) * 75}%` }}
                        />
                      ))}
                    </div>
                  )}
                  <ArrowRight className="h-4 w-4 text-surface-200 group-hover:text-white transition-colors shrink-0" />
                </div>
              </a>
            );
          })}
        </div>
      )}
    </motion.div>
  );
}

export default function DashboardClient({
  user,
  videos,
  credits,
  introEligible = false,
}: {
  user: { email: string; name: string };
  videos: VideoRecord[];
  credits: { remaining: number; total: number; used: number };
  /** True when the account has never completed a purchase → show the 99¢ intro card. */
  introEligible?: boolean;
}) {
  const router = useRouter();

  // Client-side credit verification fallback:
  // If user just paid but credits are still 0, call verify-payment API
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const sessionId = params.get("session_id");
    if (sessionId && credits.remaining === 0) {
      fetch("/api/verify-payment", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ session_id: sessionId }),
      })
        .then((r) => r.json())
        .then((data) => {
          if (data.verified) {
            router.refresh();
          }
        })
        .catch(() => {});
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const [billingMsg, setBillingMsg] = React.useState<string | null>(null);
  const [billingLoading, setBillingLoading] = React.useState(false);

  const handleManageSubscription = async () => {
    setBillingLoading(true);
    setBillingMsg(null);
    try {
      const res = await fetch("/api/billing-portal", { method: "POST" });
      if (res.ok) {
        const data = await res.json();
        if (data.url) {
          window.location.href = data.url;
          return;
        }
      }
      if (res.status === 404) {
        setBillingMsg(
          "No active web subscription — iOS subscriptions are managed in your Apple ID settings."
        );
      } else {
        setBillingMsg("Something went wrong. Please try again.");
      }
    } catch {
      setBillingMsg("Something went wrong. Please try again.");
    } finally {
      setBillingLoading(false);
    }
  };

  const handleLogout = async () => {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/");
    router.refresh();
  };

  const hasAnalyzedReports = videos.some(
    (v) => v.status === "analyzed" && v.analyses?.length > 0
  );

  return (
    <div className="min-h-screen py-12 px-4">
      <div className="fixed inset-0 -z-10">
        <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-primary-600/10 rounded-full blur-3xl" />
        <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-accent-500/10 rounded-full blur-3xl" />
      </div>

      <div className="mx-auto max-w-5xl">
        {/* Header */}
        <div className="flex items-center justify-between mb-10">
          <div className="flex items-center gap-3">
            <a href="/" className="inline-flex">
              <RoutineXLogo size="md" />
            </a>
          </div>
          <div className="flex items-center gap-4">
            <span className="text-sm text-surface-200 hidden sm:block">
              {user.email}
            </span>
            <button
              onClick={handleLogout}
              className="inline-flex items-center gap-2 text-sm text-surface-200 hover:text-white transition-colors"
            >
              <LogOut className="h-4 w-4" />
              Log Out
            </button>
          </div>
        </div>

        {/* Welcome */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="mb-8"
        >
          <h1 className="text-3xl sm:text-4xl font-bold font-[family-name:var(--font-display)]">
            {user.name ? `Hey, ${user.name.split(" ")[0]}!` : "Your Dashboard"}
          </h1>
          <p className="mt-2 text-surface-200">
            {videos.length > 0
              ? `You have ${videos.length} routine${videos.length !== 1 ? "s" : ""} uploaded.`
              : "Upload your first routine to get started."}
          </p>
        </motion.div>

        {/* ── Report-first for returning users, purchase-first for new ones.
             A parent with reports comes back for the STORY — the latest score,
             the delta, each dancer's season. The buy cards still exist, but
             below the work, not in front of it. ── */}
        {(() => {
          const waiting = videos.find((v) => v.analyses?.[0]?.is_sample && !v.analyses[0].unlocked_at);
          return waiting ? <SampleWaitingHero video={waiting} /> : null;
        })()}
        {hasAnalyzedReports ? (
          <SeasonHub videos={videos} />
        ) : credits.remaining > 0 ? (
          <FreeAnalysisHero remaining={credits.remaining} />
        ) : (
          <PurchaseBlock introEligible={introEligible} />
        )}

        {/* Spotlight — the premium one-dancer breakdown. Shown to everyone;
            analysis credits don't cover it, so it's always a live offer. */}
        <SpotlightUpsell dancerName={videos.find((v) => v.dancer_name)?.dancer_name ?? null} />

        {/* Stats */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-10">
          {(() => {
            const analyzedCount = videos.filter((v) => v.status === "analyzed").length;
            const analyzedVideos = videos.filter((v) => v.analyses?.length > 0);
            const avgScore = analyzedVideos.length > 0
              ? Math.round(
                  analyzedVideos.reduce(
                    (sum, v) => sum + (v.analyses[0]?.total_score ?? 0),
                    0
                  ) / analyzedVideos.length
                )
              : "—";

            return [
              { label: "Credits Left", value: credits.remaining, icon: CheckCircle },
              { label: "Videos Uploaded", value: videos.length, icon: Video },
              { label: "Analyses Complete", value: analyzedCount, icon: BarChart3 },
              { label: "Avg. Score", value: avgScore, icon: CheckCircle },
            ];
          })().map((stat) => (
            <div key={stat.label} className="glass rounded-2xl p-4 text-center">
              <stat.icon className="mx-auto h-5 w-5 text-primary-400 mb-2" />
              <p className="text-2xl font-bold">{stat.value}</p>
              <p className="text-xs text-surface-200 mt-1">{stat.label}</p>
            </div>
          ))}
        </div>

        {/* ── Out-of-credits section (existing subscribers/purchasers who ran out) ── */}
        {credits.remaining === 0 && credits.total > 1 && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.05 }}
            className="mb-8"
          >
            <div className="bg-gradient-to-r from-primary-700/60 via-accent-600/40 to-primary-700/60 border border-primary-500/30 rounded-2xl p-6 mb-4 text-center">
              <h2 className="text-2xl font-bold text-white mb-2">Ready for Your Next Routine?</h2>
              <p className="text-surface-200 text-sm max-w-lg mx-auto">
                {credits.used > 0
                  ? "Pick up more credits to keep improving your routines all season long."
                  : "Grab more credits below — a single analysis is $1.99, or get 2 for $2.99 (buy one, get one)."}
              </p>
            </div>
            <div className="grid sm:grid-cols-3 gap-4">
              <PurchaseCard
                badge="👑 Most Popular"
                badgeColor="text-primary-300 bg-primary-500/20"
                title="Season Member"
                price="$4.99/mo"
                description="4 analyses/month. Rate locked while you stay subscribed."
                features={["4 analyses per month", "Full season tracking", "Cancel anytime", "🔒 Rate locked at intro price"]}
                buttonText="Subscribe — $4.99/mo"
                buttonStyle="bg-gradient-to-r from-primary-600 via-accent-500 to-gold-500 hover:opacity-90"
                type="subscription"
              />
              <PurchaseCard
                badge="⚡ Buy One Get One"
                badgeColor="text-gold-300 bg-gold-500/20"
                title="BOGO — 2 Analyses"
                price="$2.99"
                description="Buy one analysis, get one free."
                features={["2 full AI analyses", "Competition-standard scoring", "Timestamped judge notes"]}
                buttonText="Get 2 Analyses — $2.99"
                buttonStyle="border border-gold-500/60 hover:bg-gold-500/10"
                type="bogo"
              />
              <PurchaseCard
                badge="🏆 Stock Up"
                badgeColor="text-gold-300 bg-gold-500/20"
                title="Competition Pack"
                price="$9.99"
                description="5 analyses in one checkout — never expire."
                features={["5 full AI analyses", "$1.99 each — 5 analyses", "Never expire"]}
                buttonText="Get 5 Analyses — $9.99"
                buttonStyle="border border-primary-500/60 hover:bg-primary-500/10"
                type="pack"
              />
            </div>
          </motion.div>
        )}

        {/* Upload CTA */}
        <motion.a
          href="/upload"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.1 }}
          className="mb-10 flex items-center justify-between glass rounded-2xl p-6 hover:border-primary-500/30 transition-colors cursor-pointer group"
        >
          <div className="flex items-center gap-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-primary-500 to-accent-500">
              <Upload className="h-6 w-6 text-white" />
            </div>
            <div>
              <p className="font-bold">Upload a New Routine</p>
              <p className="text-sm text-surface-200">
                Get AI-powered competition-style scoring in about two minutes
              </p>
            </div>
          </div>
          <ArrowRight className="h-5 w-5 text-surface-200 group-hover:text-white group-hover:translate-x-1 transition-all" />
        </motion.a>

        {/* Purchases for returning users — after the story, before the archive */}
        {hasAnalyzedReports && <PurchaseBlock introEligible={introEligible} />}

        {/* Season Tracker CTA */}
        <motion.a
          href="/dancers"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.15 }}
          className="mb-10 flex items-center justify-between rounded-2xl p-6 hover:border-gold-500/40 transition-all cursor-pointer group border border-gold-500/20 bg-gradient-to-r from-gold-500/8 via-accent-500/5 to-primary-600/8"
        >
          <div className="flex items-center gap-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-gold-500/30 to-accent-500/30">
              <Trophy className="h-6 w-6 text-gold-400" />
            </div>
            <div>
              <p className="font-bold flex items-center gap-2">
                Season Tracker
                <span className="text-[10px] font-semibold uppercase tracking-wider bg-gold-500/20 text-gold-300 px-2 py-0.5 rounded-full">New</span>
              </p>
              <p className="text-sm text-surface-200">
                Every score, every award, every competition — all in one place 🏆
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {videos.filter(v => v.analyses?.length > 0 && v.dancer_name).length > 0 && (
              <span className="hidden sm:flex items-center gap-1 text-xs text-gold-300 font-medium">
                <Star className="h-3 w-3" />
                {new Set(videos.filter(v => v.analyses?.length > 0 && v.dancer_name).map(v => v.dancer_name)).size} dancer{new Set(videos.filter(v => v.analyses?.length > 0 && v.dancer_name).map(v => v.dancer_name)).size !== 1 ? "s" : ""} tracked
              </span>
            )}
            <ArrowRight className="h-5 w-5 text-gold-400 group-hover:text-gold-300 group-hover:translate-x-1 transition-all" />
          </div>
        </motion.a>

        {/* Your Routines — Grouped by routine_name */}
        {videos.length > 0 ? (
          <div>
            <h2 className="text-lg font-bold mb-4">Your Routines</h2>
            {(() => {
              // Group by routine_name
              const groups: Record<string, VideoRecord[]> = {};
              for (const v of videos) {
                if (!groups[v.routine_name]) groups[v.routine_name] = [];
                groups[v.routine_name].push(v);
              }
              // Sort each group oldest→newest
              for (const key of Object.keys(groups)) {
                groups[key].sort(
                  (a, b) =>
                    new Date(a.created_at).getTime() -
                    new Date(b.created_at).getTime()
                );
              }
              // Sort groups by most-recent submission
              const sortedNames = Object.keys(groups).sort((a, b) => {
                const latestA =
                  groups[a][groups[a].length - 1].created_at;
                const latestB =
                  groups[b][groups[b].length - 1].created_at;
                return (
                  new Date(latestB).getTime() - new Date(latestA).getTime()
                );
              });

              const analyzedGroups = sortedNames.filter((name) =>
                groups[name].some(
                  (v) => v.status === "analyzed" && v.analyses?.length > 0
                )
              );
              const pendingGroups = sortedNames.filter(
                (name) =>
                  !groups[name].some(
                    (v) => v.status === "analyzed" && v.analyses?.length > 0
                  )
              );

              const awardColors: Record<string, string> = {
                Gold: "text-yellow-400 bg-yellow-400/10 border-yellow-400/30",
                "High Gold":
                  "text-amber-400 bg-amber-400/10 border-amber-400/30",
                Platinum: "text-cyan-400 bg-cyan-400/10 border-cyan-400/30",
                Diamond:
                  "text-violet-400 bg-violet-400/10 border-violet-400/30",
              };

              return (
                <>
                  {/* Analyzed routines — progress cards */}
                  {analyzedGroups.length > 0 && (
                    <div className="space-y-4 mb-6">
                      {analyzedGroups.map((name, i) => {
                        const group = groups[name];
                        const analyzed = group.filter(
                          (v) =>
                            v.status === "analyzed" && v.analyses?.length > 0
                        );
                        const latest = analyzed[analyzed.length - 1];
                        const first = analyzed[0];
                        const latestScore =
                          latest.analyses[0]?.total_score ?? 0;
                        const firstScore =
                          first.analyses[0]?.total_score ?? 0;
                        const delta = latestScore - firstScore;
                        const awardLevel =
                          latest.analyses[0]?.award_level ?? "";
                        const awardStyle =
                          awardColors[awardLevel] ||
                          "text-primary-400 bg-primary-400/10 border-primary-400/30";

                        return (
                          <motion.a
                            key={name}
                            href={`/routines/${latest.id}`}
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ duration: 0.3, delay: i * 0.05 }}
                            className="flex flex-col sm:flex-row sm:items-center gap-4 glass rounded-2xl p-5 hover:border-primary-500/30 transition-all group cursor-pointer"
                          >
                            {/* Left: info */}
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2 flex-wrap mb-1">
                                {awardLevel && (
                                  <span
                                    className={`text-xs font-bold px-2.5 py-0.5 rounded-full border ${awardStyle}`}
                                  >
                                    🏆 {awardLevel}
                                  </span>
                                )}
                                <span className="text-xs text-surface-200">
                                  {analyzed.length} submission
                                  {analyzed.length !== 1 ? "s" : ""}
                                </span>
                              </div>
                              <p className="font-bold text-white text-lg leading-tight truncate">
                                {name}
                              </p>
                              <p className="text-xs text-surface-200 mt-0.5">
                                {latest.style} {latest.entry_type} &bull;{" "}
                                {latest.age_group}
                              </p>
                            </div>

                            {/* Center: score + delta */}
                            <div className="flex items-center gap-6 sm:gap-8">
                              <div className="text-center">
                                <p className="text-2xl font-extrabold gradient-text">
                                  {latestScore}
                                </p>
                                <p className="text-[10px] text-surface-200">
                                  / 300 latest
                                </p>
                              </div>
                              {analyzed.length > 1 && (
                                <div
                                  className={`flex items-center gap-1 text-sm font-semibold ${
                                    delta >= 0
                                      ? "text-green-400"
                                      : "text-red-400"
                                  }`}
                                >
                                  {delta >= 0 ? (
                                    <TrendingUp className="h-4 w-4" />
                                  ) : (
                                    <TrendingDown className="h-4 w-4" />
                                  )}
                                  {delta >= 0 ? "+" : ""}
                                  {delta} pts
                                </div>
                              )}
                            </div>

                            {/* Right: CTA */}
                            <div className="flex items-center gap-2 text-sm text-primary-400 font-semibold group-hover:text-primary-300 transition-colors shrink-0">
                              View Progress
                              <ArrowRight className="h-4 w-4 group-hover:translate-x-1 transition-transform" />
                            </div>
                          </motion.a>
                        );
                      })}
                    </div>
                  )}

                  {/* Pending / processing routines */}
                  {pendingGroups.length > 0 && (
                    <div>
                      {analyzedGroups.length > 0 && (
                        <h3 className="text-sm font-semibold text-surface-200 mb-3 mt-6">
                          In Progress
                        </h3>
                      )}
                      <div className="space-y-3">
                        {pendingGroups.map((name, i) => {
                          const group = groups[name];
                          const latest = group[group.length - 1];
                          const status =
                            statusConfig[latest.status] ||
                            statusConfig.uploaded;
                          const StatusIcon = status.icon;

                          return (
                            <motion.a
                              key={name}
                              href={
                                latest.status === "processing"
                                  ? `/processing/${latest.id}`
                                  : "#"
                              }
                              initial={{ opacity: 0, y: 20 }}
                              animate={{ opacity: 1, y: 0 }}
                              transition={{
                                duration: 0.3,
                                delay:
                                  (analyzedGroups.length + i) * 0.05,
                              }}
                              className="flex items-center gap-4 glass rounded-2xl p-4 hover:border-primary-500/20 transition-colors"
                            >
                              <div className="shrink-0 w-12 h-12 rounded-xl bg-white/5 flex items-center justify-center">
                                <Video className="h-5 w-5 text-surface-200" />
                              </div>
                              <div className="flex-1 min-w-0">
                                <p className="font-medium truncate">{name}</p>
                                <p className="text-xs text-surface-200 mt-0.5">
                                  {latest.style} {latest.entry_type} &bull;{" "}
                                  {latest.age_group}
                                </p>
                              </div>
                              <div
                                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium ${status.color}`}
                              >
                                <StatusIcon
                                  className={`h-3 w-3 ${
                                    latest.status === "processing"
                                      ? "animate-spin"
                                      : ""
                                  }`}
                                />
                                {status.label}
                              </div>
                            </motion.a>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </>
              );
            })()}
          </div>
        ) : (
          <div className="glass rounded-3xl p-12 text-center">
            <Video className="mx-auto h-12 w-12 text-surface-200 mb-4" />
            <h2 className="text-xl font-bold">No routines yet</h2>
            <p className="mt-2 text-surface-200 text-sm max-w-md mx-auto">
              Upload your first dance or cheer routine to get a full AI-powered
              competition analysis.
            </p>
            <a
              href="/upload"
              className="inline-flex items-center gap-2 mt-6 rounded-full bg-gradient-to-r from-primary-600 to-accent-500 px-6 py-3 font-semibold text-white hover:opacity-90 transition-opacity"
            >
              Upload Your First Routine
              <ArrowRight className="h-4 w-4" />
            </a>
          </div>
        )}

        {/* Manage subscription — unobtrusive web billing entry point. Season
            Members can open the Stripe billing portal to cancel; iOS-only
            subscribers are told to manage via Apple ID. */}
        <div className="mt-12 text-center">
          <a
            href="/referrals"
            className="mb-5 inline-flex items-center gap-2 rounded-full border border-primary-400/30 bg-primary-500/10 px-4 py-2 text-sm font-semibold text-primary-200 hover:bg-primary-500/20 transition-colors"
          >
            🎁 Refer a friend — you both get a free analysis
          </a>
          <br />
          <button
            type="button"
            onClick={handleManageSubscription}
            disabled={billingLoading}
            className="text-sm text-surface-200 hover:text-white hover:underline transition-colors disabled:opacity-50"
          >
            {billingLoading ? "Opening…" : "Manage subscription"}
          </button>
          {billingMsg && (
            <p className="mt-2 text-xs text-surface-200">{billingMsg}</p>
          )}
        </div>
      </div>
    </div>
  );
}
