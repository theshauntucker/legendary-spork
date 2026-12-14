import { NextRequest, NextResponse } from "next/server";
import { createClient, createServiceClient } from "@/lib/supabase/server";
import { clientKey, rateLimit } from "@/lib/internal-auth";
import { UTM_COOKIE, decodeFirstTouch } from "@/lib/attribution";

export const dynamic = "force-dynamic";

/** Only a brand-new account can be attributed. Older accounts are left alone. */
const NEW_ACCOUNT_WINDOW_MS = 24 * 60 * 60 * 1000;

/**
 * POST /api/attribution
 *
 * Called once, right after signup. Copies the visitor's first-touch campaign
 * tags (the `rx_utm` cookie set by the middleware) onto their signup record.
 *
 * - No cookie: nothing is stored. The account simply has no tag.
 * - First write wins: a second call never changes the stored source.
 * - Tracking only. It never blocks signup and never touches credits.
 */
export async function POST(request: NextRequest) {
  try {
    const limit = rateLimit(clientKey(request, "attribution"), {
      max: 20,
      windowMs: 60 * 60 * 1000,
    });
    if (!limit.ok) return NextResponse.json({ recorded: false });

    const touch = decodeFirstTouch(request.cookies.get(UTM_COOKIE)?.value);
    if (!touch) return NextResponse.json({ recorded: false, reason: "no_tag" });

    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Not authenticated" }, { status: 401 });

    if (Date.now() - new Date(user.created_at).getTime() > NEW_ACCOUNT_WINDOW_MS) {
      return NextResponse.json({ recorded: false, reason: "not_new" });
    }

    const serviceClient = await createServiceClient();
    const { error } = await serviceClient.from("signup_attribution").upsert(
      {
        user_id: user.id,
        utm_source: touch.source,
        utm_medium: touch.medium,
        utm_campaign: touch.campaign,
        utm_content: touch.content,
        utm_term: touch.term,
        landing_path: touch.landingPath,
        referrer_host: touch.referrerHost,
        first_touch_at: touch.at ? new Date(touch.at).toISOString() : null,
      },
      { onConflict: "user_id", ignoreDuplicates: true }
    );
    if (error) {
      console.error("Signup attribution write failed:", error);
      return NextResponse.json({ recorded: false });
    }
    return NextResponse.json({ recorded: true });
  } catch (err) {
    console.error("Signup attribution error:", err);
    return NextResponse.json({ recorded: false }); // never fail the signup flow
  }
}
