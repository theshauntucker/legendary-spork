"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, ChevronRight, Loader2, Lock, Plus, Users } from "lucide-react";
import GetTheApp from "@/components/app/GetTheApp";
import { useReaderZone } from "@/components/app/LocalDate";
import OfferPicker, { useOfferPrice } from "@/components/app/OfferPicker";
import SpotlightUpsell from "@/components/spotlight/SpotlightUpsell";
import { awardFor, distanceLine } from "@/lib/award";
import { shortDay } from "@/lib/short-day";

export interface DashProgression {
  isTracked?: boolean;
  totalDelta?: number;
  isPersonalBest?: boolean;
  seasonReport?: { nextFocus?: string } | null;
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

const isLocked = (v: VideoRecord) => !!v.analyses[0]?.is_sample && !v.analyses[0]?.unlocked_at;
const scored = (v: VideoRecord) => v.status === "analyzed" && v.analyses.length > 0;

/**
 * Home for signed-in people (rebuilt Dec 24 2026).
 *
 * In order: the one thing to do next, the latest report, every report, the
 * reports left and how to get more, Spotlight. It used to open on a wall of
 * price cards with the reports far below, and people wrote to Bayda asking
 * where their score had gone.
 */
export default function DashboardClient({
  videos,
  credits,
  sampleNext = false,
  firstPrice = false,
}: {
  videos: VideoRecord[];
  credits: { remaining: number; total: number; used: number; studio?: boolean; unlimited?: boolean };
  /** The next report on this account is the free sample. */
  sampleNext?: boolean;
  /** The first-report price applies to the locked sample (INTRO_OFFER=1). */
  firstPrice?: boolean;
}) {
  const router = useRouter();
  const zone = useReaderZone();
  const [buying, setBuying] = useState(false);
  const [wanted, setWanted] = useState<"single" | "subscription" | "pack" | null>(null);
  const price = useOfferPrice();
  const openFrom = useOfferPrice(firstPrice);

  // "Get more" on the Profile tab lands here with the choices already open.
  useEffect(() => {
    if (window.location.hash !== "#get-reports") return;
    // ?get=pack: they tapped that price before they had an account.
    const get = new URLSearchParams(window.location.search).get("get");
    if (get === "single" || get === "subscription" || get === "pack") setWanted(get);
    setBuying(true);
    requestAnimationFrame(() => document.getElementById("get-reports")?.scrollIntoView({ block: "start" }));
  }, []);

  // Just back from paying with the credits not in yet: ask once more.
  useEffect(() => {
    const sessionId = new URLSearchParams(window.location.search).get("session_id");
    if (!sessionId || credits.remaining > 0) return;
    fetch("/api/verify-payment", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ session_id: sessionId }),
    })
      .then((r) => r.json())
      .then((d) => d.verified && router.refresh())
      .catch(() => {});
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const reports = videos.filter(scored);
  const working = videos.filter((v) => v.status === "processing" || v.status === "uploaded" || v.status === "ready");
  const failed = videos.filter((v) => v.status === "error").slice(0, 2);
  const locked = reports.find(isLocked);
  const latest = reports.find((v) => !isLocked(v));
  const out = credits.remaining === 0 && !credits.unlimited;

  return (
    <div className="rx-screen">
      <div className="flex items-end justify-between gap-4">
        <h1 className="rx-h1">{reports.length ? "My reports" : "Welcome"}</h1>
        {!credits.unlimited && (reports.length > 0 || credits.remaining > 0) && !sampleNext && (
          <p className="pb-1 text-right text-[0.9rem] leading-tight text-[#A9A7B2]">
            <span className="font-bold text-white">{credits.remaining}</span> {credits.remaining === 1 ? "report" : "reports"} left
          </p>
        )}
      </div>

      {working.map((v) => (
        <Link key={v.id} href={`/processing/${v.id}`} className="rx-card rx-card-lit rx-pad mt-5 flex items-center gap-4">
          <Loader2 className="h-6 w-6 shrink-0 animate-spin text-[#F472B6]" aria-hidden />
          <span className="min-w-0 flex-1">
            <span className="block truncate font-semibold text-white">The judges are scoring {v.routine_name}</span>
            <span className="block text-[0.88rem] text-[#C9C6D2]">Usually 1 to 3 minutes</span>
          </span>
          <ChevronRight className="h-5 w-5 shrink-0 text-[#85838F]" aria-hidden />
        </Link>
      ))}

      {failed.map((v) => (
        <Link key={v.id} href={`/processing/${v.id}`} className="rx-card rx-pad mt-5 flex items-center gap-4">
          <AlertCircle className="h-6 w-6 shrink-0 text-rose-300" aria-hidden />
          <span className="min-w-0 flex-1">
            <span className="block truncate font-semibold text-white">{v.routine_name} didn&apos;t finish</span>
            <span className="block text-[0.88rem] text-[#C9C6D2]">Tap to score it again. It won&apos;t use another report.</span>
          </span>
          <ChevronRight className="h-5 w-5 shrink-0 text-[#85838F]" aria-hidden />
        </Link>
      ))}

      {!reports.length && !working.length && (
        <section className="rx-card rx-card-lit mt-5">
          <div className="relative h-64 overflow-hidden sm:h-80">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/app/tracked-dancer.webp" alt="A dancer with the judges' measurements drawn on the frame" className="h-full w-full object-cover object-[50%_28%]" />
            <span className="rx-demo-tag absolute left-3 top-3">Demo · AI-generated dancer</span>
            <span className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#131015] via-transparent to-transparent" />
          </div>
          <div className="rx-pad !pt-1">
            <h2 className="rx-h2 !text-[1.7rem]">{out ? "Score your first routine" : sampleNext ? "Your first routine is free" : "Ready when you are"}</h2>
            <p className="rx-sub mt-1.5">Pick one full run-through from your phone. The score, the judge sheet and the first circled moment come back in minutes.</p>
            <Link href="/upload" className="rx-btn rx-btn-main rx-block mt-4"><Plus className="h-5 w-5" aria-hidden /> Pick the video</Link>
            <Link href="/sample-analysis" className="mt-2 flex min-h-11 items-center justify-center text-[0.92rem] text-[#C9C6D2] underline decoration-white/25 underline-offset-4">See a sample report first</Link>
          </div>
        </section>
      )}

      {locked && (
        <ReportCard
          v={locked}
          lockedCard
          cta="Open the full report"
          href={`/analysis/${locked.id}#unlock`}
          line={
            credits.remaining > 0
              ? `The score is in. You have ${credits.remaining} ${credits.remaining === 1 ? "report" : "reports"} left, and one opens the fixes, the notes and the PDF.`
              : `The score is in. The fixes, the notes and the PDF open from ${openFrom("single")}.`
          }
        />
      )}
      {latest && (
        <ReportCard
          v={latest}
          cta="Open the report"
          href={`/analysis/${latest.id}`}
          line={latest.analyses[0].progression?.seasonReport?.nextFocus ? `Next: ${latest.analyses[0].progression.seasonReport.nextFocus}` : null}
        />
      )}

      {reports.length > 1 && (
        <section className="mt-9">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="rx-h2">Every routine</h2>
            <Link href="/dancers" className="text-[0.92rem] text-[#C9C6D2] underline decoration-white/25 underline-offset-4">Season by dancer</Link>
          </div>
          <div className="rx-list mt-3">
            {reports.slice(0, 30).map((v) => {
              const a = v.analyses[0];
              return (
                <Link key={v.id} href={`/analysis/${v.id}`} className="rx-row">
                  <span className="w-[3.4rem] shrink-0 font-[family-name:var(--font-display)] text-[1.55rem] font-semibold leading-none tabular-nums">{a.total_score}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold">{v.routine_name || "Routine"}</span>
                    <span className="block truncate text-[0.84rem] text-[#A9A7B2]">{[v.dancer_name, awardFor(a.total_score), shortDay(v.created_at, zone)].filter(Boolean).join(" · ")}</span>
                  </span>
                  {isLocked(v) ? <Lock className="h-4 w-4 shrink-0 text-[#FCD34D]" aria-label="Free sample" /> : <Delta p={a.progression} />}
                  <ChevronRight className="h-5 w-5 shrink-0 text-[#85838F]" aria-hidden />
                </Link>
              );
            })}
          </div>
        </section>
      )}

      {!credits.unlimited && !credits.studio && (
        <section className="mt-9 scroll-mt-20" id="get-reports">
          <h2 className="rx-h2">{out && !locked ? "Get more reports" : "Reports for the season"}</h2>
          {/* With a locked report on the screen, opening that one is the only ask. */}
          {(out && !locked) || buying ? (
            <div className="mt-3.5"><OfferPicker key={wanted ?? "own"} mode="buy" initial={wanted ?? (reports.length > 1 ? "subscription" : "single")} onDone={() => router.refresh()} /></div>
          ) : (
            <button type="button" onClick={() => setBuying(true)} className="rx-list rx-row mt-3.5">
              <span className="min-w-0 flex-1">
                <span className="block font-semibold">{sampleNext ? "After your free one" : credits.remaining ? `You have ${credits.remaining} left` : "Get more reports"}</span>
                <span className="block text-[0.84rem] text-[#A9A7B2]">One for {price("single")}, five for {price("pack")}, or 4 a month for {price("subscription")}</span>
              </span>
              <ChevronRight className="h-5 w-5 shrink-0 text-[#85838F]" aria-hidden />
            </button>
          )}
        </section>
      )}

      {(reports.length > 0 || out) && <div className="mt-9"><SpotlightUpsell dancerName={videos.find((v) => v.dancer_name)?.dancer_name ?? null} /></div>}

      <div className="mt-5 space-y-3">
        <GetTheApp from="dashboard" />
        {reports.length > 0 && (
          <Link href="/referrals" className="rx-list rx-row">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/[0.07] text-[#FCD34D]"><Users className="h-5 w-5" aria-hidden /></span>
            <span className="min-w-0 flex-1">
              <span className="block font-semibold">Invite a teammate</span>
              <span className="block text-[0.84rem] leading-snug text-[#A9A7B2]">You each get a report when they buy their first one</span>
            </span>
            <ChevronRight className="h-5 w-5 shrink-0 text-[#85838F]" aria-hidden />
          </Link>
        )}
      </div>
    </div>
  );
}

function Delta({ p }: { p?: DashProgression | null }) {
  const d = p?.isTracked ? p.totalDelta : null;
  if (d === null || d === undefined || d === 0) return null;
  return <span className={`shrink-0 text-[0.92rem] font-bold tabular-nums ${d > 0 ? "text-[#FCD34D]" : "text-rose-200"}`}>{d > 0 ? `+${d}` : d}</span>;
}

function ReportCard({ v, href, cta, line, lockedCard }: { v: VideoRecord; href: string; cta: string; line: string | null; lockedCard?: boolean }) {
  const zone = useReaderZone();
  const a = v.analyses[0];
  return (
    <Link href={href} data-rx-stage={lockedCard ? "sample-waiting" : undefined} className="rx-card rx-card-lit rx-pad mt-5 block">
      <span className="flex items-center justify-between gap-3 text-[0.9rem] text-[#C9C6D2]">
        <span className="min-w-0 truncate">{[v.routine_name, v.dancer_name].filter(Boolean).join(" · ")}</span>
        {lockedCard ? <span className="rx-tag shrink-0">Free sample</span> : <span className="shrink-0">{shortDay(v.created_at, zone)}</span>}
      </span>
      <span className="mt-2 flex items-end justify-between gap-4">
        <span className="font-[family-name:var(--font-display)] text-[4.6rem] font-semibold leading-[0.95] tracking-[-0.04em] tabular-nums text-white">{a.total_score}</span>
        <span className="pb-1.5 text-right">
          <span className="block font-[family-name:var(--font-display)] text-[1.35rem] font-semibold leading-tight text-[#FCD34D]">{awardFor(a.total_score)}</span>
          <span className="mt-0.5 block text-[0.84rem] text-[#C9C6D2]">{distanceLine(a.total_score)}</span>
        </span>
      </span>
      {line && <span className="mt-3 line-clamp-3 block text-[0.98rem] leading-relaxed text-[#E3E1E9]">{line}</span>}
      <span className={`rx-btn rx-block mt-4 ${lockedCard ? "rx-btn-main" : "rx-btn-quiet"}`}>{lockedCard && <Lock className="h-[1.1rem] w-[1.1rem]" aria-hidden />} {cta}</span>
    </Link>
  );
}
