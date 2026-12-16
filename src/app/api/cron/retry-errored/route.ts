import { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { PROCESS_CLAIM_TTL_MS, triggerProcessing, triggerSpotlightProcessing } from "@/lib/background";
import { notifyAnalysisError, notifyCritical } from "@/lib/notifications";
import { refundSpotlightCredit } from "@/lib/spotlight/fulfill";
import { escapeHtml } from "@/lib/internal-auth";

export const dynamic = "force-dynamic";
// Each trigger waits a few seconds to be sure it was delivered; leave room for a full batch.
export const maxDuration = 120;

/** A video still "processing" this long after its last sign of life gets a nudge. */
const STUCK_AFTER_MS = 3 * 60 * 1000;
/**
 * Nudges a stuck video gets before it is handed back as failed. Ticks are 10
 * minutes apart, so this is about 40 minutes of trying. Counted in
 * preprocessing_metadata.stuckNudges; the customer's own Retry resets it.
 */
const MAX_NUDGES = 4;
/** A row with no frames after this long can never be scored. */
const FRAMELESS_AFTER_MS = 10 * 60 * 1000;
/** Stop starting new work this close to the function's limit (a trigger waits up to 8 s). */
const FINISH_BY_MS = 95 * 1000;

type Meta = Record<string, unknown> & {
  frames?: unknown[];
  autoRetry?: { attempts: number; lastAt: string };
  processingClaim?: string;
  stuckNudges?: number;
};

/**
 * GET /api/cron/retry-errored — every 10 minutes.
 *
 * JOB 1 — failed runs that will clear on their own.
 * On 2026-09-10 (bad request param) and 2026-09-13 (Anthropic account out of
 * credits) every upload failed and the customer landed on a red "Retry"
 * screen. /api/process tags a video with preprocessing_metadata.autoRetry when
 * the model call fails for a reason that will clear (billing, overload, rate
 * limit, a corrected key or model). This job re-fires /api/process for those
 * until one succeeds or 24h have passed.
 *
 * JOB 2 — runs that never started or died (added Dec 15 2026).
 * The waiting screen tells families "Need to go? We'll email you the moment
 * it's ready." That was only true if the first trigger landed. This job nudges
 * any video that has been "processing" with no sign of life for three minutes
 * and no live run (a fresh processingClaim means a run may still be working:
 * it is left alone). After MAX_NUDGES it marks the video failed so the
 * customer gets a Retry button, and emails the founder once.
 *
 * Every write here is conditional on the row still being exactly as it was
 * read (same status, same updated_at), so a run that finishes or starts while
 * this job is working is never overwritten.
 *
 * JOB 3 — Spotlight reports that never started or died (added Dec 15 2026).
 * One whose run never began is nudged after five minutes; one that began and
 * went quiet for half an hour after its frames finished uploading is tried
 * again, up to three attempts. After that the report is marked failed, the
 * credit goes back to the customer and the founder is emailed.
 *
 * Auth: Bearer CRON_SECRET (same as the other crons).
 */
export async function GET(request: NextRequest) {
  const authHeader = request.headers.get("authorization");
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const serviceClient = await createServiceClient();
  const started = Date.now();
  const now = started;
  const outOfTime = () => Date.now() - started > FINISH_BY_MS;
  const cutoff = new Date(now - 24 * 60 * 60 * 1000).toISOString();
  const fired: string[] = [];

  // ── JOB 1: failed, queued for auto-retry ──────────────────────────────────
  const { data: videos, error } = await serviceClient
    .from("videos")
    .select("id, user_id, preprocessing_metadata, updated_at")
    .eq("status", "error")
    .gt("created_at", cutoff)
    .not("preprocessing_metadata->autoRetry", "is", null)
    .order("created_at", { ascending: true })
    .limit(6);

  if (error) {
    console.error("retry-errored query failed:", error);
    return NextResponse.json({ error: "Query failed" }, { status: 500 });
  }

  let engineDown = false;
  for (const v of videos ?? []) {
    if (outOfTime()) break;
    const meta = v.preprocessing_metadata as Meta | null;
    if (!meta?.frames?.length || !meta.autoRetry) continue;

    // Don't stack a retry on top of one that fired in the last few minutes.
    const lastAt = new Date(meta.autoRetry.lastAt).getTime();
    if (now - lastAt < 5 * 60 * 1000) continue;

    const { data: flipped } = await serviceClient
      .from("videos")
      .update({ status: "processing", updated_at: new Date().toISOString() })
      .eq("id", v.id)
      .eq("status", "error")
      .eq("updated_at", v.updated_at)
      .select("id");
    if (!flipped || flipped.length === 0) continue; // someone else moved it

    // One at a time on purpose: if the engine is still down we want ONE clear
    // failure per tick, not ten parallel ones hammering a broken account.
    const result = await triggerProcessing({ videoId: v.id, userId: v.user_id });
    fired.push(`${v.id}:${result.status ?? (result.sent ? "started" : "network-error")}`);
    // Still unavailable (a fast 503), or we could not even reach it: stop.
    if (result.status === 503 || !result.sent) {
      engineDown = true;
      break;
    }
  }

  // ── JOB 2: stuck in "processing" with nobody watching ─────────────────────
  if (!engineDown && !outOfTime()) {
    const { data: stuck, error: stuckErr } = await serviceClient
      .from("videos")
      .select("id, user_id, routine_name, updated_at, preprocessing_metadata")
      .eq("status", "processing")
      .gt("created_at", cutoff)
      .lt("updated_at", new Date(now - STUCK_AFTER_MS).toISOString())
      .order("updated_at", { ascending: true })
      .limit(6);

    if (stuckErr) {
      console.error("retry-errored stuck-video query failed:", stuckErr);
    }

    let nudged = 0;
    for (const v of stuck ?? []) {
      if (outOfTime() || nudged >= 4) break;
      const meta = (v.preprocessing_metadata ?? {}) as Meta;
      const quietMs = now - new Date(v.updated_at).getTime();

      // Never got its frames (the upload broke between creating the row and
      // saving them). It can never be scored: hand it back as failed so the
      // customer sees Retry / re-upload instead of a spinner. No email.
      if (!meta.frames?.length) {
        if (quietMs > FRAMELESS_AFTER_MS) {
          await serviceClient
            .from("videos")
            .update({ status: "error", updated_at: new Date().toISOString() })
            .eq("id", v.id)
            .eq("status", "processing")
            .eq("updated_at", v.updated_at);
          fired.push(`${v.id}:no-frames`);
        }
        continue;
      }

      // A run stamped itself recently and may still be working. Leave it.
      const claimAt = meta.processingClaim ? new Date(meta.processingClaim).getTime() : NaN;
      if (Number.isFinite(claimAt) && now - claimAt < PROCESS_CLAIM_TTL_MS) continue;

      const nudges = typeof meta.stuckNudges === "number" ? meta.stuckNudges : 0;

      if (nudges >= MAX_NUDGES) {
        // Enough tries. Fail it visibly (the customer gets Retry) and tell the
        // founder once: the status change takes it out of this query for good,
        // and dropping autoRetry keeps JOB 1 from queueing it again.
        const released: Meta = { ...meta };
        delete released.processingClaim;
        delete released.autoRetry;
        delete released.stuckNudges;
        const { data: gaveUp } = await serviceClient
          .from("videos")
          .update({ status: "error", preprocessing_metadata: released, updated_at: new Date().toISOString() })
          .eq("id", v.id)
          .eq("status", "processing")
          .eq("updated_at", v.updated_at)
          .select("id");
        if (!gaveUp || gaveUp.length === 0) continue; // it moved on its own; nothing to report

        let customerEmail = "unknown";
        try {
          const { data: u } = await serviceClient.auth.admin.getUserById(v.user_id);
          customerEmail = u?.user?.email ?? "unknown";
        } catch {
          /* the alert still goes out */
        }
        await notifyAnalysisError(
          customerEmail,
          `A routine stayed in “processing” through ${MAX_NUDGES} restarts (about 40 minutes) without finishing. It is now marked failed, so the customer sees a Retry button. No credit was used.`,
          `videoId: ${v.id} · routine "${escapeHtml(String(v.routine_name ?? ""))}" · open /admin to re-run it`
        );
        fired.push(`${v.id}:gave-up`);
        continue;
      }

      // Count the nudge first, and only if the row is still exactly as read:
      // if a run stamped it in the meantime, this write misses and we leave it.
      const { data: counted } = await serviceClient
        .from("videos")
        .update({
          preprocessing_metadata: { ...meta, stuckNudges: nudges + 1 },
          updated_at: new Date().toISOString(),
        })
        .eq("id", v.id)
        .eq("status", "processing")
        .eq("updated_at", v.updated_at)
        .select("id");
      if (!counted || counted.length === 0) continue;

      nudged++;
      const result = await triggerProcessing({ videoId: v.id, userId: v.user_id });
      console.log(
        `retry-errored: nudged stuck video ${v.id} (nudge ${nudges + 1}/${MAX_NUDGES}) → ${result.status ?? (result.sent ? "started" : "network-error")}`
      );
      fired.push(`${v.id}:nudge${nudges + 1}:${result.status ?? (result.sent ? "started" : "network-error")}`);
      if (!result.sent) break;
    }
  }

  // ── JOB 3: Spotlight reports ──────────────────────────────────────────────
  if (!engineDown && !outOfTime()) {
    const { data: reports, error: spotErr } = await serviceClient
      .from("spotlight_reports")
      .select("id, user_id, attempts, created_at")
      .eq("status", "processing")
      .gt("frame_count", 0)
      .gt("created_at", cutoff)
      .lt("created_at", new Date(now - 5 * 60 * 1000).toISOString())
      .order("created_at", { ascending: true })
      .limit(3);
    if (spotErr) console.error("retry-errored spotlight query failed:", spotErr);

    for (const r of reports ?? []) {
      if (outOfTime()) break;
      const attempts = r.attempts ?? 0;

      if (attempts > 0) {
        // When did the run most likely start? Right after the last frame was
        // uploaded (the row itself is created before the upload, which can be
        // slow). A run lives at most five minutes; give it half an hour from
        // there before treating it as dead.
        const since = await lastFrameUploadAt(serviceClient, r.user_id, r.id);
        const startedAt = since ?? new Date(r.created_at).getTime();
        if (now - startedAt < 30 * 60 * 1000) continue;
      }

      if (attempts >= 3) {
        // Flip it only if nothing moved since we read it: exactly one caller
        // ever gets past this, so the credit can only go back once.
        const { data: failed } = await serviceClient
          .from("spotlight_reports")
          .update({
            status: "error",
            error:
              "We couldn't finish this report. Your Spotlight credit is back on your account — please upload again.",
          })
          .eq("id", r.id)
          .eq("status", "processing")
          .eq("attempts", attempts)
          .select("id");
        if (!failed || failed.length === 0) continue;

        const refunded = await refundSpotlightCredit(serviceClient, r.user_id).catch(() => false);
        await notifyCritical(
          refunded ? "Spotlight report failed — credit refunded" : "Spotlight report failed — credit NOT refunded, check it",
          `Report ${r.id} was tried three times and never finished. It is marked failed and the customer has been asked to upload again. ${
            refunded
              ? "Their Spotlight credit is back on their account."
              : "The credit could NOT be put back automatically (or it was an admin test): check spotlight_credits for this user."
          }`
        ).catch(() => {});
        fired.push(`spotlight:${r.id}:gave-up:${refunded ? "refunded" : "no-refund"}`);
        continue;
      }

      const result = await triggerSpotlightProcessing(r.id, attempts);
      console.log(
        `retry-errored: nudged Spotlight report ${r.id} (attempt ${attempts + 1}) → ${result.status ?? (result.sent ? "started" : "network-error")}`
      );
      fired.push(`spotlight:${r.id}:${result.status ?? (result.sent ? "started" : "network-error")}`);
      if (!result.sent) break;
    }
  }

  return NextResponse.json({ checked: videos?.length ?? 0, fired, ms: Date.now() - started });
}

/** Newest upload time among a Spotlight report's frames, or null if unknown. */
async function lastFrameUploadAt(
  serviceClient: Awaited<ReturnType<typeof createServiceClient>>,
  userId: string,
  reportId: string
): Promise<number | null> {
  try {
    const { data } = await serviceClient.storage
      .from("videos")
      .list(`spotlight/${userId}/${reportId}`, { limit: 200 });
    let newest = 0;
    for (const f of data ?? []) {
      const t = Date.parse((f.updated_at as string | null) || (f.created_at as string | null) || "");
      if (Number.isFinite(t) && t > newest) newest = t;
    }
    return newest || null;
  } catch {
    return null;
  }
}
