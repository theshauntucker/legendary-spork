import { NextRequest, NextResponse } from "next/server";
import { clientKey, rateLimit } from "@/lib/internal-auth";
import { renderReportPdf, type ReportPdfInput } from "@/lib/report-pdf";
import { isLockedSample } from "@/lib/sample-report";
import { createClient, createServiceClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** GET /api/report-pdf?videoId= : the owner's full report, typeset. A locked sample has none. */
export async function GET(request: NextRequest) {
  const limit = rateLimit(clientKey(request, "report-pdf"), { max: 20, windowMs: 10 * 60 * 1000 });
  if (!limit.ok) return NextResponse.json({ error: "Too many requests" }, { status: 429 });

  const videoId = request.nextUrl.searchParams.get("videoId") ?? "";
  if (!UUID.test(videoId)) return NextResponse.json({ error: "Missing report id" }, { status: 400 });

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Not authenticated" }, { status: 401 });

  const svc = await createServiceClient();
  const { data: v } = await svc.from("videos").select("*").eq("id", videoId).eq("user_id", user.id).maybeSingle();
  const { data: a } = v
    ? await svc.from("analyses").select("*").eq("video_id", videoId).order("created_at", { ascending: false }).limit(1).maybeSingle()
    : { data: null };
  if (!v || !a) return NextResponse.json({ error: "Report not found" }, { status: 404 });
  if (isLockedSample(a)) return NextResponse.json({ error: "Open the full report first" }, { status: 402 });

  const meta = (v.preprocessing_metadata ?? {}) as { frames?: Array<{ timestamp: number; path: string }>; resolution?: string; durationFormatted?: string };
  const [w, h] = String(meta.resolution ?? "").split("x").map(Number);
  const p = a.progression as { isTracked?: boolean; baselineScore?: number; baselineDate?: string; totalDelta?: number; seasonReport?: { headline?: string } | null } | null;

  const input: ReportPdfInput = {
    routineName: v.routine_name || "Routine",
    dancerName: v.dancer_name || null,
    style: v.style || "",
    entryType: v.entry_type || "",
    ageGroup: v.age_group || "",
    duration: meta.durationFormatted ?? null,
    createdAt: a.created_at,
    score: a.total_score,
    scores: Array.isArray(a.judge_scores) ? a.judge_scores : [],
    notes: Array.isArray(a.timeline_notes) ? a.timeline_notes : [],
    fixes: Array.isArray(a.improvement_priorities) ? a.improvement_priorities : [],
    frames: Array.isArray(meta.frames) ? meta.frames : [],
    ratio: w > 0 && h > 0 ? w / h : undefined,
    since: p?.isTracked && p.baselineScore && p.baselineDate ? { baselineScore: p.baselineScore, baselineDate: p.baselineDate, totalDelta: p.totalDelta ?? 0, headline: p.seasonReport?.headline } : null,
  };

  try {
    const bytes = await renderReportPdf(input, svc);
    const name = `${input.routineName.replace(/[^A-Za-z0-9]+/g, "-").replace(/^-|-$/g, "") || "Routine"}-RoutineX-Report.pdf`;
    return new NextResponse(new Uint8Array(bytes), {
      headers: { "Content-Type": "application/pdf", "Content-Disposition": `inline; filename="${name}"`, "Cache-Control": "private, no-store" },
    });
  } catch (err) {
    console.error("report-pdf failed:", err);
    return NextResponse.json({ error: "Could not make the PDF" }, { status: 500 });
  }
}
