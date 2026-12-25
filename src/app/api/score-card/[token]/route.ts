import { NextRequest, NextResponse } from "next/server";
import { readLink } from "@/lib/signed-link";
import { loadSharedRoutine } from "@/lib/shared-score";
import { scoreCardImage } from "@/lib/score-card";

export const dynamic = "force-dynamic";

/** GET /api/score-card/<token>?size=story|preview : the picture of one score, as a PNG. */
export async function GET(request: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const videoId = readLink("score", token.replace(/\.png$/, ""));
  const routine = videoId ? await loadSharedRoutine(videoId) : null;
  if (!routine) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return scoreCardImage(routine, request.nextUrl.searchParams.get("size") === "preview" ? "preview" : "story");
}
