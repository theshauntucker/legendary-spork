import { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
// The storage sweep walks folders one call at a time; give it room and stop early.
export const maxDuration = 120;

/**
 * GET /api/cron/cleanup-frames
 * Hourly cron job that auto-deletes video frames before they are 24 hours old.
 * COPPA compliance: ensures no frames persist beyond the retention window.
 *
 * Auth: Bearer CRON_SECRET, matching the pattern used by the other three
 * crons. Without this, anyone can hit the endpoint and force a sweep — not
 * catastrophic (only removes frames of already-analyzed videos that were due
 * for deletion anyway) but there's no reason to leave it open.
 */
export async function GET(request: NextRequest) {
  const authHeader = request.headers.get("authorization");
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const serviceClient = await createServiceClient();

    // The promise is "deleted within 24 hours" and this runs once an hour, so it
    // has to start at 23: a 24-hour cutoff really deleted at 24 to 25 hours.
    const cutoff = new Date(Date.now() - 23 * 60 * 60 * 1000).toISOString();

    // Analyzed videos: 24h after the report. Failed or stuck uploads: 24h after
    // upload (retry-errored only retries inside that window). Until Nov 17 2026
    // only analyzed videos were swept, so frames from failed uploads were kept
    // forever — breaking the "deleted within 24 hours" promise.
    const [analyzed, failed] = await Promise.all([
      serviceClient
        .from("videos")
        .select("id, preprocessing_metadata")
        .eq("status", "analyzed")
        .lt("updated_at", cutoff),
      serviceClient
        .from("videos")
        .select("id, preprocessing_metadata")
        .in("status", ["error", "processing"])
        .lt("created_at", cutoff),
    ]);
    const error = analyzed.error || failed.error;
    const videos = [...(analyzed.data || []), ...(failed.data || [])];

    if (error) {
      console.error("Cleanup query error:", error);
      return NextResponse.json({ error: "Query failed" }, { status: 500 });
    }

    let totalDeleted = 0;

    for (const video of videos || []) {
      const meta = video.preprocessing_metadata as Record<string, unknown> | null;
      const frames = (meta?.frames ?? []) as Array<{ path: string }>;

      // Skip if frames already deleted
      if (frames.length === 0) continue;

      // Delete frames from storage
      const paths = frames.map((f) => f.path);
      const { error: deleteError } = await serviceClient.storage
        .from("videos")
        .remove(paths);

      if (deleteError) {
        console.error(`Failed to delete frames for video ${video.id}:`, deleteError);
        continue;
      }

      // Update metadata to reflect deletion
      await serviceClient
        .from("videos")
        .update({
          preprocessing_metadata: {
            ...meta,
            frames: [],
            framesDeletedAt: new Date().toISOString(),
            framesDeletedBy: "auto-cleanup",
          },
          updated_at: new Date().toISOString(),
        })
        .eq("id", video.id);

      totalDeleted += frames.length;
    }

    // Second pass: sweep the storage folder itself (see sweepStoredFrames).
    let sweptFiles = 0;
    try {
      sweptFiles = await sweepStoredFrames(serviceClient);
    } catch (sweepErr) {
      console.error("Stored-frame sweep failed:", sweepErr);
    }

    return NextResponse.json({
      success: true,
      videosProcessed: videos?.length || 0,
      framesDeleted: totalDeleted,
      orphanFramesDeleted: sweptFiles,
    });
  } catch (err) {
    console.error("Cleanup cron error:", err);
    return NextResponse.json({ error: "Cleanup failed" }, { status: 500 });
  }
}

/** Orphaned analysis frames older than this are removed from storage. */
const SWEEP_AFTER_MS = 25 * 60 * 60 * 1000;
/** Stop starting new folders this long into the run. */
const SWEEP_BUDGET_MS = 80 * 1000;
const PAGE = 1000;

/**
 * Remove analysis frames whose video row no longer exists.
 *
 * WHY (Dec 15 2026): the pass above trusts each video row's list of frames.
 * When the row is gone (the account was deleted), nothing points at the files
 * any more and they stay forever. That is how a customer who deleted her
 * account on Dec 1 still had twelve frames of her dancer in storage two weeks
 * later. The files are the thing we promised to delete, so this pass looks at
 * the files.
 *
 * Only orphans: a folder whose video row still exists is left to the first
 * pass, which knows when that report was actually delivered (a report retried
 * late keeps its frames for 24 hours from delivery, not from upload).
 *
 * Layout: analysis-frames/<userId>/<videoId>/<timestamp>.jpg
 * Spotlight frames (spotlight/…) are never touched: they are part of a report
 * the customer keeps until they delete it.
 */
async function sweepStoredFrames(
  serviceClient: Awaited<ReturnType<typeof createServiceClient>>
): Promise<number> {
  const bucket = serviceClient.storage.from("videos");
  const cutoffMs = Date.now() - SWEEP_AFTER_MS;
  const startedAt = Date.now();
  let removed = 0;

  const listAll = async (prefix: string) => {
    const out: Array<{ name: string; id: string | null; created_at?: string | null }> = [];
    for (let offset = 0; ; offset += PAGE) {
      const { data, error } = await bucket.list(prefix, { limit: PAGE, offset });
      if (error) throw new Error(`${prefix}: ${error.message}`);
      out.push(...((data ?? []) as typeof out));
      if (!data || data.length < PAGE) break;
    }
    return out;
  };

  const userDirs = (await listAll("analysis-frames")).filter((d) => d.id === null);
  for (const userDir of userDirs) {
    if (Date.now() - startedAt > SWEEP_BUDGET_MS) {
      console.warn("Stored-frame sweep: out of time, the rest waits for the next hourly run");
      break;
    }
    const videoDirs = (await listAll(`analysis-frames/${userDir.name}`)).filter(
      (d) => d.id === null && /^[0-9a-f-]{36}$/i.test(d.name)
    );
    if (videoDirs.length === 0) continue;

    // Which of these videos still exist? One query per customer folder.
    const { data: rows, error: rowsErr } = await serviceClient
      .from("videos")
      .select("id")
      .in("id", videoDirs.map((d) => d.name));
    if (rowsErr) {
      console.error(`Stored-frame sweep: could not check videos for ${userDir.name}:`, rowsErr.message);
      continue; // never delete on a failed check
    }
    const alive = new Set((rows ?? []).map((r) => r.id as string));

    for (const videoDir of videoDirs) {
      if (alive.has(videoDir.name)) continue;
      const prefix = `analysis-frames/${userDir.name}/${videoDir.name}`;
      const files = await listAll(prefix);
      const stale = files
        .filter((f) => f.id !== null && !!f.created_at && new Date(f.created_at).getTime() < cutoffMs)
        .map((f) => `${prefix}/${f.name}`);
      if (stale.length === 0) continue;

      const { error: removeErr } = await bucket.remove(stale);
      if (removeErr) {
        console.error(`Stored-frame sweep: could not remove ${prefix}:`, removeErr);
        continue;
      }
      removed += stale.length;
      console.log(`Stored-frame sweep: removed ${stale.length} orphaned frame(s) under ${prefix}`);
    }
  }
  return removed;
}
