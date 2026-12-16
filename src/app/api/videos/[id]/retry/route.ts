import { NextRequest, NextResponse } from "next/server";
import { createClient, createServiceClient } from "@/lib/supabase/server";
import { runAfter, triggerProcessing } from "@/lib/background";
import { isAdmin } from "@/lib/credits";

export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const supabase = await createClient();

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    const serviceClient = await createServiceClient();

    // Verify the video belongs to this user (the founder can re-run any
    // customer's failed analysis after an outage) and is in error/processing state
    const admin = isAdmin(user.email);
    let query = serviceClient
      .from("videos")
      .select("id, status, user_id, preprocessing_metadata")
      .eq("id", id);
    if (!admin) query = query.eq("user_id", user.id);
    const { data: video, error } = await query.single();

    if (error || !video) {
      return NextResponse.json({ error: "Video not found" }, { status: 404 });
    }

    if (video.status === "analyzed") {
      return NextResponse.json({ error: "Video already analyzed" }, { status: 400 });
    }

    const meta = video.preprocessing_metadata as { frames?: unknown[] } | null;
    if (!meta?.frames || meta.frames.length === 0) {
      return NextResponse.json(
        { error: "No frames available for retry. Please re-upload the video." },
        { status: 400 }
      );
    }

    // Reset to processing. A customer's own retry gets a fresh nudge budget
    // in the retry cron (stuckNudges), and a report that finished in the
    // meantime is never flipped back.
    const { stuckNudges: _spent, ...freshMeta } = (video.preprocessing_metadata ?? {}) as Record<string, unknown>;
    void _spent;
    await serviceClient
      .from("videos")
      .update({ status: "processing", preprocessing_metadata: freshMeta, updated_at: new Date().toISOString() })
      .eq("id", id)
      .neq("status", "analyzed");

    // Re-trigger background analysis (lightweight — just IDs). Delivered for
    // certain before this function is allowed to stop.
    const retryVideoId = video.id as string;
    const retryUserId = video.user_id as string;
    runAfter("retry scoring", async () => {
      const result = await triggerProcessing({ videoId: retryVideoId, userId: retryUserId });
      if (!result.sent) console.error(`Failed to trigger retry processing for video ${retryVideoId}`);
    });

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("Retry error:", err);
    return NextResponse.json(
      { error: "Something went wrong" },
      { status: 500 }
    );
  }
}
