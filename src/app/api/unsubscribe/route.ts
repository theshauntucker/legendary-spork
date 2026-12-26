import { NextRequest, NextResponse } from "next/server";
import { setOptedOut } from "@/lib/email-optout";
import { readLink } from "@/lib/signed-link";
import { createServiceClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

/**
 * POST /api/unsubscribe — from the page's button ({ token, on }) and from the
 * one-click "Unsubscribe" mail apps show (?t=token, no body we need).
 * GET only sends people to the page: mail scanners open every link in an
 * email, and a scanner must not be able to unsubscribe anybody.
 */
export async function POST(request: NextRequest) {
  const body = (await request.json().catch(() => null)) as { token?: string; on?: boolean } | null;
  const userId = readLink("emails", body?.token ?? request.nextUrl.searchParams.get("t") ?? "");
  if (!userId) return NextResponse.json({ error: "This link isn't valid." }, { status: 400 });
  const ok = await setOptedOut(await createServiceClient(), userId, !body?.on);
  return NextResponse.json({ ok }, { status: ok ? 200 : 500 });
}

export function GET(request: NextRequest) {
  const token = (request.nextUrl.searchParams.get("t") ?? "").replace(/[^\w-]/g, "");
  return NextResponse.redirect(new URL(token ? `/unsubscribe/${token}` : "/", request.nextUrl.origin));
}
