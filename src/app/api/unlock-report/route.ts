import { NextRequest, NextResponse } from "next/server";
import { createClient, createServiceClient } from "@/lib/supabase/server";
import { unlockSampleReport } from "@/lib/credits";
import { clientKey, rateLimit } from "@/lib/internal-auth";
import { isLockedSample } from "@/lib/sample-report";

export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** GET /api/unlock-report?videoId= : is this report open yet? (A parent may be paying for it on another phone.) */
export async function GET(request: NextRequest) {
  const videoId = request.nextUrl.searchParams.get("videoId") ?? "";
  if (!UUID.test(videoId)) return NextResponse.json({ error: "Missing report id" }, { status: 400 });
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  const svc = await createServiceClient();
  const { data } = await svc
    .from("analyses")
    .select("is_sample, unlocked_at")
    .eq("video_id", videoId)
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (!data) return NextResponse.json({ error: "Report not found" }, { status: 404 });
  return NextResponse.json({ unlocked: !isLockedSample(data) });
}

/**
 * POST /api/unlock-report  { videoId }
 *
 * Opens a free sample report in full by spending one regular credit.
 * - 200 { ok, alreadyUnlocked, remaining }  the report is open
 * - 402 { needsCredit }                      no credit yet — show the prices
 *
 * Safe to call twice: the unlock is claimed before the credit is spent, so a
 * double tap or a retry can never charge two credits for one report.
 */
export async function POST(request: NextRequest) {
  try {
    const limit = rateLimit(clientKey(request, "unlock-report"), { max: 30, windowMs: 10 * 60 * 1000 });
    if (!limit.ok) {
      return NextResponse.json(
        { error: "Too many requests" },
        { status: 429, headers: { "Retry-After": String(limit.retryAfterSec) } }
      );
    }

    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Not authenticated" }, { status: 401 });

    const body = await request.json().catch(() => ({}));
    const videoId = typeof body.videoId === "string" ? body.videoId : "";
    if (!UUID.test(videoId)) return NextResponse.json({ error: "Missing report id" }, { status: 400 });

    const serviceClient = await createServiceClient();
    const result = await unlockSampleReport(serviceClient, user.id, videoId, user.email);

    if (result.ok) return NextResponse.json(result);
    if (result.reason === "needs_credit") {
      return NextResponse.json({ ok: false, needsCredit: true, error: result.message }, { status: 402 });
    }
    if (result.reason === "not_found") {
      return NextResponse.json({ ok: false, error: result.message }, { status: 404 });
    }
    console.error("unlock-report failed:", result.message);
    return NextResponse.json({ ok: false, error: "Could not unlock the report. Nothing was charged." }, { status: 500 });
  } catch (err) {
    console.error("unlock-report error:", err);
    return NextResponse.json({ ok: false, error: "Internal error" }, { status: 500 });
  }
}
