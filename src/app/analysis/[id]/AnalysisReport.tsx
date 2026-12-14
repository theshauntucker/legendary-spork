"use client";

import { useState, useRef } from "react";
import { motion } from "framer-motion";
import {
  Trophy,
  Target,
  TrendingUp,
  Clock,
  CheckCircle,
  AlertCircle,
  ChevronRight,
  Star,
  BarChart3,
  Sparkles,
  Download,
  Share2,
  ArrowLeft,
  Check,
  Bot,
  Cpu,
  Trash2,
  Loader2,
  RefreshCw,
  Lock,
} from "lucide-react";
import RoutineXLogo from "@/components/RoutineXLogo";
import RateReportPrompt from "@/components/RateReportPrompt";
import AppStoreReviewLink from "@/components/AppStoreReviewLink";
import SpotlightUpsell from "@/components/spotlight/SpotlightUpsell";
import MilestoneCelebration, { type Milestone } from "@/components/MilestoneCelebration";
import SampleUnlock, { SampleUnlockBar, type SampleSummaryProps } from "@/components/SampleUnlock";

interface JudgeScore {
  category: string;
  max: number;
  judges: number[];
  avg: number;
  feedback: string;
  styleNotes?: string;
  /** Locked sample: placeholder letters shown blurred in place of the feedback. */
  feedbackMasked?: string;
  locked?: boolean;
}

interface TimelineNote {
  time: string;
  note: string;
  type: string;
  /** The spot on the frame the judge circled — percent from left / top. */
  focus?: { x: number; y: number; label?: string };
  locked?: boolean;
}

interface ImprovementItem {
  priority: number;
  item: string;
  impact: string;
  timeToFix: string;
  trainingTip?: string;
  locked?: boolean;
}

interface AnalysisFrame {
  timestamp: number;
  label: string;
  url: string;
}

interface AnalysisData {
  id: string;
  routineName: string;
  dancerName: string;
  ageGroup: string;
  style: string;
  entryType: string;
  duration: string;
  totalScore: number;
  awardLevel: string;
  judgeScores: JudgeScore[];
  timelineNotes: TimelineNote[];
  improvementPriorities: ImprovementItem[];
  /** True when this account has never answered the one-time review prompt. */
  showReviewPrompt?: boolean;
  /** Celebrations this report qualifies for, highest value first. */
  milestones?: Milestone[];
  /** Pre-built line for the "share the win" ask. */
  shareLine?: string;
  competitionComparison: {
    yourScore: number;
    avgRegional: number;
    top10Threshold: number;
    top5Threshold: number;
    benchmarkContext?: string;
    ageStyleNote?: string;
  };
  analysisMethod?: "ai" | "simulated";
  frames?: AnalysisFrame[];
  progression?: ProgressionData | null;
  practicePlanStatus?: string;
  isSeasonMember?: boolean;
  /** Free sample report that has not been unlocked yet. */
  locked?: boolean;
  sample?: SampleSummaryProps | null;
  creditsRemaining?: number;
  justUnlocked?: boolean;
  framesExpireAt?: string | null;
}

/** Placeholder text under a blur. The real words are never sent for a locked report. */
function Blurred({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <span aria-hidden className={`blur-[5px] select-none pointer-events-none ${className}`}>
      {children}
    </span>
  );
}

interface CategoryDelta {
  category: string;
  current: number;
  previous: number;
  delta: number;
  direction: "up" | "down" | "flat";
}

interface ProgressionData {
  isTracked: boolean;
  submissionNumber: number;
  baselineScore: number;
  baselineAwardLevel: string;
  baselineDate: string;
  baselineIsSameRoutine: boolean;
  currentScore: number;
  totalDelta: number;
  direction: "up" | "down" | "flat";
  categoryDeltas: CategoryDelta[];
  awardLevelChanged: boolean;
  isPersonalBest: boolean;
  bestScore: number;
  firstScore: number;
  pointsGainedAllTime: number;
  seasonAverage: number;
  resolvedPriorities: string[];
  carriedPriorities: string[];
  scoreHistory: Array<{ n: number; score: number; date: string; routineName: string; awardLevel: string }>;
  seasonReport?: {
    headline?: string;
    whatImproved?: string[];
    whatSlipped?: string[];
    prioritiesLanded?: string[];
    nextFocus?: string;
    coachNote?: string;
  } | null;
}

/**
 * Season Progress — the honest delta.
 *
 * Every number here is measured against this dancer's own previous judge sheet.
 * Nothing is inflated. A flat or negative delta is shown as plainly as a gain,
 * because a parent who can trust the down weeks is a parent who believes the up
 * weeks.
 */
function SeasonProgress({ p, dancerName }: { p: ProgressionData; dancerName: string }) {
  const up = p.totalDelta > 0;
  const flat = p.totalDelta === 0;
  const sr = p.seasonReport;

  const deltaColor = up ? "text-emerald-400" : flat ? "text-zinc-300" : "text-amber-400";
  const deltaBg = up
    ? "from-emerald-500/15 to-emerald-500/5 border-emerald-500/25"
    : flat
      ? "from-zinc-500/10 to-zinc-500/5 border-zinc-500/25"
      : "from-amber-500/15 to-amber-500/5 border-amber-500/25";

  const history = Array.isArray(p.scoreHistory) ? p.scoreHistory : [];
  const hiScore = history.length ? Math.max(...history.map((h) => h.score)) : p.currentScore;
  const loScore = history.length ? Math.min(...history.map((h) => h.score)) : p.currentScore;
  const span = Math.max(1, hiScore - loScore);

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.15 }}
      className="mb-8 rounded-2xl border border-white/10 bg-white/[0.03] backdrop-blur-sm overflow-hidden"
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 border-b border-white/10">
        <div className="flex items-center gap-2.5">
          <TrendingUp className="w-5 h-5 text-primary-400" />
          <div>
            <h3 className="text-white font-bold text-lg leading-tight">Season Progress</h3>
            <p className="text-xs text-zinc-500">
              Submission #{p.submissionNumber} for {dancerName}
              {p.baselineIsSameRoutine ? " · same routine" : " · vs. their last routine"}
            </p>
          </div>
        </div>
        {p.isPersonalBest && (
          <span className="px-3 py-1 rounded-full text-xs font-bold bg-gradient-to-r from-primary-500 to-gold-400 text-white">
            ★ Personal Best
          </span>
        )}
      </div>

      {/* Headline delta */}
      <div className={`m-5 rounded-xl border bg-gradient-to-br ${deltaBg} p-5`}>
        <div className="flex flex-wrap items-end gap-x-6 gap-y-3">
          <div>
            <div className="text-[11px] uppercase tracking-wider text-zinc-500 font-semibold mb-1">
              {p.baselineDate}
            </div>
            <div className="text-2xl font-bold text-zinc-400">{p.baselineScore}</div>
          </div>
          <ChevronRight className="w-5 h-5 text-zinc-600 mb-2" />
          <div>
            <div className="text-[11px] uppercase tracking-wider text-zinc-500 font-semibold mb-1">Today</div>
            <div className="text-2xl font-bold text-white">{p.currentScore}</div>
          </div>
          <div className="ml-auto text-right">
            <div className={`text-4xl font-extrabold ${deltaColor}`}>
              {up ? "+" : ""}
              {p.totalDelta}
            </div>
            <div className="text-[11px] uppercase tracking-wider text-zinc-500 font-semibold">
              {flat ? "no change" : up ? "points gained" : "points"}
            </div>
          </div>
        </div>

        {sr?.headline && (
          <p className="mt-4 pt-4 border-t border-white/10 text-[15px] leading-relaxed text-zinc-200">
            {sr.headline}
          </p>
        )}

        {p.awardLevelChanged && (
          <p className="mt-3 text-sm font-semibold text-white">
            Award level moved: {p.baselineAwardLevel} → {getAwardLevel(p.currentScore)}
          </p>
        )}
      </div>

      {/* Category deltas */}
      {p.categoryDeltas?.length > 0 && (
        <div className="px-5 pb-5">
          <div className="text-[11px] uppercase tracking-wider text-zinc-500 font-semibold mb-3">
            Category by category
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            {p.categoryDeltas.map((d) => {
              const c =
                d.direction === "up"
                  ? "text-emerald-400"
                  : d.direction === "down"
                    ? "text-amber-400"
                    : "text-zinc-500";
              return (
                <div
                  key={d.category}
                  className="flex items-center justify-between rounded-lg bg-white/[0.04] border border-white/5 px-3.5 py-2.5"
                >
                  <span className="text-sm text-zinc-300">{d.category}</span>
                  <span className="flex items-baseline gap-2">
                    <span className="text-xs text-zinc-600">
                      {d.previous} → {d.current}
                    </span>
                    <span className={`text-sm font-bold tabular-nums ${c}`}>
                      {d.delta > 0 ? "+" : ""}
                      {d.delta.toFixed(1)}
                    </span>
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* What actually changed */}
      {(sr?.whatImproved?.length || sr?.whatSlipped?.length) ? (
        <div className="px-5 pb-5 grid gap-4 sm:grid-cols-2">
          {sr?.whatImproved && sr.whatImproved.length > 0 && (
            <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/[0.06] p-4">
              <div className="flex items-center gap-2 mb-2.5">
                <CheckCircle className="w-4 h-4 text-emerald-400" />
                <span className="text-xs uppercase tracking-wider font-bold text-emerald-400">
                  What improved
                </span>
              </div>
              <ul className="space-y-2">
                {sr.whatImproved.map((t, i) => (
                  <li key={i} className="text-sm text-zinc-300 leading-relaxed">
                    {t}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {sr?.whatSlipped && sr.whatSlipped.length > 0 && (
            <div className="rounded-xl border border-amber-500/20 bg-amber-500/[0.06] p-4">
              <div className="flex items-center gap-2 mb-2.5">
                <AlertCircle className="w-4 h-4 text-amber-400" />
                <span className="text-xs uppercase tracking-wider font-bold text-amber-400">
                  Watch this
                </span>
              </div>
              <ul className="space-y-2">
                {sr.whatSlipped.map((t, i) => (
                  <li key={i} className="text-sm text-zinc-300 leading-relaxed">
                    {t}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      ) : null}

      {/* Priorities they were given last time */}
      {sr?.prioritiesLanded && sr.prioritiesLanded.length > 0 && (
        <div className="px-5 pb-5">
          <div className="text-[11px] uppercase tracking-wider text-zinc-500 font-semibold mb-3">
            The notes from last time
          </div>
          <ul className="space-y-2">
            {sr.prioritiesLanded.map((t, i) => (
              <li
                key={i}
                className="text-sm text-zinc-300 leading-relaxed rounded-lg bg-white/[0.03] border border-white/5 px-3.5 py-2.5"
              >
                {t}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Season sparkline */}
      {history.length > 1 && (
        <div className="px-5 pb-5">
          <div className="text-[11px] uppercase tracking-wider text-zinc-500 font-semibold mb-3">
            Season so far
          </div>
          <div className="flex items-end gap-1.5 h-24">
            {history.map((h, i) => {
              const pct = 18 + ((h.score - loScore) / span) * 82;
              const isLast = i === history.length - 1;
              return (
                <div key={i} className="flex-1 flex flex-col items-center justify-end gap-1.5 min-w-0">
                  <span className={`text-[10px] font-bold tabular-nums ${isLast ? "text-white" : "text-zinc-500"}`}>
                    {h.score}
                  </span>
                  <div
                    className={`w-full rounded-t ${
                      isLast
                        ? "bg-gradient-to-t from-primary-500 to-gold-400"
                        : "bg-white/15"
                    }`}
                    style={{ height: `${pct}%` }}
                    title={`${h.routineName} — ${h.date}`}
                  />
                </div>
              );
            })}
          </div>
          <div className="flex justify-between mt-2 text-[11px] text-zinc-600">
            <span>First: {p.firstScore}</span>
            <span>Season avg: {p.seasonAverage}</span>
            <span>Best: {p.bestScore}</span>
          </div>
        </div>
      )}

      {/* Next focus + coach note */}
      {(sr?.nextFocus || sr?.coachNote) && (
        <div className="px-5 pb-5">
          <div className="rounded-xl border border-primary-500/25 bg-gradient-to-br from-primary-500/10 to-transparent p-4">
            {sr?.nextFocus && (
              <>
                <div className="flex items-center gap-2 mb-2">
                  <Target className="w-4 h-4 text-primary-400" />
                  <span className="text-xs uppercase tracking-wider font-bold text-primary-400">
                    Next focus
                  </span>
                </div>
                <p className="text-sm text-white leading-relaxed font-medium">{sr.nextFocus}</p>
              </>
            )}
            {sr?.coachNote && (
              <p className="mt-3 text-sm text-zinc-400 leading-relaxed italic">{sr.coachNote}</p>
            )}
          </div>
        </div>
      )}

      <div className="px-5 py-3 border-t border-white/10 bg-white/[0.02]">
        <p className="text-[11px] text-zinc-600 leading-relaxed">
          Scored on the same standard as every other routine — no bonus for returning. Every point
          here was earned in the frames.
        </p>
      </div>
    </motion.div>
  );
}

const awardLevels = [
  { label: "Gold", min: 260, max: 269, color: "bg-yellow-600" },
  { label: "High Gold", min: 270, max: 279, color: "bg-yellow-500" },
  { label: "Platinum", min: 280, max: 289, color: "bg-primary-400" },
  { label: "Diamond", min: 290, max: 300, color: "bg-gold-400" },
];

function getAwardLevel(score: number) {
  if (score >= 290) return "Diamond";
  if (score >= 280) return "Platinum";
  if (score >= 270) return "High Gold";
  return "Gold";
}

/**
 * Parse a timestamp like "0:05" or "0:10-0:15" into seconds.
 */
function parseTimestamp(time: string): number {
  // Take the first timestamp if it's a range like "0:10-0:15"
  const first = time.split("-")[0].trim();
  const parts = first.split(":").map(Number);
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  return parts[0] || 0;
}

/**
 * Match each timeline note to a unique frame. No two notes share a thumbnail.
 */
function matchFramesToNotes(
  notes: TimelineNote[],
  frames?: AnalysisFrame[]
): Map<number, AnalysisFrame | undefined> {
  const result = new Map<number, AnalysisFrame | undefined>();
  if (!frames || frames.length === 0) {
    notes.forEach((_, i) => result.set(i, undefined));
    return result;
  }
  const used = new Set<number>();
  for (let i = 0; i < notes.length; i++) {
    const targetSec = parseTimestamp(notes[i].time);
    const candidates = frames
      .map((f) => ({ frame: f, dist: Math.abs(f.timestamp - targetSec) }))
      .filter((c) => c.dist <= 8 && !used.has(c.frame.timestamp))
      .sort((a, b) => a.dist - b.dist);
    if (candidates.length > 0) {
      used.add(candidates[0].frame.timestamp);
      result.set(i, candidates[0].frame);
    } else {
      result.set(i, undefined);
    }
  }
  return result;
}

export default function AnalysisReport({ analysis }: { analysis: AnalysisData }) {
  const awardLevel = getAwardLevel(analysis.totalScore);
  const [copied, setCopied] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const reportRef = useRef<HTMLDivElement>(null);

  const handleShare = async () => {
    const url = window.location.href;
    try {
      if (navigator.share) {
        await navigator.share({
          title: `${analysis.routineName} — RoutineX Analysis`,
          text: `${analysis.dancerName} scored ${analysis.totalScore}/300 (${awardLevel}) on their ${analysis.style} ${analysis.entryType}`,
          url,
        });
      } else {
        await navigator.clipboard.writeText(url);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }
    } catch {
      // User cancelled share dialog
    }
  };

  const handleDownload = async () => {
    const el = reportRef.current;
    if (!el || downloading) return;
    setDownloading(true);

    try {
      const html2canvas = (await import("html2canvas")).default;
      const { jsPDF } = await import("jspdf");

      // Hide interactive elements (buttons, share CTAs)
      const hideEls = el.querySelectorAll("[data-print-hide]");
      hideEls.forEach((e) => ((e as HTMLElement).style.display = "none"));

      // Scroll to top so html2canvas captures from the beginning
      const savedScrollY = window.scrollY;
      window.scrollTo(0, 0);

      // Lower scale on mobile to stay within canvas pixel limits
      const isMobile = window.innerWidth < 768;
      const captureScale = isMobile ? 1.5 : 2;

      // Capture the FULL element — explicit width/height avoids truncation
      const canvas = await html2canvas(el, {
        scale: captureScale,
        useCORS: true,
        backgroundColor: "#09090b",
        logging: false,
        width: el.scrollWidth,
        height: el.scrollHeight,
        windowWidth: el.scrollWidth,
        windowHeight: el.scrollHeight,
        scrollX: 0,
        scrollY: 0,
      });

      // Restore scroll + hidden elements
      window.scrollTo(0, savedScrollY);
      hideEls.forEach((e) => ((e as HTMLElement).style.display = ""));

      const imgData = canvas.toDataURL("image/jpeg", 0.92);

      // Single continuous page — no breaks, exactly like the website
      const pdfWidthMm = 210;
      const pdfHeightMm = (canvas.height / canvas.width) * pdfWidthMm;

      const pdf = new jsPDF({
        orientation: "portrait",
        unit: "mm",
        format: [pdfWidthMm, pdfHeightMm],
      });

      pdf.addImage(imgData, "JPEG", 0, 0, pdfWidthMm, pdfHeightMm);

      const safeName = analysis.routineName.replace(/[^a-zA-Z0-9 ]/g, "").replace(/\s+/g, "-");
      pdf.save(safeName + "-RoutineX-Analysis.pdf");
    } catch (err) {
      console.error("PDF generation failed, falling back to print:", err);
      window.print();
    } finally {
      setDownloading(false);
    }
  };

  const [framesDeleted, setFramesDeleted] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  const handleDeleteFrames = async () => {
    setDeleting(true);
    try {
      const res = await fetch(`/api/delete-frames?videoId=${analysis.id}`, { method: "DELETE" });
      if (res.ok) {
        setFramesDeleted(true);
        setShowDeleteConfirm(false);
      }
    } catch {
      // Silent fail — frames will auto-delete within 24h anyway
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="min-h-screen py-12 px-4" data-rx-stage={analysis.locked ? "sample-locked" : "report-open"}>
      <div className="fixed inset-0 -z-10">
        <div className="absolute top-1/4 left-1/3 w-96 h-96 bg-primary-600/10 rounded-full blur-3xl" />
        <div className="absolute bottom-1/4 right-1/3 w-96 h-96 bg-accent-500/10 rounded-full blur-3xl" />
      </div>

      {/* One-time "how did this report land?" → App Store review / private feedback */}
      {analysis.showReviewPrompt && <RateReportPrompt analysisId={analysis.id} />}

      {/* Milestone celebration — fires once per account per milestone */}
      {!!analysis.milestones?.length && (
        <MilestoneCelebration
          milestones={analysis.milestones}
          videoId={analysis.id}
          shareLine={analysis.shareLine || ""}
        />
      )}

      <div className="mx-auto max-w-4xl">
        {/* Top Bar */}
        <div className="flex items-center justify-between mb-8" data-print-hide>
          <a
            href="/dashboard"
            className="inline-flex items-center gap-2 text-sm text-surface-200 hover:text-white transition-colors"
          >
            <ArrowLeft className="h-4 w-4" />
            Dashboard
          </a>
          <a href="/" className="inline-flex items-center">
            <RoutineXLogo size="sm" />
          </a>
          <div className="flex items-center gap-2">
            {!analysis.locked && (
            <button
              onClick={handleDownload}
              disabled={downloading}
              className="p-2 rounded-lg hover:bg-white/10 transition-colors disabled:opacity-50"
              title="Download as PDF"
            >
              {downloading ? (
                <Loader2 className="h-4 w-4 text-surface-200 animate-spin" />
              ) : (
                <Download className="h-4 w-4 text-surface-200" />
              )}
            </button>
            )}
            <button
              onClick={handleShare}
              className="p-2 rounded-lg hover:bg-white/10 transition-colors relative"
              title="Share"
            >
              {copied ? (
                <Check className="h-4 w-4 text-green-400" />
              ) : (
                <Share2 className="h-4 w-4 text-surface-200" />
              )}
            </button>
          </div>
        </div>

        {analysis.justUnlocked && (
          <div className="mb-4 flex items-center gap-2 rounded-2xl border border-green-400/30 bg-green-500/10 px-4 py-3 text-sm font-semibold text-green-300" data-print-hide>
            <CheckCircle className="h-4 w-4 shrink-0" />
            Unlocked. The full report is yours — every note, every fix, and the PDF.
          </div>
        )}

        {/* Analysis Report */}
        <motion.div
          ref={reportRef}
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="glass rounded-3xl overflow-hidden"
        >
          {/* Report Header */}
          <div className="bg-gradient-to-r from-primary-700/50 to-accent-600/50 p-6 sm:p-8">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <Trophy className="h-5 w-5 text-gold-400" />
                  <span className="text-sm font-semibold text-gold-400 uppercase tracking-wider">
                    {analysis.locked ? "RoutineX Free Sample Report" : "RoutineX Analysis Report"}
                  </span>
                </div>
                <h1 className="text-2xl font-bold">{analysis.routineName}</h1>
                <p className="text-sm text-surface-200 mt-1">
                  {analysis.dancerName} &bull; {analysis.ageGroup} &bull;{" "}
                  {analysis.style} {analysis.entryType} &bull; {analysis.duration}
                </p>
                {/* Analysis method indicator */}
                <div className="flex items-center gap-1.5 mt-2">
                  {analysis.analysisMethod === "ai" ? (
                    <>
                      <Bot className="h-3 w-3 text-green-400" />
                      <span className="text-[10px] text-green-400 font-medium">
                        AI Vision Analysis
                      </span>
                    </>
                  ) : (
                    <>
                      <Cpu className="h-3 w-3 text-surface-200/60" />
                      <span className="text-[10px] text-surface-200/60 font-medium">
                        Algorithmic Analysis (Beta)
                      </span>
                    </>
                  )}
                </div>
              </div>
              <div className="text-center sm:text-right">
                <p className="text-5xl font-extrabold gradient-text">
                  {analysis.totalScore}
                </p>
                <p className="text-sm text-surface-200">out of 300</p>
                <span className="inline-block mt-1 rounded-full bg-white/10 px-3 py-0.5 text-xs font-bold text-primary-300">
                  {awardLevel}
                </span>
              </div>
            </div>

            {/* Award Level Bar */}
            <div className="mt-6">
              <div className="flex gap-1 h-3 rounded-full overflow-hidden">
                {/* Reports on the current scale start at 271, so Gold only shows on an older report that earned it. */}
                {(awardLevel === "Gold" ? awardLevels : awardLevels.slice(1)).map((level) => {
                  const width = ((level.max - level.min) / (awardLevel === "Gold" ? 40 : 30)) * 100;
                  return (
                    <div
                      key={level.label}
                      className={`${level.color} relative`}
                      style={{ width: `${width}%` }}
                      title={`${level.label}: ${level.min}–${level.max}`}
                    >
                      {level.label === awardLevel && (
                        <div className="absolute -top-1 right-0 w-1.5 h-5 bg-white rounded-full shadow-lg" />
                      )}
                    </div>
                  );
                })}
              </div>
              <div className="flex justify-between mt-1 text-[10px] text-surface-200">
                {awardLevel === "Gold" && <span>Gold</span>}
                <span>High Gold</span>
                <span>Platinum</span>
                <span>Diamond</span>
              </div>
            </div>
          </div>

          {/* Season Progress — only when this dancer has a prior judge sheet */}
          {analysis.progression?.isTracked && (
            <div className="px-6 sm:px-8 pt-6">
              <SeasonProgress p={analysis.progression} dancerName={analysis.dancerName} />
            </div>
          )}

          {/* Score Breakdown */}
          <div className="p-6 sm:p-8">
            <div className="flex items-center gap-2 mb-4">
              <BarChart3 className="h-5 w-5 text-primary-400" />
              <h2 className="text-lg font-bold">Score Breakdown by Judge</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-[13px] sm:text-sm">
                <thead>
                  <tr className="border-b border-white/10">
                    <th className="text-left py-3 pr-2 sm:pr-4 text-surface-200 font-medium">Category</th>
                    <th className="text-center py-3 px-1.5 sm:px-3 text-surface-200 font-medium"><span className="sm:hidden">J1</span><span className="hidden sm:inline">Judge 1</span></th>
                    <th className="text-center py-3 px-1.5 sm:px-3 text-surface-200 font-medium"><span className="sm:hidden">J2</span><span className="hidden sm:inline">Judge 2</span></th>
                    <th className="text-center py-3 px-1.5 sm:px-3 text-surface-200 font-medium"><span className="sm:hidden">J3</span><span className="hidden sm:inline">Judge 3</span></th>
                    <th className="text-center py-3 pl-1.5 sm:pl-3 text-white font-bold"><span className="sm:hidden">Avg</span><span className="hidden sm:inline">Average</span></th>
                  </tr>
                </thead>
                <tbody>
                  {analysis.judgeScores.map((row) => (
                    <tr key={row.category} className="border-b border-white/5">
                      <td className="py-3 pr-2 sm:pr-4 font-medium">
                        {row.category} <span className="text-surface-200 text-xs">(/{row.max})</span>
                      </td>
                      {row.judges.map((score, j) => (
                        <td key={j} className="text-center py-3 px-1.5 sm:px-3 text-surface-200">
                          {score.toFixed(1)}
                        </td>
                      ))}
                      <td className="text-center py-3 pl-1.5 sm:pl-3 font-bold text-white">
                        {row.avg.toFixed(1)}
                        <div className="mt-1 mx-auto h-1 w-12 rounded-full bg-surface-800 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-primary-500 to-accent-400"
                            style={{ width: `${(row.avg / row.max) * 100}%` }}
                          />
                        </div>
                      </td>
                    </tr>
                  ))}
                  <tr>
                    <td className="py-3 pr-2 sm:pr-4 font-bold text-lg">Total</td>
                    <td colSpan={3} />
                    <td className="text-center py-3 pl-1.5 sm:pl-3 font-extrabold text-lg gradient-text whitespace-nowrap">
                      {analysis.totalScore}/300
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            </div>

          {/* Free sample → the one ask, right under the judge sheet */}
          {analysis.locked && (
            <div className="px-6 sm:px-8 pb-6 sm:pb-8">
              <SampleUnlock
                id="unlock"
                videoId={analysis.id}
                dancerName={analysis.dancerName}
                sample={analysis.sample ?? null}
                creditsRemaining={analysis.creditsRemaining ?? 0}
                framesExpireAt={analysis.framesExpireAt}
              />
            </div>
          )}

          {/* Detailed Feedback */}
          <div className="px-6 sm:px-8 pb-6 sm:pb-8">
            <div className="flex items-center gap-2 mb-4">
              <Target className="h-5 w-5 text-accent-400" />
              <h2 className="text-lg font-bold">Detailed Feedback by Category</h2>
            </div>
            <div className="space-y-4">
              {analysis.judgeScores.map((row) => (
                <motion.div
                  key={row.category}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="rounded-xl bg-white/5 p-4"
                >
                  <div className="flex items-center justify-between mb-2">
                    <h3 className="font-semibold">{row.category}</h3>
                    <span className="text-sm font-bold text-primary-400">
                      {row.avg.toFixed(1)}/{row.max}
                    </span>
                  </div>
                  <p className="text-sm text-surface-200 leading-relaxed">
                    {row.feedback}
                    {row.locked && row.feedbackMasked && (
                      <>
                        {row.feedback ? " " : ""}
                        <Blurred>{row.feedbackMasked}</Blurred>
                      </>
                    )}
                  </p>
                  {row.locked && (
                    <a href="#unlock" className="mt-2 inline-flex items-center gap-1.5 text-xs font-bold text-gold-400">
                      <Lock className="h-3 w-3" /> Unlock the panel&apos;s full {row.category.toLowerCase()} feedback
                    </a>
                  )}
                  {row.styleNotes && (
                    <div className="mt-2 flex items-start gap-2 text-xs text-primary-300 bg-primary-500/5 rounded-lg p-2">
                      <Sparkles className="h-3 w-3 mt-0.5 shrink-0" />
                      <span>{row.styleNotes}</span>
                    </div>
                  )}
                </motion.div>
              ))}
            </div>
          </div>

          {/* Timeline Notes with Frame Screenshots */}
          {analysis.timelineNotes.length > 0 && (
            <div className="px-6 sm:px-8 pb-6 sm:pb-8">
              <div className="flex items-center gap-2 mb-4">
                <Clock className="h-5 w-5 text-gold-400" />
                <h2 className="text-lg font-bold">Timestamped Performance Notes</h2>
                {analysis.locked && (
                  <span className="ml-auto rounded-full bg-white/10 px-2.5 py-0.5 text-[11px] font-bold text-gold-400">
                    1 of {analysis.timelineNotes.length} open
                  </span>
                )}
              </div>
              <div className="space-y-3">
                {(() => {
                  const frameMap = matchFramesToNotes(analysis.timelineNotes, analysis.frames);
                  return analysis.timelineNotes.map((note, i) => {
                    const matchedFrame = frameMap.get(i);
                    return (
                      <div key={i} className="rounded-xl bg-white/5 overflow-hidden">
                        <div className="flex gap-0">
                          {/* Frame thumbnail */}
                          {matchedFrame && (
                            <div className="relative shrink-0 w-28 sm:w-40 self-start">
                              {/* Natural aspect ratio — the circle is placed by percent, so the frame must not be cropped. */}
                              <img
                                src={matchedFrame.url}
                                alt={`Frame at ${note.time}`}
                                className="block w-full h-auto"
                              />
                              {note.focus && Math.abs(matchedFrame.timestamp - parseTimestamp(note.time)) <= 1 && (
                                <span
                                  className={`absolute rounded-full border-2 ${note.type === "positive" ? "border-green-400" : "border-gold-400"} shadow-[0_0_0_1.5px_rgba(0,0,0,0.55),0_0_14px_rgba(251,191,36,0.55)]`}
                                  style={{
                                    left: `${note.focus.x}%`,
                                    top: `${note.focus.y}%`,
                                    width: "30%",
                                    aspectRatio: "1 / 1",
                                    transform: "translate(-50%, -50%)",
                                  }}
                                />
                              )}
                              <span className="absolute bottom-1 left-1 text-[9px] font-mono font-bold bg-black/70 text-white px-1.5 py-0.5 rounded">
                                {matchedFrame.label}
                              </span>
                            </div>
                          )}
                          {/* Note content — stacked on mobile for readability */}
                          <div className="flex flex-col gap-1 p-3 flex-1 min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-mono font-bold text-primary-300">
                                {note.time}
                              </span>
                              {note.type === "positive" ? (
                                <CheckCircle className="shrink-0 h-4 w-4 text-green-400" />
                              ) : (
                                <AlertCircle className="shrink-0 h-4 w-4 text-gold-400" />
                              )}
                              {note.focus?.label && (
                                <span className="truncate text-[11px] font-semibold uppercase tracking-wide text-surface-200">
                                  {note.focus.label}
                                </span>
                              )}
                              {note.locked && <Lock className="ml-auto shrink-0 h-3.5 w-3.5 text-gold-400" />}
                            </div>
                            {note.locked ? (
                              <a href="#unlock" className="block text-sm leading-relaxed">
                                <Blurred className="text-surface-200">{note.note}</Blurred>
                              </a>
                            ) : (
                              <p className="text-sm text-surface-200 leading-relaxed">{note.note}</p>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  });
                })()}
              </div>
            </div>
          )}

          {/* Improvement Priorities */}
          {analysis.improvementPriorities.length > 0 && (
            <div className="px-6 sm:px-8 pb-8">
              <div className="flex items-center gap-2 mb-4">
                <Star className="h-5 w-5 text-primary-400" />
                <h2 className="text-lg font-bold">Your Improvement Roadmap</h2>
              </div>
              <div className="space-y-3">
                {analysis.improvementPriorities.map((item) => (
                  <div key={item.priority} className="flex items-center gap-4 rounded-xl bg-white/5 p-4">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-primary-500 to-accent-500 text-sm font-bold">
                      {item.priority}
                    </span>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium">
                        {item.locked ? <Blurred>{item.item}</Blurred> : item.item}
                      </p>
                      <p className="text-xs text-surface-200 mt-0.5">
                        Impact: {item.impact} &bull; Est. time: {item.timeToFix}
                      </p>
                      {item.trainingTip && (
                        <p className="text-xs text-green-300/80 mt-1">
                          Training tip: {item.locked ? <Blurred>{item.trainingTip}</Blurred> : item.trainingTip}
                        </p>
                      )}
                    </div>
                    {item.locked ? (
                      <a href="#unlock" aria-label="Unlock this fix"><Lock className="h-4 w-4 text-gold-400" /></a>
                    ) : (
                      <ChevronRight className="h-4 w-4 text-surface-200" />
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Practice Plan — the natural next step after reading the roadmap */}
          {analysis.analysisMethod !== "simulated" && !analysis.locked && (
            <div className="px-6 sm:px-8 pb-8" data-print-hide>
              <div className="rounded-2xl border border-primary-500/25 bg-gradient-to-br from-primary-500/10 via-accent-500/5 to-gold-500/10 p-6 sm:p-7">
                <div className="flex flex-col sm:flex-row sm:items-center gap-5">
                  <div className="flex-1">
                    <div className="text-[11px] uppercase tracking-wider text-primary-300 font-bold mb-1.5">
                      {analysis.practicePlanStatus === "ready" ? "Your practice plan is ready" : "Turn this report into results"}
                    </div>
                    <h3 className="text-lg sm:text-xl font-bold text-white mb-1.5">
                      {analysis.practicePlanStatus === "ready"
                        ? `${analysis.dancerName}'s 2-week practice plan`
                        : `Get ${analysis.dancerName}'s 2-week practice plan`}
                    </h3>
                    <p className="text-sm text-surface-200 leading-relaxed">
                      {analysis.practicePlanStatus === "ready"
                        ? "Built from this judge sheet — open it, print it, run it."
                        : "4 days a week, 20–30 minutes a day — every drill traces to a note the judges made above. Then re-submit and watch the Season Tracker measure what moved."}
                    </p>
                  </div>
                  <div className="shrink-0 text-center">
                    <a
                      href={`/practice-plan/${analysis.id}`}
                      className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-primary-600 via-accent-500 to-gold-500 px-6 py-3 font-bold text-white text-sm whitespace-nowrap"
                    >
                      <Sparkles className="h-4 w-4" />
                      {analysis.practicePlanStatus === "ready"
                        ? "Open the Plan"
                        : analysis.isSeasonMember
                          ? "Build It — Included"
                          : "Get the Plan — $4.99"}
                    </a>
                    {analysis.practicePlanStatus !== "ready" && !analysis.isSeasonMember && (
                      <p className="text-[11px] text-surface-200 mt-2">Free for Season Members</p>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Delete Frames — COPPA compliance */}
          <div className="p-4 sm:p-6 border-t border-white/5" data-print-hide>
            {framesDeleted ? (
              <div className="flex items-center justify-center gap-2 text-sm text-green-400">
                <CheckCircle className="h-4 w-4" />
                Video frames have been permanently deleted. Your analysis results are preserved.
              </div>
            ) : showDeleteConfirm ? (
              <div className="text-center space-y-3">
                <p className="text-sm text-surface-200">Are you sure? This permanently deletes all stored video frames. Your analysis scores and feedback will be kept.</p>
                <div className="flex items-center justify-center gap-3">
                  <button
                    onClick={handleDeleteFrames}
                    disabled={deleting}
                    className="inline-flex items-center gap-2 rounded-full bg-red-500/20 border border-red-500/30 px-4 py-2 text-sm font-medium text-red-300 hover:bg-red-500/30 transition-colors disabled:opacity-50"
                  >
                    {deleting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
                    {deleting ? "Deleting..." : "Yes, Delete Frames"}
                  </button>
                  <button
                    onClick={() => setShowDeleteConfirm(false)}
                    className="rounded-full px-4 py-2 text-sm text-surface-200 hover:text-white transition-colors"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex items-center justify-center">
                <button
                  onClick={() => setShowDeleteConfirm(true)}
                  className="inline-flex items-center gap-2 text-xs text-surface-200 hover:text-red-300 transition-colors"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete My Video Frames
                </button>
              </div>
            )}
            <p className="text-center text-[10px] text-surface-200/50 mt-2">
              Frames are automatically deleted within 24 hours.
            </p>
          </div>

          {/* Locked sample → repeat the ask once they have scrolled the whole report */}
          {analysis.locked && (
            <div className="px-6 sm:px-8 pb-28">
              <SampleUnlock
                videoId={analysis.id}
                dancerName={analysis.dancerName}
                sample={analysis.sample ?? null}
                creditsRemaining={analysis.creditsRemaining ?? 0}
                framesExpireAt={analysis.framesExpireAt}
              />
            </div>
          )}

          {/* Bottom CTA — re-submission + tracker */}
          {!analysis.locked && (
          <div className="bg-gradient-to-r from-primary-700/30 to-accent-600/30 p-6 sm:p-8" data-print-hide>
            <p className="text-center text-lg font-bold mb-1">Keep the momentum going</p>
            <p className="text-center text-sm text-surface-200 mb-5">
              Submit an improved version to track your score growth — or view your full season history.
            </p>
            <div className="flex flex-col sm:flex-row gap-3">
              {/* Primary: Submit Improved Routine */}
              <a
                href={`/upload?parentVideoId=${analysis.id}&routineName=${encodeURIComponent(analysis.routineName)}&style=${encodeURIComponent(analysis.style)}&entryType=${encodeURIComponent(analysis.entryType)}&ageGroup=${encodeURIComponent(analysis.ageGroup)}&dancerName=${encodeURIComponent(analysis.dancerName)}`}
                className="flex-1 flex flex-col items-center gap-1.5 rounded-2xl bg-gradient-to-r from-primary-600 to-accent-500 px-5 py-4 hover:opacity-90 transition-opacity text-center group"
              >
                <RefreshCw className="h-5 w-5 text-white group-hover:rotate-180 transition-transform duration-500" />
                <p className="font-bold text-white text-sm">Submit Improved Routine</p>
                <p className="text-xs text-white/80">Upload a new recording — we track the score boost</p>
              </a>
              {/* Secondary: View Progress Tracker */}
              <a
                href={`/routines/${analysis.id}`}
                className="flex-1 flex flex-col items-center gap-1.5 rounded-2xl border border-white/15 bg-white/5 px-5 py-4 hover:bg-white/10 transition-colors text-center"
              >
                <TrendingUp className="h-5 w-5 text-primary-400" />
                <p className="font-bold text-white text-sm">View Season Tracker</p>
                <p className="text-xs text-surface-200">See your full score history &amp; progression</p>
              </a>
            </div>
          </div>

          )}

          {/* Spotlight — go deeper on one dancer */}
          {!analysis.locked && (
          <div className="mt-8">
            <SpotlightUpsell dancerName={analysis.dancerName} compact />
          </div>
          )}

          {/* Always-visible App Store review link */}
          {!analysis.locked && <AppStoreReviewLink />}
        </motion.div>
      </div>

      {analysis.locked && <SampleUnlockBar targetId="unlock" creditsRemaining={analysis.creditsRemaining ?? 0} />}
    </div>
  );
}
