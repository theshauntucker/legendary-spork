import { NextRequest, NextResponse } from "next/server";
import { createClient, createServiceClient } from "@/lib/supabase/server";
import { runAfter, triggerProcessing } from "@/lib/background";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    // Verify authentication with user's session
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    // Use service client for DB reads (avoids RLS issues after Stripe redirect)
    const serviceClient = await createServiceClient();

    const { data: video, error } = await serviceClient
      .from("videos")
      .select("id, status, thumbnail_path, analysis_id, updated_at, user_id, preprocessing_metadata")
      .eq("id", id)
      .eq("user_id", user.id)
      .single();

    if (error || !video) {
      return NextResponse.json({ error: "Video not found" }, { status: 404 });
    }

    // Self-healing: if video is stuck in "processing", take action
    if (video.status === "processing" && video.updated_at) {
      const updatedAt = new Date(video.updated_at).getTime();
      const staleMs = Date.now() - updatedAt;

      if (staleMs > 7 * 60 * 1000) {
        // Stuck for over 7 minutes — mark as error
        await serviceClient
          .from("videos")
          .update({ status: "error", updated_at: new Date().toISOString() })
          .eq("id", id);
        return NextResponse.json({
          videoId: video.id,
          status: "error",
          thumbnailPath: video.thumbnail_path,
          analysisId: video.analysis_id,
          updatedAt: new Date().toISOString(),
        });
      }

      if (staleMs > 30_000) {
        // Stuck for over 30 seconds — re-trigger processing (self-healing)
        // Update timestamp to prevent re-triggering on next poll (3s interval)
        await serviceClient
          .from("videos")
          .update({ updated_at: new Date().toISOString() })
          .eq("id", id);

        // Nudge the process route. It ignores the nudge while a scoring run is
        // already under way (it stamps the video when it starts), so this
        // restarts a run that never began or died — it no longer stacks a
        // second and third paid run on top of a healthy one.
        const ownerId = user.id;
        runAfter("self-heal scoring", async () => {
          const result = await triggerProcessing({ videoId: id, userId: ownerId });
          if (!result.sent) console.error(`Self-healing: could not reach the process route for video ${id}`);
        });

        console.log(`Self-healing: nudged processing for video ${id}`);
      }
    }

    return NextResponse.json({
      videoId: video.id,
      status: video.status,
      thumbnailPath: video.thumbnail_path,
      analysisId: video.analysis_id,
      updatedAt: video.updated_at,
      // True when the analysis engine was unavailable and the retry cron will
      // keep re-running this video — the UI shows "we'll email you" instead of
      // a red error screen.
      retryQueued: Boolean(
        (video.preprocessing_metadata as { autoRetry?: unknown } | null)?.autoRetry
      ),
    });
  } catch (err) {
    console.error("Status check error:", err);
    return NextResponse.json(
      { error: "Something went wrong" },
      { status: 500 }
    );
  }
}
