import { NextResponse } from "next/server";

// Retired. Routines are uploaded at /upload, which extracts frames on the
// device and sends them to /api/analyze. The video file itself is never sent.
export async function POST() {
  return NextResponse.json(
    {
      error: "This upload endpoint has been retired. Upload a routine at routinex.org/upload.",
      redirect: "/upload",
    },
    { status: 410 }
  );
}
