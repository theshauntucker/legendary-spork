import { NextRequest, NextResponse } from "next/server";
import { createClient, createServiceClient } from "@/lib/supabase/server";
import { runAfter, triggerSpotlightProcessing } from "@/lib/background";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const id = request.nextUrl.searchParams.get("id") || "";
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  const svc = await createServiceClient();
  const { data } = await svc
    .from("spotlight_reports")
    .select("id, status, error, attempts, frame_count, tracked_frames, created_at, ready_at, pdf_path")
    .eq("id", id)
    .eq("user_id", user.id)
    .maybeSingle();
  if (!data) return NextResponse.json({ error: "Not found" }, { status: 404 });

  // Self-heal: "processing" with zero attempts means the run has not started.
  // Nudge it. The process route claims each attempt atomically, so a nudge
  // that arrives while the first trigger is still on its way does nothing.
  if (data.status === "processing" && (data.attempts ?? 0) === 0 && (data.frame_count ?? 0) > 0) {
    runAfter("spotlight self-heal", async () => {
      await triggerSpotlightProcessing(id, 0);
    });
  }

  return NextResponse.json(data);
}
