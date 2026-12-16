import { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { triggerProcessing, triggerSpotlightProcessing } from "@/lib/background";
import { notifyAnalysisError, notifyCritical } from "@/lib/notifications";
import { refundSpotlightCredit } from "@/lib/spotlight/fulfill";

export const dynamic = "force-dynamic";
// Each trigger waits a few seconds to be sure it was delivered; leave room for a full batch.
export const maxDuration = 120;

/** A video still "processing" this long after its last sign of life gets a nudge. */
const STUCK_AFTER_MS = 3 * 60 * 1000;
/** Past this age a stuck video stops being nudged and is handed to the founder. */
const GIVE_UP_AFTER_MS = 45 * 60 * 1000;

/**
 * GET /api/cron/retry-errored — every 10 minutes.
 *
 * JOB 1 — failed runs that will clear on their own.
 * On 2026-09-10 (bad request param) and 2026-09-13 (Anthropic account out of
 * credits) every upload failed and the customer landed on a red "Retry"
 * screen. Both outages were fixed within the hour, but nothing re-ran the
 * failed videos. /api/process tags a video with preprocessing_metadata.autoRetry
 * when the model call fails for a reason that will clear (billing, overload,
 * rate limit, a corrected key or model). This cron re-fires /api/process for
 * those until one succeeds (which also sends the "your report is ready" email)
 * or 24h have passed.
 *
 * JOB 2 — runs that never started (added Dec 15 2026).
 * The waiting screen tells families "Need to go? We'll email you the moment
 * it's ready." That was only true if the first trigger landed. When it did
 * not, the only thing that restarted the run was the waiting screen's own
 * status poll — so a customer who closed the app got nothing, ever, and the
 * video sat in "processing". This cron now nudges any video that has been
 * "processing" with no sign of life for three minutes. /api/process ignores
 * the nudge while a run is genuinely under way, so it cannot double-score.
 * After 45 minutes it stops, marks the video failed (the customer gets a
 * Retry button) and emails the founder once.
 *
 * JOB 3 — Spotlight reports that never started or died (added Dec 15 2026).
 * Nothing used to restart a Spotlight report. One whose run never began is
 * nudged after five minutes; one that began and went quiet for half an hour
 * is tried again, up to three attempts. After that the credit goes back to
 * the customer, the report is marked failed and the founder is emailed.
 *
 * Auth: Bearer CRON_SECRET (same as the other crons).
 */
export async function GET(request: NextRequest) {
  const authHeader = request.headers.get("authorization");
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const serviceClient = await createServiceClient();
  const now = Date.now();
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
    const meta = v.preprocessing_metadata as {
      frames?: unknown[];
      autoRetry?: { attempts: number; lastAt: string };
    } | null;
    if (!meta?.frames?.length || !meta.autoRetry) continue;

    // Don't stack a retry on top of one that fired in the last few minutes.
    const lastAt = new Date(meta.autoRetry.lastAt).getTime();
    if (now - lastAt < 5 * 60 * 1000) continue;

    await serviceClient
      .from("videos")
      .update({ status: "processing", updated_at: new Date().toISOString() })
      .eq("id", v.id);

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
  if (!engineDown) {
    const { data: stuck, error: stuckErr } = await serviceClient
      .from("videos")
      .select("id, user_id, routine_name, created_at, preprocessing_metadata")
      .eq("status", "processing")
      .gt("created_at", cutoff)
      .lt("updated_at", new Date(now - STUCK_AFTER_MS).toISOString())
      .order("created_at", { ascending: true })
      .limit(4);

    if (stuckErr) {
      console.error("retry-errored stuck-video query failed:", stuckErr);
    }

    for (const v of stuck ?? []) {
      const meta = v.preprocessing_metadata as (Record<string, unknown> & { frames?: unknown[] }) | null;
      if (!meta?.frames?.length) continue;

      const ageMs = now - new Date(v.created_at).getTime();
      if (ageMs > GIVE_UP_AFTER_MS) {
        // Enough tries. Fail it visibly and tell the founder, once: the status
        // change takes it out of this query for good.
        const released: Record<string, unknown> = { ...meta };
        delete released.processingClaim;
        await serviceClient
          .from("videos")
          .update({ status: "error", preprocessing_metadata: released, updated_at: new Date().toISOString() })
          .eq("id", v.id);

        let customerEmail = "unknown";
        try {
          const { data: u } = await serviceClient.auth.admin.getUserById(v.user_id);
          customerEmail = u?.user?.email ?? "unknown";
        } catch {
          /* the alert still goes out */
        }
        await notifyAnalysisError(
          customerEmail,
          "A routine sat in “processing” for 45 minutes and was nudged several times without finishing. It is now marked failed, so the customer sees a Retry button. No credit was used.",
          `videoId: ${v.id} · routine "${v.routine_name ?? ""}" · open /admin to re-run it`
        );
        fired.push(`${v.id}:gave-up`);
        continue;
      }

      const result = await triggerProcessing({ videoId: v.id, userId: v.user_id });
      console.log(
        `retry-errored: nudged stuck video ${v.id} (${Math.round(ageMs / 60000)} min old) → ${result.status ?? (result.sent ? "started" : "network-error")}`
      );
      fired.push(`${v.id}:nudge:${result.status ?? (result.sent ? "started" : "network-error")}`);
      if (!result.sent) break;
    }
  }

  // ── JOB 3: Spotlight reports ──────────────────────────────────────────────
  if (!engineDown) {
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
      const attempts = r.attempts ?? 0;
      const ageMs = now - new Date(r.created_at).getTime();
      // A run that did start gets half an hour (upload + up to five minutes of
      // work) before it is treated as dead.
      if (attempts > 0 && ageMs < 30 * 60 * 1000) continue;

      if (attempts >= 3) {
        await serviceClient
          .from("spotlight_reports")
          .update({
            status: "error",
            error:
              "We couldn't finish this report. Your Spotlight credit is back on your account — please upload again.",
          })
          .eq("id", r.id);
        await refundSpotlightCredit(serviceClient, r.user_id).catch(() => {});
        await notifyCritical(
          "Spotlight report failed — credit refunded",
          `Report ${r.id} was tried three times and never finished. The customer's Spotlight credit is back on their account and they have been asked to upload again.`
        ).catch(() => {});
        fired.push(`spotlight:${r.id}:gave-up`);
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

  return NextResponse.json({ checked: videos?.length ?? 0, fired });
}
