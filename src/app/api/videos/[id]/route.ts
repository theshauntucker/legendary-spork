import { NextRequest, NextResponse } from "next/server";
import type { StorageBucketApi } from "@/lib/account-deletion";
import { runAfter } from "@/lib/background";
import { notifyCritical } from "@/lib/notifications";
import { deleteRoutine, type RoutineRow, type RoutineStore } from "@/lib/routine-deletion";
import { createClient, createServiceClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** DELETE /api/videos/:id — the owner removes one routine, its frames and its report for good. */
export async function DELETE(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Log in again, then try once more." }, { status: 401 });
    if (!UUID.test(id)) return NextResponse.json({ error: "We couldn't find that routine." }, { status: 404 });

    const svc = await createServiceClient();
    const must = (error: { message: string } | null) => {
      if (error) throw new Error(error.message);
    };
    const store: RoutineStore = {
      async find(videoId, userId) {
        const { data, error } = await svc
          .from("videos")
          .select("id, user_id, status, updated_at, storage_path, thumbnail_path, preprocessing_metadata")
          .eq("id", videoId)
          .eq("user_id", userId)
          .maybeSingle();
        must(error);
        return data as RoutineRow | null;
      },
      async laterVersions(videoId, userId) {
        const { data, error } = await svc.from("videos").select("id").eq("parent_video_id", videoId).eq("user_id", userId).order("created_at", { ascending: true });
        must(error);
        return (data ?? []).map((v) => v.id as string);
      },
      async repoint(ids, newRoot) {
        must((await svc.from("videos").update({ parent_video_id: newRoot }).in("id", ids)).error);
      },
      async clearLooseRows(videoId) {
        must((await svc.from("scoring_shadow_runs").delete().eq("video_id", videoId)).error);
        must((await svc.from("feedback_notes").update({ video_id: null, analysis_id: null }).eq("video_id", videoId)).error);
        must((await svc.from("milestone_events").update({ video_id: null }).eq("video_id", videoId)).error);
      },
      async remove(videoId, userId) {
        const { data, error } = await svc.from("videos").delete().eq("id", videoId).eq("user_id", userId).select("id");
        must(error);
        return data?.length ?? 0;
      },
    };

    const result = await deleteRoutine(store, svc.storage.from("videos") as unknown as StorageBucketApi, { videoId: id, userId: user.id });
    if (result.ok) {
      console.log("Routine deleted by its owner", { videoId: id, filesRemoved: result.filesRemoved });
      return NextResponse.json({ deleted: true });
    }
    if (result.reason === "not_found") return NextResponse.json({ error: "We couldn't find that routine. It may already be deleted." }, { status: 404 });
    if (result.reason === "scoring") return NextResponse.json({ error: "This one is still being scored. Try again in a few minutes." }, { status: 409 });

    console.error("Routine deletion failed", { videoId: id, ...result });
    alertFounder(user.email || user.id, id, `${result.reason}: ${result.detail ?? ""}`);
    return NextResponse.json({ error: FAILED }, { status: 500 });
  } catch (err) {
    console.error("Routine deletion error:", err);
    return NextResponse.json({ error: FAILED }, { status: 500 });
  }
}

const FAILED = "We couldn't delete it just now. Try again, or email danceroutinex@gmail.com and we'll remove it for you.";

function alertFounder(customer: string, videoId: string, detail: string) {
  runAfter("routine deletion failed alert", () =>
    notifyCritical(
      "A customer could not delete a routine",
      "They tapped Delete on a routine and it did not go through. They were asked to try again or email support. Make sure the routine and its frames are removed.",
      { customer, video_id: videoId, error: detail.slice(0, 600) },
      `routine-delete-failed-${videoId}`
    )
  );
}
