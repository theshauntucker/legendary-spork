import { NextResponse } from "next/server";

/**
 * RETIRED Dec 15 2026.
 *
 * Used to read an uploaded video file and write a simulated analysis for it
 * (hard-coded feedback text, scores generated from the video id).
 *
 * Nothing in the site or the iPhone app has called this since the upload flow
 * moved to on-device frame extraction (/api/analyze), but it was still live
 * and any signed-in account could call it directly. The old path it belonged
 * to did two things RoutineX promises never to do:
 *   1. it accepted the whole video file into storage ("your video never
 *      leaves your device"), and
 *   2. it saved a canned, made-up score as if it were a real report
 *      (never manufacture a score), without using a credit.
 * The only way to get a report is /api/analyze -> /api/process.
 */
export async function POST() {
  return NextResponse.json(
    { error: "This endpoint has been retired. Upload a routine at routinex.org/upload." },
    { status: 410 }
  );
}
