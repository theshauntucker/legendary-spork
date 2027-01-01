import { redirect } from "next/navigation";
import { createClient, createServiceClient } from "@/lib/supabase/server";
import { isSeasonMember } from "@/lib/practice-plan";
import { getUserCredits, isIntroOfferEligible, unlockSampleReport } from "@/lib/credits";
import { isLockedSample, redactForSample, type SampleSummary } from "@/lib/sample-report";
import { isNativeIosShell } from "@/lib/native-shell";
import { signLink } from "@/lib/signed-link";
import { readRole } from "@/lib/user-role";
import { waitRoomChoice } from "@/lib/wait-room";
import AnalysisReport from "./AnalysisReport";
import type { AnalysisData } from "@/components/report/types";
import type { Milestone } from "@/components/MilestoneCelebration";

function formatDurationFromSeconds(seconds: number | undefined): string {
  if (!seconds || !isFinite(seconds)) return "—";
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
}

// No such report on this account. The page says so (a zero score is its cue).
function generateFallbackAnalysis(id: string): AnalysisData {
  return {
    id,
    routineName: "Routine",
    dancerName: "Dancer",
    ageGroup: "—",
    style: "—",
    entryType: "—",
    duration: "—",
    totalScore: 0,
    awardLevel: "Pending",
    judgeScores: [],
    timelineNotes: [],
    improvementPriorities: [],
  };
}

export default async function AnalysisPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const { id } = await params;
  const query = await searchParams;

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) redirect(`/login?redirect=${encodeURIComponent(`/analysis/${id}`)}`);

  // Use service client for data reads (bypasses RLS issues)
  const serviceClient = await createServiceClient();

  // Fetch the video record
  const { data: video } = await serviceClient
    .from("videos")
    .select("*")
    .eq("id", id)
    .eq("user_id", user.id)
    .single();

  const inIosApp = await isNativeIosShell();
  let analysisData: AnalysisData;

  if (video) {
    if (video.status !== "analyzed") {
      redirect(`/processing/${id}`);
    }

    // Fetch analysis separately
    const { data: analysis } = await serviceClient
      .from("analyses")
      .select("*")
      .eq("video_id", video.id)
      .order("created_at", { ascending: false })
      .limit(1)
      .single();

    if (analysis) {
      // ── Free sample report ────────────────────────────────────────────────
      // Locked until one regular credit opens it. If the customer just came
      // back from a purchase and the unlock did not land on the way here,
      // finish it now — the credit is theirs and the report should be open.
      const locked = isLockedSample(analysis);
      if (locked && (query.retry === "1" || query.unlocked === "1")) {
        const retried = await unlockSampleReport(serviceClient, user.id, video.id, user.email);
        if (retried.ok) redirect(`/analysis/${id}?unlocked=1`);
      }
      let sampleSummary: SampleSummary | null = null;
      let creditsRemaining = 0;
      if (locked) {
        const redacted = redactForSample({
          judgeScores: analysis.judge_scores,
          timelineNotes: analysis.timeline_notes,
          improvementPriorities: analysis.improvement_priorities,
        });
        analysis.judge_scores = redacted.judgeScores;
        analysis.timeline_notes = redacted.timelineNotes;
        analysis.improvement_priorities = redacted.improvementPriorities;
        analysis.progression = null;
        sampleSummary = redacted.summary;
        creditsRemaining = (await getUserCredits(serviceClient, user.id, user.email)).remaining;
      }

      const preprocessMeta = video.preprocessing_metadata as Record<string, unknown> | null;
      const durationFormatted =
        (preprocessMeta?.durationFormatted as string) ||
        formatDurationFromSeconds(preprocessMeta?.duration as number | undefined);

      // Detect if analysis was done by AI or simulated
      const analysisMethod = (preprocessMeta?.analyzedWithAI === true) ? "ai" as const : "simulated" as const;

      // Upright or wide: the report lays the two out differently.
      const [w, h] = String(preprocessMeta?.resolution ?? "").split("x").map(Number);

      // What they said they wanted to know while it was being scored.
      const { data: askedRow } = await serviceClient
        .from("feedback_notes")
        .select("choice")
        .eq("user_id", user.id)
        .eq("video_id", video.id)
        .eq("kind", "pre_analysis")
        .not("choice", "is", null)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      const base = process.env.NEXT_PUBLIC_BASE_URL || "https://routinex.org";
      const scoreToken = signLink("score", video.id);
      const parentToken = locked ? signLink("parent", video.id) : null;

      // Build signed URLs for saved frames
      const rawFrames = (preprocessMeta?.frames ?? []) as Array<{ timestamp: number; label: string; path: string }>;
      const frameUrls: Array<{ timestamp: number; label: string; url: string }> = [];
      for (const f of rawFrames) {
        const { data } = await serviceClient.storage
          .from("videos")
          .createSignedUrl(f.path, 60 * 60); // 1 hour
        if (data?.signedUrl) {
          frameUrls.push({ timestamp: f.timestamp, label: f.label, url: data.signedUrl });
        }
      }

      analysisData = {
        practicePlanStatus: "none",
        isSeasonMember: false,
        showReviewPrompt: false,
        milestones: [],
        inIosApp,
        ratio: w > 0 && h > 0 ? w / h : undefined,
        asked: waitRoomChoice(askedRow?.choice),
        role: readRole(user.user_metadata),
        links: {
          score: scoreToken ? `${base}/s/${scoreToken}` : null,
          card: scoreToken ? `/api/score-card/${scoreToken}` : null,
          parent: parentToken ? `${base}/for/${parentToken}` : null,
        },
        id: video.id,
        routineName: video.routine_name,
        dancerName: video.dancer_name || "Dancer",
        ageGroup: video.age_group,
        style: video.style,
        entryType: video.entry_type,
        competition: video.competition_name ?? null,
        duration: durationFormatted,
        totalScore: analysis.total_score,
        awardLevel: analysis.award_level,
        judgeScores: analysis.judge_scores,
        timelineNotes: analysis.timeline_notes,
        improvementPriorities: analysis.improvement_priorities,
        progression: analysis.progression ?? null,
        analysisMethod,
        frames: frameUrls,
        locked,
        sample: sampleSummary,
        creditsRemaining,
        justUnlocked: !locked && query.unlocked === "1",
        framesExpireAt: analysis.created_at
          ? // The hourly cleanup takes frames from 23 hours on, so never promise longer.
            new Date(new Date(analysis.created_at).getTime() + 23 * 60 * 60 * 1000).toISOString()
          : null,
      };

      analysisData.firstPrice = locked && (await isIntroOfferEligible(serviceClient, user.id, user.email));

      // Practice Plan upsell state
      const { data: planRow } = await serviceClient
        .from("practice_plans")
        .select("status")
        .eq("video_id", video.id)
        .maybeSingle();
      analysisData.practicePlanStatus = planRow?.status ?? "none";
      analysisData.isSeasonMember =
        user.email === (process.env.ADMIN_EMAIL || "22tucker22@comcast.net") ||
        (await isSeasonMember(serviceClient, user.id));

      // One-time "rate your report" prompt — only if this account has never answered it.
      const { data: reviewRow } = await serviceClient
        .from("review_prompts")
        .select("user_id")
        .eq("user_id", user.id)
        .maybeSingle();
      analysisData.showReviewPrompt = !reviewRow;

      // ── Milestone celebrations ──────────────────────────────────────────
      // Highest-value first; the client shows the first one this account
      // hasn't already seen and then burns it. Each carries exactly one ask.
      const { count: analyzedCount } = await serviceClient
        .from("videos")
        .select("id", { count: "exact", head: true })
        .eq("user_id", user.id)
        .eq("status", "analyzed");

      const totalAnalyses = analyzedCount ?? 1;
      const progression = analysisData.progression as
        | { isPersonalBest?: boolean; submissionNumber?: number; awardLevelChanged?: boolean; direction?: string; totalDelta?: number; baselineAwardLevel?: string }
        | null;
      const award = String(analysisData.awardLevel || "");
      const named = analysisData.dancerName !== "Dancer";
      const dancer = named ? analysisData.dancerName : "This routine";
      const milestones: Milestone[] = [];

      if (/diamond/i.test(award)) {
        milestones.push({
          key: "diamond_first",
          eyebrow: "Top of the board",
          title: "That's a Diamond",
          stat: `${analysisData.totalScore}/300`,
          body: "Only the cleanest routines land here.",
          ask: "share",
        });
      }

      if (progression?.awardLevelChanged && progression.direction === "up") {
        milestones.push({
          key: "award_level_up",
          eyebrow: "Level up",
          title: `${progression.baselineAwardLevel || "Last time"} → ${award}`,
          stat: progression.totalDelta ? `+${progression.totalDelta} pts` : undefined,
          body: "A whole award level up. That's the work showing.",
          ask: "share",
        });
      }

      if (progression?.isPersonalBest && (progression.submissionNumber ?? 1) > 1) {
        milestones.push({
          key: "personal_best",
          eyebrow: "Personal best",
          title: named ? `${dancer}'s highest score yet` : "The highest score yet",
          stat: `${analysisData.totalScore}/300`,
          body: "Every rep since the last run is in this number.",
          ask: "share",
        });
      }

      if (totalAnalyses >= 3) {
        milestones.push({
          key: "three_analyses",
          eyebrow: "Three routines in",
          title: "Now there's a season to look at",
          body: "Three scores show a direction, and that's what a coach watches.",
          ask: "refer",
        });
      }

      if (totalAnalyses === 1) {
        milestones.push({
          key: "first_report",
          eyebrow: "Your first report",
          title: "Three judges just scored your routine",
          body: "What's the one thing in here you didn't expect?",
          ask: "feedback",
        });
      }

      // Drop the ones this account has already celebrated.
      const { data: seenRows } = milestones.length
        ? await serviceClient
            .from("milestone_events")
            .select("milestone_key")
            .eq("user_id", user.id)
            .in("milestone_key", milestones.map((m) => m.key))
        : { data: [] as { milestone_key: string }[] };

      const seen = new Set((seenRows ?? []).map((r) => r.milestone_key));
      const unseen = milestones.filter((m) => !seen.has(m.key));

      analysisData.milestones = unseen;
      // One popup per report. A celebration outranks the star prompt — the
      // review ask will still be waiting on the next report, it never expires.
      if (unseen.length) analysisData.showReviewPrompt = false;

      // A locked sample has exactly one ask on it: unlock. No popups over it.
      if (locked) {
        analysisData.showReviewPrompt = false;
        analysisData.milestones = [];
      }
    } else {
      analysisData = generateFallbackAnalysis(id);
    }
  } else {
    analysisData = generateFallbackAnalysis(id);
  }

  return <AnalysisReport analysis={analysisData} />;
}
