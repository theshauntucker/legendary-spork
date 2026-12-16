import { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

/**
 * GET /api/cron/cleanup-frames
 * Hourly cron job that auto-deletes video frames older than 24 hours.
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

    // Find videos that are analyzed and older than 24 hours with frames still present
    const cutoff = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();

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

/** Analysis frames older than this are removed from storage no matter what. */
const SWEEP_AFTER_MS = 25 * 60 * 60 * 1000;

/**
 * Remove every analysis frame that has outlived the retention window, going by
 * the files in storage rather than by what the database says about them.
 *
 * WHY (Dec 15 2026): the pass above trusts each video row's list of frames.
 * When the row is gone, nothing points at the files any more and they stay
 * forever. That is how a customer who deleted her account on Dec 1 still had
 * twelve frames of her dancer in storage two weeks later. The files are the
 * thing we promised to delete, so this pass looks at the files.
 *
 * Layout: analysis-frames/<userId>/<videoId>/<timestamp>.jpg
 * Spotlight frames (spotlight/…) are not touched: they are part of a report the
 * customer keeps until they delete it.
 */
async function sweepStoredFrames(
  serviceClient: Awaited<ReturnType<typeof createServiceClient>>
): Promise<number> {
  const bucket = serviceClient.storage.from("videos");
  const cutoffMs = Date.now() - SWEEP_AFTER_MS;
  let removed = 0;

  const { data: userDirs, error: listErr } = await bucket.list("analysis-frames", { limit: 1000 });
  if (listErr) throw new Error(listErr.message);

  for (const userDir of userDirs ?? []) {
    if (userDir.id !== null) continue; // folders come back with a null id
    const { data: videoDirs } = await bucket.list(`analysis-frames/${userDir.name}`, { limit: 1000 });

    for (const videoDir of videoDirs ?? []) {
      if (videoDir.id !== null) continue;
      const prefix = `analysis-frames/${userDir.name}/${videoDir.name}`;
      const { data: files } = await bucket.list(prefix, { limit: 500 });
      const stale = (files ?? [])
        .filter((f) => f.id !== null && !!f.created_at && new Date(f.created_at).getTime() < cutoffMs)
        .map((f) => `${prefix}/${f.name}`);
      if (stale.length === 0) continue;

      const { error: removeErr } = await bucket.remove(stale);
      if (removeErr) {
        console.error(`Stored-frame sweep: could not remove ${prefix}:`, removeErr);
        continue;
      }
      removed += stale.length;
      console.log(`Stored-frame sweep: removed ${stale.length} overdue frame(s) under ${prefix}`);

      // If a video row still lists those frames, clear the list so the report
      // shows "frames deleted" instead of broken pictures.
      if (/^[0-9a-f-]{36}$/i.test(videoDir.name)) {
        const { data: row } = await serviceClient
          .from("videos")
          .select("preprocessing_metadata")
          .eq("id", videoDir.name)
          .maybeSingle();
        const meta = row?.preprocessing_metadata as (Record<string, unknown> & { frames?: unknown[] }) | null | undefined;
        if (meta && Array.isArray(meta.frames) && meta.frames.length > 0) {
          await serviceClient
            .from("videos")
            .update({
              preprocessing_metadata: {
                ...meta,
                frames: [],
                framesDeletedAt: new Date().toISOString(),
                framesDeletedBy: "storage-sweep",
              },
            })
            .eq("id", videoDir.name);
        }
      }
    }
  }
  return removed;
}
