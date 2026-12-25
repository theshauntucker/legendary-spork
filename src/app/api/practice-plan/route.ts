import { isLockedSample } from "@/lib/sample-report";
import { NextRequest, NextResponse } from "next/server";
import { createClient, createServiceClient } from "@/lib/supabase/server";
import { getStripe } from "@/lib/stripe";
import { isNativeIosShell } from "@/lib/native-shell";
import { isSeasonMember, generateAndSavePlan } from "@/lib/practice-plan";

export const dynamic = "force-dynamic";
export const maxDuration = 300; // plan generation runs inline for members

const ADMIN_EMAIL = process.env.ADMIN_EMAIL || "22tucker22@comcast.net";

/** What the customer sees when a plan fails. Never the raw model error. */
const PLAN_FAILED =
  "We couldn't build the plan just now. You won't be charged again — tap Try again in a minute.";

/**
 * GET /api/practice-plan?videoId=... — status poll for the plan viewer.
 */
export async function GET(request: NextRequest) {
  const videoId = request.nextUrl.searchParams.get("videoId");
  if (!videoId) return NextResponse.json({ error: "Missing videoId" }, { status: 400 });

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Not authenticated" }, { status: 401 });

  const serviceClient = await createServiceClient();
  const { data: plan } = await serviceClient
    .from("practice_plans")
    .select("id, status, content, error, updated_at")
    .eq("video_id", videoId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!plan) return NextResponse.json({ status: "none" });
  // A run that died mid-way would otherwise leave this page on a spinner for
  // good. Report it as failed so the customer gets the (free) Try again button.
  const lastTouched = plan.updated_at ? new Date(plan.updated_at as string).getTime() : 0;
  const died = plan.status === "generating" && Date.now() - lastTouched > (maxDuration + 30) * 1000;
  return NextResponse.json({
    status: died ? "error" : plan.status,
    content: plan.status === "ready" ? plan.content : null,
  });
}

/**
 * POST /api/practice-plan { videoId }
 *
 * Season Members + admin: generate immediately (included in membership).
 * Everyone else: create a $4.99 Stripe checkout; the webhook queues generation
 * after payment. Never grants analysis credits — this is a content purchase.
 */
export async function POST(request: NextRequest) {
  try {
    const { videoId } = await request.json();
    if (!videoId) return NextResponse.json({ error: "Missing videoId" }, { status: 400 });

    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Not authenticated" }, { status: 401 });

    const serviceClient = await createServiceClient();

    // The video must belong to this user and be analyzed
    const { data: video } = await serviceClient
      .from("videos")
      .select("id, user_id, status, dancer_id")
      .eq("id", videoId)
      .eq("user_id", user.id)
      .single();

    if (!video) return NextResponse.json({ error: "Routine not found" }, { status: 404 });
    {
      const { data: sampleRow } = await serviceClient
        .from("analyses")
        .select("is_sample, unlocked_at")
        .eq("video_id", videoId)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (isLockedSample(sampleRow)) {
        return NextResponse.json({ error: "Unlock the full report first — the plan is built from it." }, { status: 402 });
      }
    }
    if (video.status !== "analyzed") {
      return NextResponse.json({ error: "Analysis not finished yet" }, { status: 400 });
    }

    // Existing plan?
    const { data: existing } = await serviceClient
      .from("practice_plans")
      .select("id, status, updated_at")
      .eq("video_id", videoId)
      .maybeSingle();

    if (existing?.status === "ready") {
      return NextResponse.json({ status: "ready" });
    }
    // A run that is genuinely under way. One that has shown no sign of life for
    // longer than this function may run has died: let it be started again.
    const lastTouched = existing?.updated_at ? new Date(existing.updated_at as string).getTime() : 0;
    const runIsAlive = Date.now() - lastTouched < (maxDuration + 30) * 1000;
    if (existing?.status === "generating" && runIsAlive) {
      return NextResponse.json({ status: "generating" });
    }
    // "queued" means the webhook already confirmed payment (or a member run
    // was interrupted) — generate now, no further payment gate.
    //
    // "error" and a dead "generating" get the same treatment. A plan only ever
    // reaches generation after it was paid for or included, so a failed one is
    // still owed. Until Dec 15 2026 "Try again" on a failed PAID plan fell
    // through to the checkout below and asked the customer to pay a second time.
    if (
      existing?.status === "queued" ||
      existing?.status === "error" ||
      existing?.status === "generating"
    ) {
      const result = await generateAndSavePlan(serviceClient, existing.id);
      if (!result.ok) console.error("Practice plan retry failed:", existing.id, result.error);
      return NextResponse.json(
        result.ok ? { status: "ready" } : { status: "error", error: PLAN_FAILED },
        result.ok ? undefined : { status: 500 }
      );
    }

    const isAdmin = user.email === ADMIN_EMAIL;
    const member = isAdmin || (await isSeasonMember(serviceClient, user.id));

    // ── Included for Season Members: generate right now ─────────────────────
    if (member) {
      let planId = existing?.id as string | undefined;
      if (planId) {
        await serviceClient
          .from("practice_plans")
          .update({
            status: "queued",
            source: isAdmin ? "admin" : "subscription",
            error: null,
            updated_at: new Date().toISOString(),
          })
          .eq("id", planId);
      } else {
        const { data: created, error: insErr } = await serviceClient
          .from("practice_plans")
          .insert({
            user_id: user.id,
            video_id: videoId,
            dancer_id: video.dancer_id ?? null,
            status: "queued",
            source: isAdmin ? "admin" : "subscription",
          })
          .select("id")
          .single();
        if (insErr || !created) throw insErr || new Error("Plan insert failed");
        planId = created.id;
      }

      const result = await generateAndSavePlan(serviceClient, planId!);
      if (!result.ok) {
        console.error("Practice plan generation failed:", planId, result.error);
        return NextResponse.json({ status: "error", error: PLAN_FAILED }, { status: 500 });
      }
      return NextResponse.json({ status: "ready" });
    }

    // Inside the iPhone app a digital purchase has to go through Apple, and the
    // plan on its own is not one of our App Store products. There it comes with
    // Season Member, which is.
    if (await isNativeIosShell()) return NextResponse.json({ status: "member_only" });

    // ── À la carte: $4.99 through Stripe ────────────────────────────────────
    const stripe = getStripe();
    const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || "https://routinex.org";

    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      payment_method_types: ["card"],
      customer_email: user.email,
      metadata: {
        user_id: user.id,
        payment_type: "practice_plan",
        video_id: videoId,
      },
      line_items: [
        {
          price_data: {
            currency: "usd",
            product_data: {
              name: "RoutineX — Personalized Practice Plan",
              description:
                "A 2-week home practice plan built from this routine's judge report — every drill traces to a specific judge's note. Included free with Season Membership.",
            },
            unit_amount: 499, // $4.99
          },
          quantity: 1,
        },
      ],
      success_url: `${baseUrl}/practice-plan/${videoId}?paid=1`,
      cancel_url: `${baseUrl}/analysis/${videoId}`,
    });

    // Track the pending purchase so the webhook can find and queue it
    if (existing?.id) {
      await serviceClient
        .from("practice_plans")
        .update({
          status: "pending_payment",
          source: "purchase",
          stripe_session_id: session.id,
          error: null,
          updated_at: new Date().toISOString(),
        })
        .eq("id", existing.id);
    } else {
      await serviceClient.from("practice_plans").insert({
        user_id: user.id,
        video_id: videoId,
        dancer_id: video.dancer_id ?? null,
        status: "pending_payment",
        source: "purchase",
        stripe_session_id: session.id,
      });
    }

    return NextResponse.json({ status: "checkout", url: session.url });
  } catch (err) {
    console.error("Practice plan route error:", err);
    return NextResponse.json({ error: "Failed to start practice plan" }, { status: 500 });
  }
}
