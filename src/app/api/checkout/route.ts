import { NextRequest, NextResponse } from "next/server";
import { getStripe } from "@/lib/stripe";
import { createClient, createServiceClient } from "@/lib/supabase/server";
import { isIntroOfferEligible } from "@/lib/credits";
import { SPOTLIGHT_PRICE_CENTS } from "@/lib/spotlight/fulfill";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const stripe = getStripe();
    const baseUrl =
      process.env.NEXT_PUBLIC_BASE_URL || "https://routinex.org";

    const body = await request.json().catch(() => ({}));
    const type = body.type || "single"; // "intro"=$0.99 (1, once), "single"=$1.99 (1), "bogo"=$2.99 (2), "pack"=$9.99 (5)
    const referralCode = body.referralCode || null;
    // Bought from a locked sample report: come back to that report and open it.
    const unlockVideoId =
      typeof body.unlockVideoId === "string" &&
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(body.unlockVideoId)
        ? body.unlockVideoId
        : null;
    // Season Member bought from a practice plan page: come back and build it.
    const planVideoId =
      typeof body.planVideoId === "string" &&
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(body.planVideoId)
        ? body.planVideoId
        : null;
    const unlockQs = unlockVideoId ? `&unlock=${unlockVideoId}` : planVideoId ? `&plan=${planVideoId}` : "";
    // Also on the sale itself, so the webhook opens the report when the buyer
    // closes the tab instead of coming back.
    const unlockMeta: Record<string, string> = unlockVideoId ? { unlock_video_id: unlockVideoId } : {};
    const cancelUrl = unlockVideoId
      ? `${baseUrl}/analysis/${unlockVideoId}`
      : planVideoId
        ? `${baseUrl}/practice-plan/${planVideoId}`
        : `${baseUrl}/dashboard`;

    // Get the authenticated user — required for payment tracking
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    // ── 99¢ intro offer — one per account, first purchase only ─────────────
    // Ladder: free first analysis → 99¢ second → regular pricing. The UI only
    // shows the intro card to eligible users; this is the server-side gate so
    // nobody can replay it.
    const isIntro = type === "intro";
    if (isIntro) {
      const svc = await createServiceClient();
      const eligible = await isIntroOfferEligible(svc, user.id, user.email);
      if (!eligible) {
        return NextResponse.json(
          { error: "The 99¢ intro offer has already been used on this account.", code: "INTRO_USED" },
          { status: 409 }
        );
      }
    }

    // Look up the user's referral code from their account if not passed
    let effectiveReferralCode = referralCode;
    if (!effectiveReferralCode) {
      const svc = await createServiceClient();
      const { data: creditRow } = await svc
        .from("user_credits")
        .select("referral_code")
        .eq("user_id", user.id)
        .maybeSingle();
      if (creditRow?.referral_code) {
        effectiveReferralCode = creditRow.referral_code;
      }
    }

    // ── RoutineX Spotlight — $14.99 one-dancer coaching report ──────────────
    // Separate credit pool; the success page lands on the Spotlight upload
    // flow (not /success) and its verify route settles the purchase.
    if (type === "spotlight") {
      const spotlightSession = await stripe.checkout.sessions.create({
        mode: "payment",
        payment_method_types: ["card"],
        customer_email: user.email,
        metadata: {
          user_id: user.id,
          payment_type: "spotlight",
          ...(effectiveReferralCode ? { referral_code: effectiveReferralCode.toUpperCase() } : {}),
        },
        line_items: [
          {
            price_data: {
              currency: "usd",
              product_data: {
                name: "RoutineX Spotlight — Full Dancer Breakdown",
                description:
                  "A private, in-depth technique report for one dancer: 60–80 frames tracked, coaching lines drawn on her own frames, measured angles, priorities, drills and a four-week plan, delivered as a PDF. Your video never leaves your device. Email us what was off and we credit your account.",
              },
              unit_amount: SPOTLIGHT_PRICE_CENTS,
            },
            quantity: 1,
          },
        ],
        success_url: `${baseUrl}/spotlight/new?session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${baseUrl}/spotlight`,
      });
      return NextResponse.json({ url: spotlightSession.url });
    }

    const isPack = type === "pack";
    const isSubscription = type === "subscription";

    // ── Season Member subscription — $4.99/month, 4 analyses ───────────────
    if (isSubscription) {
      const subSession = await stripe.checkout.sessions.create({
        mode: "subscription",
        payment_method_types: ["card"],
        customer_email: user.email,
        metadata: {
          user_id: user.id,
          payment_type: "subscription",
          ...unlockMeta,
          ...(effectiveReferralCode ? { referral_code: effectiveReferralCode.toUpperCase() } : {}),
        },
        line_items: [
          {
            price_data: {
              currency: "usd",
              product_data: {
                name: "RoutineX — Season Member",
                description: "4 full dance or cheer reports a month, with practice plans and the Season Tracker. Rate locked for as long as you stay subscribed. Renews monthly until you cancel, any time. Email us what was off and we credit your account.",
              },
              unit_amount: 499, // $4.99/month
              recurring: { interval: "month" },
            },
            quantity: 1,
          },
        ],
        subscription_data: {
          metadata: {
            user_id: user.id,
            payment_type: "subscription",
          },
        },
        success_url: `${baseUrl}/success?session_id={CHECKOUT_SESSION_ID}&type=subscription${unlockQs}`,
        cancel_url: cancelUrl,
      });
      return NextResponse.json({ url: subSession.url });
    }

    // ── One-time purchases ────────────────────────────────────────────────────
    const isBogo = type === "bogo";
    const productConfig = isIntro
      ? {
          name: "RoutineX — your first full report",
          description: "One full dance or cheer report at the first-report price. Your video never leaves your device; only still frames are analyzed. Email us what was off and we credit your account.",
          unit_amount: 99, // $0.99
          payment_type: "intro",
        }
      : isPack
      ? {
          name: "RoutineX — Competition Pack (5 full reports)",
          description: "5 full dance or cheer reports. They never expire. Your video never leaves your device; only still frames are analyzed. Email us what was off and we credit your account.",
          unit_amount: 999, // $9.99
          payment_type: "video_analysis",
        }
      : isBogo
      ? {
          name: "RoutineX — Buy One Get One (2 Analyses)",
          description: "Buy one analysis, get one free — 2 full AI-powered dance routine analyses for $2.99 ($1.50 each). Your video never leaves your device — only still-frame thumbnails are analyzed. Email us what was off and we credit your account.",
          unit_amount: 299, // $2.99
          payment_type: "bogo",
        }
      : {
          name: "RoutineX — One full report",
          description: "One dance or cheer routine scored in full: every judge note, the ranked fixes with drills, and a PDF. Your video never leaves your device; only still frames are analyzed. Email us what was off and we credit your account.",
          unit_amount: 199, // $1.99
          payment_type: "single",
        };

    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      payment_method_types: ["card"],
      customer_email: user.email,
      metadata: {
        user_id: user.id,
        payment_type: productConfig.payment_type,
        ...unlockMeta,
        ...(effectiveReferralCode ? { referral_code: effectiveReferralCode.toUpperCase() } : {}),
      },
      line_items: [
        {
          price_data: {
            currency: "usd",
            product_data: {
              name: productConfig.name,
              description: productConfig.description,
            },
            unit_amount: productConfig.unit_amount,
          },
          quantity: 1,
        },
      ],
      success_url: `${baseUrl}/success?session_id={CHECKOUT_SESSION_ID}${unlockQs}`,
      cancel_url: cancelUrl,
    });

    return NextResponse.json({ url: session.url });
  } catch (err) {
    console.error("Stripe checkout error:", err);
    return NextResponse.json(
      { error: "Failed to create checkout session" },
      { status: 500 }
    );
  }
}
