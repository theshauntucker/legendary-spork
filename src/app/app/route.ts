import { NextRequest, NextResponse } from "next/server";
import { APP_STORE_URL } from "@/lib/app-store";

/**
 * routinex.org/app: one short link to give out anywhere (bio, flyer, email,
 * a coach reading it aloud). iPhone and iPad go to the App Store; everything
 * else gets the download page, which works on Android and has a code to scan.
 * ?from= is kept as Apple's campaign tag so App Analytics can tell links apart.
 */
export function GET(request: NextRequest) {
  const from = (request.nextUrl.searchParams.get("from") || "link").replace(/[^a-z0-9_-]/gi, "").slice(0, 30);
  const ua = request.headers.get("user-agent") ?? "";
  if (/iPhone|iPad|iPod/.test(ua)) {
    return NextResponse.redirect(`${APP_STORE_URL}?ct=${encodeURIComponent(from)}&mt=8`, 302);
  }
  return NextResponse.redirect(new URL(`/download?from=${encodeURIComponent(from)}`, request.nextUrl.origin), 302);
}
