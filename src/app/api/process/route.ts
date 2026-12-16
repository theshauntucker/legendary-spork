import { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { isInternalRequest, escapeHtml } from "@/lib/internal-auth";
import { useCredit, isSampleRun, clearSamplePending } from "@/lib/credits";
import { STYLE_CRITERIA, ENTRY_TYPE_CRITERIA, getCompetitionContext } from "@/lib/dance-criteria";
import { notifyAnalysisComplete, notifyAnalysisError, sendReportReadyEmail } from "@/lib/notifications";
import {
  loadDancerHistory,
  resolveDancerId,
  buildHistoryPrompt,
  computeProgression,
  reconcileScore,
  buildRegradeNote,
  SAME_ROUTINE_DROP_TOLERANCE,
  UNEXPLAINED_GAIN_TOLERANCE,
  type DancerHistory,
  alignScoresToVerdict,
} from "@/lib/progression";
import {
  SCORING_ENGINE,
  buildCriteria,
  rubricPromptBlock,
  rubricSchemaHint,
  applyRubricScores,
} from "@/lib/scoring/rubric";
import { createHash } from "crypto";
import { SCORING_MODELS } from "@/lib/scoring/models";
import { PROCESS_CLAIM_TTL_MS } from "@/lib/background";

export const maxDuration = 300; // 5 min max for AI analysis

// The model order lives in src/lib/scoring/models.ts (shared with the daily summary).
const SCORING_MODEL = SCORING_MODELS[0];

/** SHA-256 of the one-off token that may trigger a shadow (test-only) scoring run. */
const SHADOW_TOKEN_SHA256 = "0e225af1a63e26a923df3de393b91433df21e80291d3537ede08f32fec474b01";

/**
 * Cheer calibration — added Sep 20 2026.
 *
 * Every cheer report so far landed 271–282 ("High Gold", "competition-ready"),
 * and the first family to send back a real sheet reported 195/196 on a
 * routine we called upper-middle of its division. The dance guidance above
 * deliberately pushes competent work UP to High Gold; that is wrong for cheer,
 * where real scoresheets pay for DIFFICULTY and take DEDUCTIONS that still
 * frames usually cannot see. For cheer this block overrides that push.
 */
const CHEER_CALIBRATION = `
━━ CHEER — HOW TO RATE THIS ROUTINE ━━
Cheer is not judged like a dance competition. Real cheer scoresheets pay heavily
for DIFFICULTY (skill level of stunts, pyramids, tumbling and jumps, and how many
athletes perform them) and then subtract DEDUCTIONS for falls, bobbles, drops,
touch-downs, and timing breaks. Clean execution of basic skills does NOT earn a
high rating.

1. Still frames miss most cheer deductions — a bobble, a dropped flyer or a
   touch-down happens between frames. If you cannot see a landing, a cradle, or a
   tumbling pass complete, give NO credit for it: rate that criterion on what is
   verifiably shown (usually 2, never above 3) and say plainly in the evidence
   and the feedback what you could not verify.
2. Rate Difficulty (TD) against the division. Senior-division cheer is scored
   against advanced skills: extended stunts with transitions, twisting
   dismounts, multi-level pyramids, standing and running tumbling (layouts,
   fulls). A routine built on preps, elevators, basic pyramid builds and little
   or no visible tumbling is a 2 for Senior difficulty, however clean.
3. Never call a cheer routine "competition-ready" or "upper-middle of its
   division" unless the frames show division-level difficulty executed cleanly.
4. In improvementPriorities include at least one concrete difficulty
   progression (the next skill to add) and at least one about eliminating the
   deductions most likely to cost points.
`;


interface FrameData {
  timestamp: number;
  label: string;
  base64: string;
}

interface PreprocessingMetadata {
  frameCount: number;
  duration: number;
  durationFormatted: string;
  resolution: string;
  frames: Array<{ timestamp: number; label: string; path: string }>;
  /** Set when the Anthropic call failed and the cron should keep retrying. */
  autoRetry?: { attempts: number; lastError: string; lastAt: string; queuedAt: string };
  /** ISO time a scoring run claimed this video. See PROCESS_CLAIM_TTL_MS. */
  processingClaim?: string;
}

/**
 * ONE SCORING RUN PER VIDEO.
 *
 * The waiting screen polls /api/videos/[id]/status, and that route re-fires
 * this one whenever a video has looked idle for 30 seconds. A scoring run takes
 * about two minutes, so every routine was being scored two to four times in
 * parallel (Dec 15 2026: three uploads, eight full runs). The duplicate-insert
 * guard further down kept the credits and the report correct, but each extra
 * run was a full paid model call thrown away.
 *
 * A run now stamps the video before it starts, in ONE conditional update:
 * the stamp only lands if the video is not finished and has no stamp younger
 * than PROCESS_CLAIM_TTL_MS. Two triggers arriving together cannot both pass,
 * and a late trigger cannot flip a finished report back to "processing".
 * The stamp expires on its own (a run that died cannot block the video for
 * long) and every path that ends a run writes the metadata back without it.
 */


/** The stored metadata minus the in-progress stamp. */
function withoutClaim(stored: PreprocessingMetadata): PreprocessingMetadata {
  const copy: PreprocessingMetadata = { ...stored };
  delete copy.processingClaim;
  return copy;
}

/**
 * Anthropic failures that are NOT our bug and WILL clear on their own once
 * someone acts (billing) or the API recovers (overload/rate-limit/timeout).
 * For these we queue the video for automatic retry instead of stranding the
 * customer on a red error screen.
 */
function classifyAiError(msg: string): { retryable: boolean; diagnosis: string } {
  if (/credit balance|billing|purchase credits/i.test(msg)) {
    return {
      retryable: true,
      diagnosis:
        "ANTHROPIC ACCOUNT IS OUT OF CREDITS. Add funds at console.anthropic.com → Plans & Billing (turn on auto-reload). The video is queued and will retry automatically every 10 minutes for 24 hours — nothing else to do once credits are added.",
    };
  }
  if (/overloaded|529|rate.?limit|429|timeout|timed out|ECONNRESET|fetch failed|500|502|503|504/i.test(msg)) {
    return {
      retryable: true,
      diagnosis:
        "Transient Anthropic error (overload / rate limit / network). Queued for automatic retry every 10 minutes — no action needed unless it keeps failing.",
    };
  }
  if (/401|403|authentication|invalid x-api-key|api key/i.test(msg)) {
    return { retryable: true, diagnosis: "ANTHROPIC_API_KEY rejected. Check the key in Vercel env vars. Queued for retry so it resumes as soon as the key is fixed." };
  }
  if (/Invalid analysis structure|Could not parse JSON|Empty response/i.test(msg)) {
    return { retryable: true, diagnosis: "The judge returned an incomplete sheet. Queued for automatic retry every 10 minutes — no action needed unless it keeps failing." };
  }
  if (/model|not found|404/i.test(msg)) {
    return { retryable: true, diagnosis: `Model "${SCORING_MODEL}" rejected. Check SCORING_MODEL in Vercel. Queued for retry so it resumes once fixed.` };
  }
  return { retryable: false, diagnosis: "Unrecognized failure — check Vercel logs for /api/process." };
}

export async function POST(request: NextRequest) {
  // SECURITY: this route burns a paid credit and spends Anthropic money on
  // every call. It is invoked only server-to-server (/api/analyze,
  // /api/videos/[id]/retry, /api/videos/[id]/status), so it requires the
  // internal shared secret. Before this gate it accepted {videoId, userId}
  // from anyone on the internet.
  if (!isInternalRequest(request)) {
    console.warn("Rejected unauthenticated /api/process call");
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const body = await request.json().catch(() => ({}));
  return runProcess({
    videoId: body.videoId,
    userId: body.userId,
    parentVideoId: body.parentVideoId || null,
    shadow: body.shadow === true,
  });
}

/**
 * SHADOW RUN — test-only. Re-scores a video whose frames are still stored and
 * writes the result to scoring_shadow_runs. It never touches the customer's
 * report, credits, video status or inbox. Used to prove a scoring change on
 * real routines before (and after) it goes live.
 *
 *   GET /api/process?shadow=<videoId>&t=<token>
 */
export async function GET(request: NextRequest) {
  const url = new URL(request.url);
  const shadowVideoId = url.searchParams.get("shadow");
  const token = url.searchParams.get("t") || "";
  const tokenOk =
    token.length >= 32 && createHash("sha256").update(token).digest("hex") === SHADOW_TOKEN_SHA256;
  if (!shadowVideoId || !tokenOk) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const serviceClient = await createServiceClient();
  const { data: v } = await serviceClient.from("videos").select("user_id").eq("id", shadowVideoId).maybeSingle();
  if (!v?.user_id) return NextResponse.json({ error: "Video not found" }, { status: 404 });
  return runProcess({ videoId: shadowVideoId, userId: v.user_id, parentVideoId: null, shadow: true });
}

async function runProcess(args: {
  videoId?: string;
  userId?: string;
  parentVideoId: string | null;
  shadow: boolean;
}) {
  let videoId: string | undefined;
  let userId: string | undefined;
  const shadow = args.shadow;

  try {
    videoId = args.videoId;
    userId = args.userId;
    const parentVideoId: string | null = args.parentVideoId;

    if (!videoId || !userId) {
      return NextResponse.json({ error: "Missing videoId or userId" }, { status: 400 });
    }

    const serviceClient = await createServiceClient();

    // Idempotency: if analysis already exists for this video, return early
    const { data: existingAnalysis } = await serviceClient
      .from("analyses")
      .select("id")
      .eq("video_id", videoId)
      .maybeSingle();

    if (existingAnalysis && !shadow) {
      // The report exists. Make sure the video row says so: a retry that
      // flipped the status back to "processing" used to leave a finished
      // report hidden behind a spinner for good (one customer, Oct 2 2026).
      // Only rows that are out of step are touched, so a healthy video's
      // updated_at (the 24-hour frame-deletion clock) is left alone.
      try {
        await serviceClient
          .from("videos")
          .update({ status: "analyzed", analysis_id: existingAnalysis.id, updated_at: new Date().toISOString() })
          .eq("id", videoId)
          .neq("status", "analyzed");
      } catch (repairErr) {
        console.warn("Could not re-sync video status with its report:", repairErr);
      }
      return NextResponse.json({ success: true, analysisId: existingAnalysis.id });
    }

    // Load video record with all metadata from DB
    const { data: video, error: videoError } = await serviceClient
      .from("videos")
      .select("*")
      .eq("id", videoId)
      .single();

    if (videoError || !video) {
      console.error("Video not found:", videoError);
      return NextResponse.json({ error: "Video not found" }, { status: 404 });
    }

    // `meta` never carries the in-progress stamp, so every later write that
    // spreads it (success, failure, retry queue) releases the stamp for free.
    const storedMeta = video.preprocessing_metadata as PreprocessingMetadata | null;
    const meta: PreprocessingMetadata | null = storedMeta ? withoutClaim(storedMeta) : null;
    if (!meta?.frames || meta.frames.length === 0) {
      console.error("No frames in preprocessing_metadata for video:", videoId);
      if (shadow) return NextResponse.json({ error: "No frames available (shadow)" }, { status: 400 });
      await markVideoError(serviceClient, videoId);
      return NextResponse.json({ error: "No frames available" }, { status: 400 });
    }

    // ── One run at a time (see PROCESS_CLAIM_TTL_MS) ──────────────────────────
    if (!shadow) {
      const nowMs = Date.now();
      const claimIso = new Date(nowMs).toISOString();
      const staleBefore = new Date(nowMs - PROCESS_CLAIM_TTL_MS).toISOString();
      const { data: claimed, error: claimErr } = await serviceClient
        .from("videos")
        .update({
          status: "processing",
          preprocessing_metadata: { ...meta, processingClaim: claimIso },
          updated_at: claimIso,
        })
        .eq("id", videoId)
        .neq("status", "analyzed")
        .or(
          `preprocessing_metadata->>processingClaim.is.null,preprocessing_metadata->>processingClaim.lt."${staleBefore}"`
        )
        .select("id");
      if (claimErr) {
        // A failed stamp must never stop a paying customer's report: carry on.
        console.warn(`[process] could not stamp video ${videoId} as in progress:`, claimErr);
      } else if (!claimed || claimed.length === 0) {
        console.log(`[process] video ${videoId} is already being scored or is finished — duplicate trigger ignored.`);
        return NextResponse.json({ success: true, inProgress: true }, { status: 202 });
      }
    }

    // ── Season tracking: resolve this dancer, then load their full history ──────
    // This runs on EVERY upload, not just explicit re-submissions. Previously
    // progression context only loaded when a parent clicked "Submit Improved
    // Routine", which meant ~95% of analyses were scored with no memory of the
    // dancer at all. Season tracking is only valuable if it is always on.
    let dancerId: string | null = video.dancer_id ?? null;
    if (!dancerId && !shadow) {
      dancerId = await resolveDancerId(serviceClient, {
        userId,
        dancerName: video.dancer_name,
        studioName: video.studio_name,
        ageGroup: video.age_group,
        style: video.style,
      });
      if (dancerId) {
        try {
          await serviceClient.from("videos").update({ dancer_id: dancerId }).eq("id", videoId);
        } catch (linkErr) {
          console.warn("Could not link dancer_id on video:", linkErr);
        }
      }
    }

    const loadedHistory: DancerHistory | null = await loadDancerHistory(serviceClient, {
      userId,
      dancerId,
      dancerName: video.dancer_name,
      routineName: video.routine_name || "",
      excludeVideoId: videoId,
    });

    // ── ENGINE CHANGE: never compare across scoring engines ───────────────────
    // Reports before Dec 2026 were scored by the old engine, whose numbers
    // bunched at 270-271. Measuring a new report against one of those would show
    // a "gain" or "drop" that is only the engine changing — exactly the kind of
    // manufactured delta the Season Tracker must never show. So a baseline from
    // the old engine is not used: this report becomes the dancer's new baseline
    // and every later one is compared against it.
    let history: DancerHistory | null = loadedHistory;
    if (loadedHistory?.baseline) {
      let baselineEngine: string | null = null;
      try {
        const { data: baseRow } = await serviceClient
          .from("analyses")
          .select("score_integrity")
          .eq("id", loadedHistory.baseline.analysisId)
          .maybeSingle();
        baselineEngine = (baseRow?.score_integrity as { engine?: string } | null)?.engine ?? null;
      } catch (engineErr) {
        console.warn("Could not read baseline scoring engine:", engineErr);
      }
      if (baselineEngine !== SCORING_ENGINE) {
        console.log(
          `Season baseline ${loadedHistory.baseline.analysisId} was scored by ${baselineEngine ?? "the previous engine"} — re-baselining under ${SCORING_ENGINE}.`
        );
        history = null;
      }
    }

    if (history) {
      console.log(
        `Season context loaded: submission #${history.submissionNumber}, baseline ${history.baseline?.totalScore}/300 (${history.baselineIsSameRoutine ? "same routine" : "different routine"})`
      );
    }

    // Download frames from Supabase storage
    const frames = await downloadFramesFromStorage(serviceClient, meta.frames);

    if (frames.length === 0) {
      console.error("All frame downloads failed for video:", videoId);
      if (shadow) return NextResponse.json({ error: "Failed to download frames (shadow)" }, { status: 500 });
      await markVideoError(serviceClient, videoId);
      return NextResponse.json({ error: "Failed to download frames" }, { status: 500 });
    }

    // Build routine metadata from DB record
    const routineMetadata = {
      routineName: video.routine_name || "Untitled",
      dancerName: video.dancer_name || undefined,
      studioName: video.studio_name || undefined,
      ageGroup: video.age_group || "Senior (15-19)",
      style: video.style || "Contemporary",
      entryType: video.entry_type || "Solo",
      duration: meta.duration,
      resolution: meta.resolution || "unknown",
      originalFilename: video.filename || "video",
      originalFileSize: video.file_size || 0,
    };

    const durationStr = meta.durationFormatted || formatDuration(meta.duration);

    // Run the AI analysis (progression-aware when the dancer has a season history)
    // eslint-disable-next-line prefer-const
    let { analysis, usedAI, aiError } = await analyzeWithClaude(frames, routineMetadata, durationStr, history);

    // ── NEVER SELL A SIMULATED REPORT ─────────────────────────────────────────
    // analyzeWithClaude() falls back to generateSimulatedAnalysis() whenever the
    // Anthropic call fails — a bad model ID, an expired key, an outage. That
    // fallback used to be saved and charged for like a real judge sheet, which
    // means a silent config mistake would ship invented scores to a paying
    // parent and they'd never know. A simulated result is a FAILED run: mark it
    // an error, keep the credit, and page the admin. Fail loud, not fake.
    if (!usedAI && shadow) {
      await serviceClient.from("scoring_shadow_runs").insert({
        video_id: videoId, engine: SCORING_ENGINE, ok: false, error: (aiError || "unknown").slice(0, 500),
      });
      return NextResponse.json({ shadow: true, ok: false, error: aiError }, { status: 502 });
    }
    if (!usedAI) {
      const errMsg = aiError || "unknown";
      const { retryable, diagnosis } = classifyAiError(errMsg);
      const prev = meta.autoRetry;
      const attempts = (prev?.attempts ?? 0) + 1;
      const nowIso = new Date().toISOString();

      console.error(
        `Analysis fell back to SIMULATED for video ${videoId} (attempt ${attempts}) — Anthropic call failed: ${errMsg}. Not charging a credit.`
      );

      let customerEmail = "unknown";
      try {
        const { data: u } = await serviceClient.auth.admin.getUserById(userId);
        customerEmail = u?.user?.email ?? "unknown";
      } catch {}

      // Queue for the retry cron (only retryable failures; cap at 24h of tries).
      const MAX_ATTEMPTS = 144;
      const queue = retryable && attempts < MAX_ATTEMPTS;
      const nextMeta: PreprocessingMetadata = {
        ...meta,
        autoRetry: queue
          ? { attempts, lastError: errMsg.slice(0, 300), lastAt: nowIso, queuedAt: prev?.queuedAt ?? nowIso }
          : undefined,
      };
      await serviceClient
        .from("videos")
        .update({ status: "error", preprocessing_metadata: nextMeta, updated_at: nowIso })
        .eq("id", videoId);

      // Page the founder on the first failure, then every 6th retry (≈ hourly),
      // and when we finally give up — not 144 times.
      const shouldAlert = attempts === 1 || attempts % 6 === 0 || !queue;
      if (shouldAlert) {
        // Awaited: this email is how the founder learns scoring is down.
        await notifyAnalysisError(
          customerEmail,
          `${diagnosis}<br><br><code style="font-size:12px;color:#6b7280">${escapeHtml(errMsg.slice(0, 400))}</code>`,
          `videoId: ${videoId} · routine "${escapeHtml(String(video.routine_name ?? ""))}" · attempt ${attempts}${queue ? " · auto-retry queued" : " · GAVE UP — needs manual retry"}`
        ).catch(() => {});
      }
      return NextResponse.json({ error: "Analysis engine unavailable", queued: queue }, { status: 503 });
    }

    // ── SCORE INTEGRITY ────────────────────────────────────────────────────────
    // The total is DERIVED from the judge sheet, never taken on faith from the
    // model. This is what previously shipped "90/300" reports to paying
    // customers: the model returned a single judge's 100-point total instead of
    // the 3-judge 300-point total. A parent can add up the judge sheet
    // themselves — the headline number has to match it, every time.
    //
    // There is deliberately NO score boost here. Re-submissions are scored on
    // exactly the same standard as first submissions. If a dancer improved, the
    // number goes up because the dancing got better. That is the entire value of
    // the Season Tracker — a manufactured gain is worth nothing to a parent who
    // is about to compare it against a real competition sheet.
    // ── VERDICT ALIGNMENT: the words and the numbers must agree ──────────────
    // The judge declares a tier per category (and up/same/down vs the last run of
    // the same routine, with evidence). The sheet is then made to honour those
    // declarations — a category the judge called "High Gold" can't sit in the
    // Gold band, and a named improvement moves its category. Logged in
    // score_integrity.verdictAlignment. See alignScoresToVerdict().
    const verdictAlignment = usedAI ? alignScoresToVerdict(analysis, history) : null;

    {
      const reconciled = reconcileScore(analysis);
      if (verdictAlignment) reconciled.integrity.verdictAlignment = verdictAlignment;
      if (reconciled.integrity?.correctedMismatch) {
        console.warn(
          `Score integrity: model reported ${reconciled.integrity.reportedTotal}, judge sheet derives ${reconciled.totalScore}. Using derived.`
        );
      }
      analysis.totalScore = reconciled.totalScore;
      analysis.awardLevel = reconciled.awardLevel;
      analysis.scoreIntegrity = { ...reconciled.integrity, ...(analysis.scoringMeta ?? {}) };
      if (analysis.competitionComparison) {
        analysis.competitionComparison.yourScore = reconciled.totalScore;
      }
    }

    // ── SECOND LOOK: catch a sheet that contradicts itself ────────────────────
    // We sample at most 20 frames of a routine, so two passes over the SAME
    // video never see identical evidence. That noise used to reach the parent
    // as a verdict: one dancer's re-submission of the same routine came back 14
    // points lower with nothing named as having slipped. The number said she got
    // meaningfully worse; the report could not say how.
    //
    // This does NOT adjust the score. It detects the contradiction — the sheet
    // moved but the judge listed no reason — and sends it back for one re-grade
    // with the baseline sheet attached. The judge may return the same number
    // with a real explanation, and we keep it. Checked in BOTH directions so
    // this can never become a one-way thumb on the scale.
    if (usedAI && history?.baseline && history.baselineIsSameRoutine) {
      const baselineScore = Number(history.baseline.totalScore);
      const currentScore = Number(analysis.totalScore);
      const delta = baselineScore - currentScore; // positive = dropped

      const named = (field: string): number => {
        const arr = analysis?.seasonReport?.[field];
        return Array.isArray(arr)
          ? arr.filter((x: unknown) => String(x ?? "").trim().length > 0).length
          : 0;
      };

      const unexplainedDrop = delta > SAME_ROUTINE_DROP_TOLERANCE && named("whatSlipped") === 0;
      const unexplainedGain = -delta > UNEXPLAINED_GAIN_TOLERANCE && named("whatImproved") === 0;

      if (unexplainedDrop || unexplainedGain) {
        const direction = unexplainedDrop ? "drop" : "gain";
        console.warn(
          `[second-look] same routine "${history.baseline.routineName}" moved ${baselineScore} → ${currentScore} ` +
          `(${delta > 0 ? "-" : "+"}${Math.abs(delta)}) with nothing named as ${direction === "drop" ? "slipped" : "improved"}. Re-grading once.`
        );
        try {
          const note = buildRegradeNote(history, analysis, delta, direction);
          const second = await analyzeWithClaude(frames, routineMetadata, durationStr, history, note);

          if (second.usedAI && second.analysis && Array.isArray(second.analysis.judgeScores)) {
            const va2 = alignScoresToVerdict(second.analysis, history);
            const r2 = reconcileScore(second.analysis);
            r2.integrity.verdictAlignment = va2;
            second.analysis.totalScore = r2.totalScore;
            second.analysis.awardLevel = r2.awardLevel;
            second.analysis.scoreIntegrity = {
              ...r2.integrity,
              ...(second.analysis.scoringMeta ?? {}),
              secondLook: {
                applied: true,
                reason: direction === "drop" ? "unexplained drop" : "unexplained gain",
                firstPassTotal: currentScore,
                baselineTotal: baselineScore,
                finalTotal: r2.totalScore,
              },
            };
            if (second.analysis.competitionComparison) {
              second.analysis.competitionComparison.yourScore = r2.totalScore;
            }
            console.log(
              `[second-look] re-graded ${currentScore} → ${r2.totalScore} (baseline ${baselineScore}).`
            );
            analysis = second.analysis;
          } else {
            console.warn("[second-look] re-grade did not return a usable sheet — keeping first pass.");
          }
        } catch (err) {
          // A failed second look must never cost the customer their report.
          console.error("[second-look] re-grade failed, keeping first pass:", err);
        }
      }
    }
    // ─────────────────────────────────────────────────────────────────────────

    // ── PROGRESSION: measure, don't manufacture ───────────────────────────────
    const progression = computeProgression(analysis, history);
    if (progression.isTracked) {
      console.log(
        `Progression: ${progression.baselineScore} → ${progression.currentScore} (${progression.totalDelta >= 0 ? "+" : ""}${progression.totalDelta}), submission #${progression.submissionNumber}`
      );
    }
    // ─────────────────────────────────────────────────────────────────────────

    // ── SHADOW RUN: record the result and stop. Nothing customer-facing below
    // this line runs — no status change, no saved report, no credit, no email.
    if (shadow) {
      const shadowRow = {
        video_id: videoId,
        engine: SCORING_ENGINE,
        model: analysis?.scoringMeta?.model ?? null,
        ok: true,
        total_score: analysis.totalScore,
        award_level: analysis.awardLevel,
        detail: {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          sheet: (analysis.judgeScores ?? []).map((c: any) => ({ category: c.category, judges: c.judges, avg: c.avg, feedback: c.feedback })),
          integrity: analysis.scoreIntegrity ?? null,
          trackedAgainst: progression.isTracked ? progression.baselineScore : null,
          timelineNotes: Array.isArray(analysis.timelineNotes) ? analysis.timelineNotes.length : 0,
          priorities: Array.isArray(analysis.improvementPriorities) ? analysis.improvementPriorities.length : 0,
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          feedbackChars: (analysis.judgeScores ?? []).map((c: any) => String(c.feedback ?? "").length),
        },
      };
      const { error: shadowErr } = await serviceClient.from("scoring_shadow_runs").insert(shadowRow);
      if (shadowErr) console.error("Shadow insert failed:", shadowErr);
      return NextResponse.json({ shadow: true, ok: true, totalScore: analysis.totalScore, awardLevel: analysis.awardLevel });
    }

    // ── P-PRE-1: Once Claude Vision returns a valid score, flip video status
    // to "analyzed" as the FIRST post-analysis DB write. Downstream failures
    // (analysis insert, credit deduction, email) are each wrapped so they
    // cannot cascade into markVideoError() and falsely mark a successfully
    // analyzed routine as an error.
    // A score below 200/300 is not a low score — it means the judge could not
    // evaluate the footage as a dance routine at all (wrong video, a band, a
    // black screen). Shipping "0/300" as a real report and charging a credit for
    // it is worse than failing. Fail cleanly instead, so the credit is kept.
    const hasValidScore =
      typeof analysis?.totalScore === "number" && analysis.totalScore >= 200 && analysis.totalScore <= 300;
    if (!hasValidScore) {
      console.error(`Unusable analysis (score ${analysis?.totalScore}) for video ${videoId} — not charging a credit`);
      await markVideoError(serviceClient, videoId);
      return NextResponse.json({ error: "Analysis returned invalid score" }, { status: 500 });
    }

    try {
      await serviceClient
        .from("videos")
        .update({
          status: "analyzed",
          preprocessing_metadata: {
            ...meta,
            analyzedAt: new Date().toISOString(),
            analyzedWithAI: usedAI,
          },
          updated_at: new Date().toISOString(),
        })
        .eq("id", videoId);
    } catch (statusErr) {
      console.error("Failed to flip status to analyzed (continuing):", statusErr);
    }

    // Free sample report? (a new account's first run, before any purchase).
    // Scored exactly like a paid run — only what the report page shows differs.
    let sampleEmail: string | undefined;
    try {
      sampleEmail = (await serviceClient.auth.admin.getUserById(userId)).data.user?.email || undefined;
    } catch { /* email only matters for the admin check */ }
    const isSample = usedAI ? await isSampleRun(serviceClient, userId, sampleEmail) : false;

    // Save analysis to database — isolated so insert failure doesn't flip status
    let analysisId: string | null = null;
    try {
      const { data: analysisRecord, error: analysisError } = await serviceClient
        .from("analyses")
        .insert({
          video_id: videoId,
          user_id: userId,
          total_score: analysis.totalScore,
          award_level: analysis.awardLevel,
          judge_scores: analysis.judgeScores,
          timeline_notes: analysis.timelineNotes,
          improvement_priorities: analysis.improvementPriorities,
          competition_comparison: analysis.competitionComparison,
          progression: progression.isTracked
            ? { ...progression, seasonReport: analysis.seasonReport ?? null }
            : null,
          score_integrity: analysis.scoreIntegrity ?? null,
          is_sample: isSample,
        })
        .select("id")
        .single();

      if (analysisError || !analysisRecord) {
        throw analysisError || new Error("Empty analysis insert result");
      }
      analysisId = analysisRecord.id;
    } catch (analysisErr) {
      // A 23505 here means a concurrent run already wrote THIS video's analysis.
      // That is the duplicate-processing race: two invocations both pass the
      // idempotency check at the top, both call Claude, one wins the insert.
      // The loser must NOT charge a credit — that is exactly how a customer got
      // billed 3 credits for 1 report (Aug 20, 2026). Treat it as "already
      // done": reuse the winner's analysis id and skip the deduction below.
      const code = (analysisErr as { code?: string } | null)?.code;
      if (code === "23505") {
        console.warn(
          `Duplicate analysis insert for video ${videoId} — another run already saved it. Not charging a second credit.`
        );
        const { data: winner } = await serviceClient
          .from("analyses")
          .select("id")
          .eq("video_id", videoId)
          .maybeSingle();
        return NextResponse.json({ success: true, analysisId: winner?.id ?? null, duplicate: true });
      }
      console.error("Analysis insert failed (video still marked analyzed):", analysisErr);
    }

    // Link analysis_id onto video — isolated
    if (analysisId) {
      try {
        await serviceClient
          .from("videos")
          .update({ analysis_id: analysisId, updated_at: new Date().toISOString() })
          .eq("id", videoId);
      } catch (linkErr) {
        console.error("Failed to link analysis_id on video:", linkErr);
      }
    }

    // Deduct credit — ONLY if a report actually landed in the database.
    // Previously this ran unconditionally, so a failed insert still billed the
    // customer for a report they never received. A credit is payment for a
    // saved, viewable analysis; no analysisId means no product was delivered.
    if (analysisId) {
      try {
        await useCredit(serviceClient, userId);
      } catch (creditErr) {
        console.error("Failed to deduct credit (analysis still saved):", creditErr);
      }
      // The first run is done — whatever it was, the sample credit is spent.
      await clearSamplePending(serviceClient, userId);
    } else {
      console.error(
        `No analysis row saved for video ${videoId} — deliberately NOT charging a credit.`
      );
    }

    // Notify admin + customer — isolated
    try {
      const userEmail = video.user_id
        ? (await serviceClient.auth.admin.getUserById(userId)).data.user?.email || "unknown"
        : "unknown";
      await notifyAnalysisComplete(
        userEmail,
        video.routine_name || "Untitled",
        video.style || "Unknown",
        analysis.totalScore,
        analysis.awardLevel
      );

      // The payoff email — send the CUSTOMER their report the moment it's done.
      if (userEmail !== "unknown" && analysisId) {
        await sendReportReadyEmail(userEmail, {
          analysisId: videoId, // /analysis/[id] routes by VIDEO id
          dancerName: video.dancer_name || null,
          routineName: video.routine_name || "Untitled",
          style: video.style || null,
          totalScore: analysis.totalScore,
          awardLevel: analysis.awardLevel,
          isSample,
          noteCount: Array.isArray(analysis.timelineNotes) ? analysis.timelineNotes.length : 0,
          fixCount: Array.isArray(analysis.improvementPriorities) ? analysis.improvementPriorities.length : 0,
          // A sample email never gives away the #1 fix — that is what unlocks.
          nextFocus: isSample
            ? null
            : analysis.seasonReport?.nextFocus ||
              analysis.improvementPriorities?.[0]?.item ||
              null,
          progression: progression.isTracked
            ? {
                totalDelta: progression.totalDelta,
                baselineScore: progression.baselineScore,
                submissionNumber: progression.submissionNumber,
                isPersonalBest: progression.isPersonalBest,
              }
            : null,
        });
        // Log the send so crons and support can see the customer was told.
        await serviceClient
          .from("user_email_sends")
          .insert({ user_id: userId, email_kind: "report_ready" })
          .then(() => {}, () => {});
      }
    } catch (notifyErr) {
      console.error("Notify failed:", notifyErr);
    }

    return NextResponse.json({ success: true, analysisId });
  } catch (err) {
    console.error("Process route error:", err);
    if (shadow) {
      return NextResponse.json({ shadow: true, ok: false, error: err instanceof Error ? err.message : String(err) }, { status: 500 });
    }

    // Only mark video as error if it hasn't already been flipped to analyzed.
    // Prevents the outer catch from clobbering a successful run when a
    // post-analysis step (unrelated to actual analysis) throws late.
    // The customer's screen comes first: update the video, then email the founder.
    if (videoId) {
      try {
        const serviceClient = await createServiceClient();
        const { data: current } = await serviceClient
          .from("videos")
          .select("status")
          .eq("id", videoId)
          .maybeSingle();
        if (current?.status !== "analyzed") {
          await markVideoError(serviceClient, videoId);
        }
      } catch (updateErr) {
        console.error("Failed to check/mark video as error:", updateErr);
      }
    }

    await notifyAnalysisError(
      "unknown",
      err instanceof Error ? err.message : String(err),
      `videoId: ${videoId}`
    ).catch(() => {});

    return NextResponse.json({ error: "Processing failed" }, { status: 500 });
  }
}

async function markVideoError(
  serviceClient: Awaited<ReturnType<typeof createServiceClient>>,
  videoId: string
) {
  // Release the in-progress stamp with the error, so "Retry Analysis" works
  // the moment the customer taps it instead of waiting for the stamp to expire.
  let cleaned: Record<string, unknown> | null = null;
  try {
    const { data } = await serviceClient
      .from("videos")
      .select("preprocessing_metadata")
      .eq("id", videoId)
      .maybeSingle();
    const current = data?.preprocessing_metadata as Record<string, unknown> | null | undefined;
    if (current && "processingClaim" in current) {
      const { processingClaim: _released, ...rest } = current;
      void _released;
      cleaned = rest;
    }
  } catch {
    /* status still gets written below */
  }
  await serviceClient
    .from("videos")
    .update({
      status: "error",
      ...(cleaned ? { preprocessing_metadata: cleaned } : {}),
      updated_at: new Date().toISOString(),
    })
    .eq("id", videoId);
}

async function downloadFramesFromStorage(
  serviceClient: Awaited<ReturnType<typeof createServiceClient>>,
  storedFrames: Array<{ timestamp: number; label: string; path: string }>
): Promise<FrameData[]> {
  const frames: FrameData[] = [];

  const batchSize = 5;
  for (let i = 0; i < storedFrames.length; i += batchSize) {
    const batch = storedFrames.slice(i, i + batchSize);
    const results = await Promise.allSettled(
      batch.map(async (frame) => {
        const { data, error } = await serviceClient.storage
          .from("videos")
          .download(frame.path);

        if (error || !data) {
          console.warn(`Failed to download frame ${frame.path}:`, error);
          return null;
        }

        const buffer = Buffer.from(await data.arrayBuffer());
        return {
          timestamp: frame.timestamp,
          label: frame.label,
          base64: buffer.toString("base64"),
        };
      })
    );

    for (const result of results) {
      if (result.status === "fulfilled" && result.value) {
        frames.push(result.value);
      }
    }
  }

  return frames;
}

function formatDuration(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
}

/**
 * One retry when the judge returns a sheet we cannot use (missing ratings, no
 * feedback for a category, unparseable JSON). A second attempt almost always
 * comes back whole, and the customer never sees the first one.
 */
async function analyzeWithClaude(
  ...args: Parameters<typeof analyzeWithClaudeOnce>
): ReturnType<typeof analyzeWithClaudeOnce> {
  const first = await analyzeWithClaudeOnce(...args);
  if (first.usedAI || !/Invalid analysis structure|Could not parse JSON|Empty response/i.test(first.aiError || "")) {
    return first;
  }
  console.warn(`[scoring] unusable judge sheet (${first.aiError}) — asking once more.`);
  return analyzeWithClaudeOnce(...args);
}

async function analyzeWithClaudeOnce(
  frames: FrameData[],
  metadata: {
    routineName: string;
    dancerName?: string;
    studioName?: string;
    ageGroup: string;
    style: string;
    entryType: string;
    duration: number;
    resolution: string;
    originalFilename: string;
    originalFileSize: number;
  },
  durationStr: string,
  history: DancerHistory | null = null,
  regradeNote: string | null = null
) {
  const apiKey = process.env.ANTHROPIC_API_KEY;

  if (!apiKey) {
    console.warn("ANTHROPIC_API_KEY not set — using simulated analysis");
    return { analysis: generateSimulatedAnalysis(frames, metadata, durationStr), usedAI: false, aiError: "ANTHROPIC_API_KEY not set" };
  }

  const maxFrames = 20;
  const selectedFrames =
    frames.length <= maxFrames ? frames : selectEvenlySpaced(frames, maxFrames);

  const content: Array<
    | { type: "text"; text: string }
    | { type: "image"; source: { type: "base64"; media_type: "image/jpeg"; data: string } }
  > = [];

  const styleCriteria = STYLE_CRITERIA[metadata.style] || STYLE_CRITERIA["Jazz"];
  const entryTypeCriteria = ENTRY_TYPE_CRITERIA[metadata.entryType] || ENTRY_TYPE_CRITERIA["Solo"];
  const competitionContext = getCompetitionContext(metadata.ageGroup, metadata.style, metadata.entryType);
  const isGroupEntry = entryTypeCriteria.additionalMetrics.length > 0;
  const criteria = buildCriteria(metadata.style, metadata.entryType);

  // ── Season history: same rubric, more context. Never a thumb on the scale. ──
  const routineHistorySection = history && history.baseline ? buildHistoryPrompt(history) : "";
  const parentContext = history?.baseline ?? null;

  content.push({
    type: "text",
    text: `You are an expert competitive dance judge specializing in ${metadata.style}.

STYLE CONTEXT:
${styleCriteria.styleDefinition}

For ${metadata.style} routines, judges specifically evaluate:
- Technique: ${styleCriteria.techniqueEmphasis.join(", ")}
- Performance: ${styleCriteria.performanceEmphasis.join(", ")}
- Choreography: ${styleCriteria.choreographyEmphasis.join(", ")}

Common deductions in ${metadata.style}: ${styleCriteria.commonDeductions.join("; ")}

Use this vocabulary in your feedback: ${styleCriteria.judgeVocabulary.join(", ")}

ROUTINE DETAILS:
- Routine Name: "[ROUTINE]"
- Performer: [PERFORMER]
- Studio: [STUDIO]
- Age Division: ${metadata.ageGroup}
- Style: ${metadata.style}
- Entry Type: ${metadata.entryType}
- Total Duration: ${durationStr}
${isGroupEntry ? `
ENTRY TYPE CONSIDERATIONS (${metadata.entryType}):
In addition to individual merit, evaluate:
${entryTypeCriteria.additionalMetrics.map((m) => `- ${m}`).join("\n")}
${entryTypeCriteria.scoringNotes}
` : `
ENTRY TYPE NOTE: ${entryTypeCriteria.scoringNotes}
`}
${routineHistorySection}${routineHistorySection ? `
NOTE ON NUMBERS: you no longer set any numbers yourself. Wherever the history
instructions above say to raise, hold or lower a category, do that by rating
today's frames honestly in the rubric and by filling in "vsLast" truthfully.
Skip the "final check" arithmetic — the sheet is computed from your ratings.
` : ""}
You will be shown ${selectedFrames.length} frames extracted from this routine at specific timestamps. Analyze each frame carefully for:
- Technique: ${styleCriteria.techniqueEmphasis.slice(0, 3).join(", ")}
- Performance quality: ${styleCriteria.performanceEmphasis.slice(0, 3).join(", ")}
- Choreography: ${styleCriteria.choreographyEmphasis.slice(0, 3).join(", ")}
- Overall polish and competition readiness

IMPORTANT: Only reference timestamps that correspond to the actual frames shown. The video is ${durationStr} long — do NOT reference times beyond this duration.

Here are the frames:`,
  });

  for (const frame of selectedFrames) {
    content.push({
      type: "text",
      text: `\n--- Frame at ${frame.label} (${frame.timestamp.toFixed(1)}s) ---`,
    });
    content.push({
      type: "image",
      source: {
        type: "base64",
        media_type: "image/jpeg",
        data: frame.base64,
      },
    });
  }

  content.push({
    type: "text",
    text: `
Now provide your complete analysis as a JSON object with EXACTLY this structure. Be specific and accurate — reference only what you actually see in the frames. Use the REAL timestamps from the frames shown above.

{
  ${rubricSchemaHint(criteria)},${parentContext?.sameRoutine ? `
  "verdict": {
    "vsLast": {
      "Technique": { "direction": "<up|same|down>", "evidence": "<timestamp + what you see that is better/worse than last time, or 'no visible change'>" },
      "Performance": { "direction": "<up|same|down>", "evidence": "<...>" },
      "Choreography": { "direction": "<up|same|down>", "evidence": "<...>" },
      "Overall Impression": { "direction": "<up|same|down>", "evidence": "<...>" }
    }
  },` : ""}
  "judgeScores": [
    {
      "category": "Technique",
      "feedback": "<4-6 sentences about what you specifically observe in the technique — reference specific frames/moments, name exact body positions, and compare to competition standards${parentContext ? ". Also compare to their previous submission and note what has improved." : ""}>",
      "styleNotes": "<2-3 sentences of ${metadata.style}-specific technique observations using proper style vocabulary>"
    },
    {
      "category": "Performance",
      "feedback": "<4-6 sentences about performance quality — discuss energy arc, facial expression, stage presence${parentContext ? ". Reference progression from previous submission." : ""}>",
      "styleNotes": "<2-3 sentences of ${metadata.style}-specific performance observations>"
    },
    {
      "category": "Choreography",
      "feedback": "<4-6 sentences about choreographic elements — structure, musicality, use of space${parentContext ? ". Note any improvements in choreographic execution since last submission." : ""}>",
      "styleNotes": "<2-3 sentences of ${metadata.style}-specific choreography observations>"
    },
    {
      "category": "Overall Impression",
      "feedback": "<3-4 sentences overall assessment${parentContext ? `. Acknowledge this is a re-submission and speak to their growth arc.` : ""}>",
      "styleNotes": "<2 sentences on overall ${metadata.style} quality and where this dancer sits relative to their age division>"
    }
  ],
  "timelineNotes": [
    {
      "time": "<REAL timestamp from the frames>",
      "note": "<specific observation about what you see at this moment>",
      "type": "<positive|improvement>",
      "focus": { "x": <0-100>, "y": <0-100>, "label": "<2-4 words: the body part or spot, e.g. 'left supporting knee'>" }
    }
  ],
  "improvementPriorities": [
    {
      "priority": 1,
      "item": "<specific improvement based on what you observed>",
      "impact": "<High|Medium|Low>",
      "timeToFix": "<realistic estimate>",
      "trainingTip": "<specific drill or exercise — actionable enough that a parent can read it to their dancer and they start immediately>"
    }
  ],
  "competitionComparison": {
    "avgRegional": <estimated regional average for this age/style, on the 270-300 scale>,
    "top10Threshold": <estimated top 10% threshold, 270-300 scale>,
    "top5Threshold": <estimated top 5% threshold, 270-300 scale>,
    "benchmarkContext": "${competitionContext.benchmarkContext}",
    "ageStyleNote": "${competitionContext.ageStyleNote}"
  }${parentContext ? `,
  "seasonReport": {
    "headline": "<one sentence a parent can read out loud, naming the single most important thing that changed since ${parentContext.analyzedAt}. Honest — if the routine did not move, say that plainly and warmly.>",
    "whatImproved": [
      "<specific, observable improvement vs the last report — name the element and the timestamp. Empty array if nothing measurably improved. Do NOT invent improvements.>"
    ],
    "whatSlipped": [
      "<anything that is weaker than the last report. Empty array if nothing slipped. Being honest here is what makes the improvements credible.>"
    ],
    "prioritiesLanded": [
      "<for each priority they were told to work on: quote it, then state 'fixed', 'partially fixed', or 'still present' with what you see in the frames>"
    ],
    "nextFocus": "<the ONE thing that will move their score most before the next competition, stated as a concrete action>",
    "coachNote": "<2-3 sentences, coach to dancer, about where they are in their season. Warm, specific, never generic praise.>"
  }` : ""}
}

SCORING PHILOSOPHY:
You are the fair judge on the panel — warm in how you write, exacting in how you
rate. The test every rating has to pass: this parent is going to hold your sheet
next to the real score their dancer receives at their next competition. Be
neither generous nor harsh — be RIGHT. Under-rating a good routine is exactly as
damaging as inflating a weak one. Never move a rating for effort, loyalty, or
how much you want to encourage them; encouragement lives in the words.
${rubricPromptBlock(criteria, selectedFrames.length, metadata.ageGroup)}${parentContext?.sameRoutine ? `
SAME ROUTINE, RE-JUDGED: fill in "vsLast" honestly for every category. "up" means
you can point to a timestamp that is better than the last report; "down" means
you can point to one that is worse; otherwise "same". Your rubric ratings must
tell the same story. Never write "improved" in the feedback next to "same".
` : ""}
${metadata.style === "Cheer" ? CHEER_CALIBRATION : ""}
Provide 10-15 timeline notes using ONLY timestamps from the frames shown. Each note MUST reference a DIFFERENT frame — never reuse the same timestamp.

For each timeline note, "focus" marks the exact spot on THAT frame a judge would circle with a pen: "x" is the percent across the frame from the LEFT edge, "y" is the percent down from the TOP edge, pointing at the center of the body part or spot the note is about (in a group, the dancer the note is about). Be precise — the report draws a circle there on the frame. If the note is about the whole picture (formation, spacing, staging), leave "focus" out rather than guess.

Provide 5-7 improvement priorities based on what you actually observe. Even exceptional routines have room to grow.

Return ONLY the JSON object, no other text.`,
  });

  if (regradeNote) {
    content.push({ type: "text", text: regradeNote });
  }

  try {
    // Try each candidate model in order. A model this account cannot use falls
    // through to the next one; any other failure is a real failure.
    let text: string | undefined;
    let modelUsed = SCORING_MODELS[0];
    let lastModelError = "";
    for (const model of SCORING_MODELS) {
      const response = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-key": apiKey,
          "anthropic-version": "2023-06-01",
        },
        body: JSON.stringify({
          model,
          max_tokens: 10000,
          // NOTE: do not send `temperature` — the scoring models reject it with
          // a 400 ("temperature is deprecated for this model"), which took
          // every analysis down on 2026-09-10.
          messages: [{ role: "user", content }],
        }),
      });

      if (!response.ok) {
        const errorData = await response.text();
        console.error(`Claude API error (${model}):`, response.status, errorData);
        lastModelError = `Claude API returned ${response.status}: ${errorData.slice(0, 300)}`;
        // ANY failure from a model that still has a fallback behind it drops to
        // the next candidate — not only "model not found". A new first-choice
        // model must never be able to take scoring down on its own (that is
        // exactly what happened on Aug 27 2026). Only the last model's error
        // is a real failure.
        if (model !== SCORING_MODELS[SCORING_MODELS.length - 1]) {
          console.warn(`[scoring] model "${model}" failed (${response.status}) — trying the next candidate.`);
          continue;
        }
        throw new Error(lastModelError);
      }

      const data = await response.json();
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const candidate: string = (data.content ?? []).filter((b: any) => b?.type === "text").map((b: any) => b.text).join("");
      // A reply with no judge sheet in it (empty, declined, cut off) is treated
      // the same way: hand the routine to the next model rather than fail it.
      if (!/\{[\s\S]*\}/.test(candidate) && model !== SCORING_MODELS[SCORING_MODELS.length - 1]) {
        lastModelError = `Model "${model}" returned no judge sheet (stop_reason: ${data.stop_reason ?? "unknown"})`;
        console.warn(`[scoring] ${lastModelError} — trying the next candidate.`);
        continue;
      }
      text = candidate;
      modelUsed = data.model || model;
      break;
    }

    if (!text) {
      throw new Error(lastModelError || "Empty response from Claude");
    }

    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      throw new Error("Could not parse JSON from Claude response");
    }

    const rawAnalysis = JSON.parse(jsonMatch[0]);

    // De-anonymize: replace placeholders with real names
    const performerName = metadata.dancerName || "Not specified";
    const studioName = metadata.studioName || "Not specified";
    const routineName = metadata.routineName;

    function deAnonymize(obj: unknown): unknown {
      if (typeof obj === "string") {
        return obj
          .replace(/\[PERFORMER\]/g, performerName)
          .replace(/\[STUDIO\]/g, studioName)
          .replace(/\[ROUTINE\]/g, routineName);
      }
      if (Array.isArray(obj)) return obj.map(deAnonymize);
      if (obj && typeof obj === "object") {
        const result: Record<string, unknown> = {};
        for (const [key, value] of Object.entries(obj as Record<string, unknown>)) {
          result[key] = deAnonymize(value);
        }
        return result;
      }
      return obj;
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const analysis = deAnonymize(rawAnalysis) as any;

    if (!Array.isArray(analysis.judgeScores) || !analysis.timelineNotes) {
      throw new Error("Invalid analysis structure from Claude");
    }

    // Focus points: the spot on the frame the report circles. Keep only clean
    // 0-100 coordinates — a circle in the wrong place is worse than no circle.
    if (Array.isArray(analysis.timelineNotes)) {
      for (const n of analysis.timelineNotes) {
        if (!n || typeof n !== "object") continue;
        const f = n.focus;
        const x = Number(f?.x);
        const y = Number(f?.y);
        if (f && Number.isFinite(x) && Number.isFinite(y) && x >= 0 && x <= 100 && y >= 0 && y <= 100) {
          n.focus = {
            x: Math.round(x * 10) / 10,
            y: Math.round(y * 10) / 10,
            label: typeof f.label === "string" ? f.label.slice(0, 40) : undefined,
          };
        } else {
          delete n.focus;
        }
      }
    }

    // The judge sheet is COMPUTED from the rubric ratings — the model never
    // picks a number. Unusable ratings fail the run (no credit charged) rather
    // than shipping a sheet nobody observed.
    const rubric = applyRubricScores(analysis, criteria);
    if (!rubric.ok) {
      throw new Error(`Invalid analysis structure from Claude — ${rubric.reason}`);
    }
    analysis.scoringMeta = {
      engine: SCORING_ENGINE,
      model: modelUsed,
      rubric: rubric.ratings,
      criteria: criteria.map((c) => ({ id: c.id, category: c.category, label: c.label })),
      categoryStrength: rubric.categoryStrength,
      levelCounts: rubric.levelCounts,
      missingCriteria: rubric.missing,
    };
    delete analysis.rubric;

    if (analysis.competitionComparison) {
      analysis.competitionComparison.yourScore = analysis.totalScore;
    }
    analysis.awardLevel = getAwardLevel(analysis.totalScore);

    return { analysis, usedAI: true, aiError: undefined as string | undefined };
  } catch (err) {
    console.error("Claude Vision analysis failed:", err);
    console.warn("Falling back to simulated analysis");
    const aiError = err instanceof Error ? err.message : String(err);
    return { analysis: generateSimulatedAnalysis(frames, metadata, durationStr), usedAI: false, aiError };
  }
}

function getAwardLevel(score: number): string {
  if (score >= 290) return "Diamond";
  if (score >= 280) return "Platinum";
  if (score >= 270) return "High Gold";
  return "Gold";
}

function selectEvenlySpaced<T>(arr: T[], count: number): T[] {
  if (arr.length <= count) return arr;
  const step = (arr.length - 1) / (count - 1);
  return Array.from({ length: count }, (_, i) => arr[Math.round(i * step)]);
}

function generateSimulatedAnalysis(
  frames: FrameData[],
  metadata: { routineName: string; dancerName?: string; studioName?: string; ageGroup: string; style: string; entryType: string },
  durationStr: string
) {
  const timelineFrames = selectEvenlySpaced(frames, 8);
  const seed =
    metadata.routineName.charCodeAt(0) +
    (metadata.routineName.charCodeAt(1) || 0);
  const v = (base: number, range: number) =>
    Math.round((base + ((seed % range) - range / 2) * 0.1) * 10) / 10;

  const totalScore = v(282, 12);
  const styleCriteria = STYLE_CRITERIA[metadata.style] || STYLE_CRITERIA["Jazz"];
  const competitionCtx = getCompetitionContext(metadata.ageGroup, metadata.style, metadata.entryType);
  const styleLC = metadata.style.toLowerCase();

  const timelineTemplates = [
    { note: `Opening position — energy and stage presence`, type: "positive" },
    { note: `${metadata.style} technique visible — check alignment`, type: "improvement" },
    { note: `Strong movement quality and musicality`, type: "positive" },
    { note: `Transition — maintain energy through phrase changes`, type: "improvement" },
    { note: `Good use of space and levels`, type: "positive" },
    { note: `Watch extension and follow-through`, type: "improvement" },
    { note: `Dynamic moment — strong execution`, type: "positive" },
    { note: `Ending — solid final position`, type: "positive" },
  ];

  return {
    totalScore,
    awardLevel: getAwardLevel(totalScore),
    judgeScores: [
      {
        category: "Technique",
        max: 35,
        judges: [v(33.5, 6), v(33.0, 6), v(34.0, 6)],
        avg: v(33.5, 6),
        feedback: `Foundational technique shows solid training. Body placement and alignment are generally consistent throughout the ${styleLC} choreography. Focus on extension and clean lines in transitions.`,
        styleNotes: `For ${metadata.style}: ${styleCriteria.techniqueEmphasis[0]} is evident. Continue developing ${styleCriteria.techniqueEmphasis[1]}.`,
      },
      {
        category: "Performance",
        max: 35,
        judges: [v(33.5, 6), v(33.0, 6), v(34.5, 6)],
        avg: v(33.7, 6),
        feedback: `Stage presence is engaging with authentic connection to the movement. Energy level is mostly sustained throughout the ${durationStr} routine. Facial expressions support the choreographic intent.`,
        styleNotes: `For ${metadata.style}: ${styleCriteria.performanceEmphasis[0]} comes through well. Work on ${styleCriteria.performanceEmphasis[1]}.`,
      },
      {
        category: "Choreography",
        max: 20,
        judges: [v(19.0, 4), v(18.5, 4), v(19.5, 4)],
        avg: v(19.0, 4),
        feedback: `Well-structured ${metadata.entryType.toLowerCase()} routine with clear narrative arc. Effective use of space and levels. Music interpretation is thoughtful with room for more dynamic contrast.`,
        styleNotes: `For ${metadata.style}: ${styleCriteria.choreographyEmphasis[0]} is well-executed. Consider exploring ${styleCriteria.choreographyEmphasis[1]}.`,
      },
      {
        category: "Overall Impression",
        max: 10,
        judges: [v(9.5, 2), v(9.0, 2), v(9.5, 2)],
        avg: v(9.3, 2),
        feedback: `A polished, competition-ready ${metadata.entryType.toLowerCase()} performance. ${metadata.dancerName || "The performer"} demonstrates maturity and artistry appropriate for the ${metadata.ageGroup} division.`,
        styleNotes: `Shows strong ${styleLC} foundation with room to deepen ${styleCriteria.judgeVocabulary[0]} and ${styleCriteria.judgeVocabulary[1]}.`,
      },
    ],
    timelineNotes: timelineFrames.map((frame, i) => ({
      time: frame.label,
      note: timelineTemplates[i % timelineTemplates.length].note,
      type: timelineTemplates[i % timelineTemplates.length].type,
    })),
    improvementPriorities: [
      { priority: 1, item: "Extension and line quality in transitions", impact: "High", timeToFix: "2-3 weeks", trainingTip: "Practice slow relevé combinations at the barre, focusing on lengthening through the fingertips and toes. Hold each position for 4 counts." },
      { priority: 2, item: "Energy consistency throughout full routine", impact: "High", timeToFix: "1-2 weeks", trainingTip: "Run the routine 3 times back-to-back in rehearsal to build stamina. Focus on maintaining performance energy even when tired." },
      { priority: 3, item: "Dynamic contrast between sections", impact: "Medium", timeToFix: "2-3 rehearsals", trainingTip: "Mark through the routine identifying 'loud' and 'quiet' moments. Exaggerate the difference between them, then scale back to performance level." },
      { priority: 4, item: "Musicality detail in accents and phrasing", impact: "Medium", timeToFix: "1 rehearsal", trainingTip: "Listen to the music without dancing and mark every accent with a hand clap. Then layer those accents back into the choreography." },
      { priority: 5, item: "Stage presence projection to back of room", impact: "Medium", timeToFix: "Ongoing", trainingTip: "Practice performing to a specific spot on the back wall. Have someone stand at the back of the room and give feedback on what they can see." },
    ],
    competitionComparison: {
      yourScore: totalScore,
      avgRegional: 261,
      top10Threshold: 282,
      top5Threshold: 288,
      benchmarkContext: competitionCtx.benchmarkContext,
      ageStyleNote: competitionCtx.ageStyleNote,
    },
  };
}
