import { NextRequest, NextResponse } from "next/server";
import { clientKey, rateLimit } from "@/lib/internal-auth";
import { isIntroOfferEligible } from "@/lib/credits";
import { PARENT_OFFERS, settleParentCheckout, type ParentOffer } from "@/lib/parent-checkout";
import { loadSharedRoutine } from "@/lib/shared-score";
import { readLink } from "@/lib/signed-link";
import { getStripe } from "@/lib/stripe";
import { createServiceClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

/**
 * POST { token, offer }  start a card payment for the routine this link is for.
 * GET  ?token=&session_id=  has it gone through? Settles the sale if so.
 *
 * No login. The only thing trusted from the browser is the signed token; the
 * account that gets the credits is looked up from it on the server.
 */
export async function POST(request: NextRequest) {
  const limit = rateLimit(clientKey(request, "parent-checkout"), { max: 12, windowMs: 10 * 60 * 1000 });
  if (!limit.ok) return NextResponse.json({ error: "Too many tries. Give it a few minutes." }, { status: 429 });

  try {
    const body = (await request.json().catch(() => ({}))) as { token?: string; offer?: string };
    const videoId = readLink("parent", body.token ?? "");
    const routine = videoId ? await loadSharedRoutine(videoId) : null;
    if (!videoId || !routine) return NextResponse.json({ error: "This link isn't valid any more. Ask for a new one." }, { status: 404 });
    if (!routine.locked) return NextResponse.json({ error: "This report is already open.", open: true }, { status: 409 });

    const svc = await createServiceClient();
    const pick: ParentOffer = body.offer === "pack" ? "pack" : (await isIntroOfferEligible(svc, routine.userId)) ? "intro" : "single";
    const offer = PARENT_OFFERS[pick];
    const { data: row } = await svc.from("user_credits").select("referral_code").eq("user_id", routine.userId).maybeSingle();

    const base = process.env.NEXT_PUBLIC_BASE_URL || "https://routinex.org";
    const session = await getStripe().checkout.sessions.create({
      mode: "payment",
      payment_method_types: ["card"],
      metadata: {
        user_id: routine.userId,
        payment_type: offer.paymentType,
        unlock_video_id: videoId,
        paid_by: "parent_link",
        ...(row?.referral_code ? { referral_code: String(row.referral_code).toUpperCase() } : {}),
      },
      line_items: [
        {
          price_data: { currency: "usd", product_data: { name: offer.name, description: offer.description }, unit_amount: offer.cents },
          quantity: 1,
        },
      ],
      success_url: `${base}/for/${body.token}?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${base}/for/${body.token}`,
    });
    return NextResponse.json({ url: session.url });
  } catch (err) {
    console.error("parent-checkout failed:", err);
    return NextResponse.json({ error: "The payment page didn't open. Nothing was charged. Try again." }, { status: 500 });
  }
}

export async function GET(request: NextRequest) {
  const videoId = readLink("parent", request.nextUrl.searchParams.get("token") ?? "");
  if (!videoId) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const sessionId = request.nextUrl.searchParams.get("session_id") ?? "";
  const svc = await createServiceClient();
  try {
    if (/^cs_[A-Za-z0-9_]{10,200}$/.test(sessionId)) await settleParentCheckout(svc, sessionId, videoId);
  } catch (err) {
    console.error("parent-checkout settle failed (webhook will finish it):", err);
  }
  const routine = await loadSharedRoutine(videoId);
  return NextResponse.json({ open: !!routine && !routine.locked });
}
