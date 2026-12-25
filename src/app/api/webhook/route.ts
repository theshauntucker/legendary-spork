import { NextRequest, NextResponse } from "next/server";
import { fulfillSpotlightPurchase, SPOTLIGHT_PRICE_CENTS } from "@/lib/spotlight/fulfill";
import { getStripe } from "@/lib/stripe";
import {
  applyPaymentCredits,
  resetSubscriptionCredits,
  grantSubscriptionCycle,
  markSubscriptionExpires,
  BETA_CREDITS,
  SUBSCRIPTION_CREDITS,
} from "@/lib/credits";
import { createServiceClient } from "@/lib/supabase/server";
import { fulfillReferralOnPayment } from "@/lib/referral-fulfillment";
import {
  notifyPayment,
  notifyPaymentFailed,
  notifySubscriptionCanceled,
  notifyWebhookError,
} from "@/lib/notifications";
import { sendWelcomeOnce } from "@/lib/welcome";
import { openPurchasedReport } from "@/lib/parent-checkout";
import { runAfter } from "@/lib/background";
import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Welcome email on a customer's first completed payment. The once-only rule
 * and the "is this a new customer" rule live in lib/welcome.ts so the Stripe
 * and App Store paths behave the same. Relies on the calling path having
 * already inserted its payments row. Never rolls back credits.
 */
async function maybeSendWelcomeEmail(
  serviceClient: SupabaseClient,
  userId: string,
  customerEmail: string,
  paymentType: string
) {
  await sendWelcomeOnce(serviceClient, userId, paymentType, customerEmail);
}

/** Best email we can put on an owner alert for this account. */
async function emailForUser(serviceClient: SupabaseClient, userId: string, fallback?: string | null): Promise<string> {
  if (fallback && fallback.includes("@")) return fallback;
  try {
    const { data } = await serviceClient.auth.admin.getUserById(userId);
    return data?.user?.email || userId;
  } catch {
    return userId;
  }
}

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const body = await request.text();
  const signature = request.headers.get("stripe-signature");

  if (!signature) {
    return NextResponse.json({ error: "No signature" }, { status: 400 });
  }

  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!webhookSecret) {
    console.error("STRIPE_WEBHOOK_SECRET not set");
    return NextResponse.json(
      { error: "Webhook not configured" },
      { status: 500 }
    );
  }

  const stripe = getStripe();
  let event;

  try {
    event = stripe.webhooks.constructEvent(body, signature, webhookSecret);
  } catch (err) {
    console.error("Webhook signature verification failed:", err);
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  // Entry-point breadcrumb — makes it trivial to correlate errors below with
  // the event that triggered them in Vercel logs.
  console.log(`Webhook: received ${event.type} (event_id=${event.id})`);

  // ── Subscription renewal — RESET credits to 10 each billing cycle ──────────
  // Use-it-or-lose-it semantics: monthly refresh zeros out used_credits and
  // sets total=10. Unused credits from the prior period don't roll over, so
  // a user can never accumulate credits beyond one month's allowance.
  // ── A renewal charge failed — tell the founder while it can still be saved ──
  // Stripe keeps retrying the card and only cancels after the last retry, so
  // nothing changes for the customer here. This is an alert, nothing else.
  if (event.type === "invoice.payment_failed") {
    const failed = event.data.object as {
      subscription?: string;
      customer?: string;
      customer_email?: string;
      id?: string;
      amount_due?: number;
      attempt_count?: number;
      billing_reason?: string;
      next_payment_attempt?: number | null;
      subscription_details?: { metadata?: Record<string, string> };
    };
    const failedMeta = failed.subscription_details?.metadata || {};
    // Studio subscriptions carry studio_id, not user_id; they are set up by hand.
    if (failedMeta.payment_type !== "studio_subscription") {
      const serviceClient = await createServiceClient();
      let failedUserId = failedMeta.user_id || "";
      if (!failedUserId && failed.customer) {
        const { data: match } = await serviceClient
          .from("subscriptions")
          .select("user_id")
          .eq("stripe_customer_id", failed.customer)
          .maybeSingle();
        failedUserId = match?.user_id || "";
      }
      const who = failedUserId
        ? await emailForUser(serviceClient, failedUserId, failed.customer_email)
        : failed.customer_email || failed.customer || "unknown customer";
      const amount = ((failed.amount_due || 0) / 100).toFixed(2);
      const next = failed.next_payment_attempt
        ? `Stripe retries on ${new Date(failed.next_payment_attempt * 1000).toLocaleDateString("en-US", { timeZone: "America/Los_Angeles", month: "long", day: "numeric" })}.`
        : "Stripe has no more retries scheduled.";
      runAfter("payment-failed alert", () =>
        notifyPaymentFailed(
          who,
          failedUserId || "unknown",
          `${failed.billing_reason === "subscription_cycle" ? "Monthly renewal" : "Payment"} of $${amount} did not go through (attempt ${failed.attempt_count ?? 1}). ${next}`,
          "Stripe (web)",
          failed.id ? `${failed.id}/${failed.attempt_count ?? 1}` : undefined
        )
      );
    }
    return NextResponse.json({ received: true });
  }

  if (event.type === "invoice.payment_succeeded") {
    const invoice = event.data.object as {
      id?: string;
      subscription?: string;
      customer?: string;
      customer_email?: string;
      amount_paid?: number;
      billing_reason?: string;
      period_start?: number; // unix seconds
      period_end?: number;   // unix seconds
      lines?: { data?: Array<{ period?: { start: number; end: number } }> };
      subscription_details?: { metadata?: Record<string, string> };
    };

    // Only process subscription renewals (not the first invoice — that's handled by checkout.session.completed)
    if (invoice.billing_reason === "subscription_cycle") {
      const subMetadata = invoice.subscription_details?.metadata || {};
      let userId = subMetadata.user_id;

      // Best-effort period extraction: invoice.lines[0].period is the cycle
      // the credits are for; fall back to invoice.period_* then to a 30-day
      // window anchored on "now" if Stripe didn't send them (never happens
      // in practice — defensive).
      const line = invoice.lines?.data?.[0];
      const periodStartSec = line?.period?.start ?? invoice.period_start ?? Math.floor(Date.now() / 1000);
      const periodEndSec = line?.period?.end ?? invoice.period_end ?? Math.floor(Date.now() / 1000) + 30 * 86400;
      const periodStart = new Date(periodStartSec * 1000);
      const periodEnd = new Date(periodEndSec * 1000);

      // Fallback 1 — lookup by stripe_customer_id if no metadata.user_id.
      // Covers manually-reconciled subs (e.g. Jody) where Stripe never saw
      // our metadata. Fallback 2 — lookup by stripe_subscription_id if we
      // have that but no customer match.
      if (!userId && invoice.customer) {
        const serviceClient = await createServiceClient();
        const { data: match } = await serviceClient
          .from("subscriptions")
          .select("user_id")
          .eq("stripe_customer_id", invoice.customer)
          .maybeSingle();
        if (match?.user_id) {
          userId = match.user_id;
          console.log(
            `Webhook renewal: matched user ${userId} via stripe_customer_id=${invoice.customer} (no metadata)`
          );
        }
      }
      if (!userId && invoice.subscription) {
        const serviceClient = await createServiceClient();
        const { data: match } = await serviceClient
          .from("subscriptions")
          .select("user_id")
          .eq("stripe_subscription_id", invoice.subscription)
          .maybeSingle();
        if (match?.user_id) {
          userId = match.user_id;
          console.log(
            `Webhook renewal: matched user ${userId} via stripe_subscription_id=${invoice.subscription}`
          );
        }
      }

      if (userId) {
        const serviceClient = await createServiceClient();
        try {
          // Idempotency guard — if user_credits.billing_period_start already
          // matches this invoice's period_start, the cycle was already
          // credited (Stripe retried the event, or a manual reconciliation
          // ran first). Skip the reset to avoid wiping credits the user
          // already used this period.
          const { data: existingCredits } = await serviceClient
            .from("user_credits")
            .select("billing_period_start, credit_source")
            .eq("user_id", userId)
            .maybeSingle();

          const periodAlreadyCredited =
            existingCredits?.credit_source === "subscription" &&
            existingCredits?.billing_period_start &&
            Math.abs(
              new Date(existingCredits.billing_period_start).getTime() -
                periodStart.getTime()
            ) < 60_000;

          if (periodAlreadyCredited) {
            console.log(
              `Webhook: renewal cycle ${periodStart.toISOString()} already credited for ${userId} — skipping reset (idempotent re-fire)`
            );
          } else {
            await resetSubscriptionCredits(
              serviceClient,
              userId,
              SUBSCRIPTION_CREDITS,
              periodStart,
              periodEnd
            );
            console.log(
              `Webhook: Reset subscription credits for ${userId} → ${SUBSCRIPTION_CREDITS} (cycle ${periodStart.toISOString()} → ${periodEnd.toISOString()})`
            );
          }

          // Sync subscription status
          await serviceClient.from("subscriptions").upsert(
            {
              user_id: userId,
              stripe_subscription_id: invoice.subscription || null,
              stripe_customer_id: invoice.customer || null,
              status: "active",
              current_period_start: periodStart.toISOString(),
              current_period_end: periodEnd.toISOString(),
              cancel_at_period_end: false,
              updated_at: new Date().toISOString(),
            },
            { onConflict: "user_id" }
          );

          // Record renewal payment (no throw — ancillary)
          await serviceClient.from("payments").insert({
            user_id: userId,
            stripe_session_id: invoice.subscription
              ? `${invoice.subscription}_${periodStartSec}`
              : `renewal_${Date.now()}`,
            payment_type: "subscription_renewal",
            amount_cents: invoice.amount_paid || 499,
            currency: "usd",
            status: "completed",
            credits_granted: SUBSCRIPTION_CREDITS,
          }).then(({ error }) => {
            if (error && error.code !== "23505") console.error("Renewal payment insert error:", error);
          });

          // Tell the founder. A monthly renewal used to arrive in silence:
          // recurring revenue was the one kind of payment with no email.
          if (!periodAlreadyCredited) {
            const renewedUserId = userId;
            const renewedAmount = invoice.amount_paid || 499;
            const renewalEmail = invoice.customer_email;
            const renewalKey = invoice.id;
            runAfter("renewal alert", async () =>
              notifyPayment(
                await emailForUser(serviceClient, renewedUserId, renewalEmail),
                renewedUserId,
                "subscription_renewal",
                renewedAmount,
                { via: "Stripe (web)", dedupeKey: renewalKey }
              )
            );
          }
        } catch (err) {
          console.error("Webhook: Failed to reset renewal credits:", {
            error: err instanceof Error ? err.message : String(err),
            stack: err instanceof Error ? err.stack : undefined,
            eventId: event.id,
            userId,
            subscriptionId: invoice.subscription,
            customerId: invoice.customer,
            billingReason: invoice.billing_reason,
          });
          return NextResponse.json({ error: "Renewal credit refresh failed" }, { status: 500 });
        }
      } else {
        console.error(
          "Webhook renewal: could not resolve user_id — metadata missing and no customer/subscription match in DB",
          {
            eventId: event.id,
            subscriptionId: invoice.subscription,
            customerId: invoice.customer,
            metadataKeys: Object.keys(subMetadata),
          }
        );
      }

      // ─── Studio subscription renewal branch (additive) ─────────────────
      // Studio subscriptions set subscription_data.metadata.payment_type =
      // "studio_subscription" and studio_id (NOT user_id), so the Season
      // Member block above no-ops for them. This block handles:
      //   • trial → active transition (bump total_credits from 25 to 50)
      //   • monthly renewal (additive grant of 50, used_credits untouched)
      if (subMetadata.payment_type === "studio_subscription" && subMetadata.studio_id) {
        const studioId = subMetadata.studio_id;
        const serviceClient = await createServiceClient();
        try {
          const { data: pool } = await serviceClient
            .from("studio_credits")
            .select("total_credits, subscription_status")
            .eq("studio_id", studioId)
            .maybeSingle();

          if (!pool) {
            console.error(`Webhook: studio_credits row missing for studio ${studioId}`);
          } else if (pool.subscription_status === "trial") {
            // First real payment after trial — bump pool from 25 to 50 and flip to active
            await serviceClient
              .from("studio_credits")
              .update({
                total_credits: 50,
                subscription_status: "active",
                updated_at: new Date().toISOString(),
              })
              .eq("studio_id", studioId);
            console.log(`Webhook: Studio ${studioId} trial → active, pool bumped to 50`);
          } else {
            // Already active — monthly additive grant of 50, leave used_credits alone
            await serviceClient
              .from("studio_credits")
              .update({
                total_credits: pool.total_credits + 50,
                subscription_status: "active",
                updated_at: new Date().toISOString(),
              })
              .eq("studio_id", studioId);
            console.log(`Webhook: Studio ${studioId} monthly renewal — pool +50`);
          }
        } catch (err) {
          console.error("Webhook: Studio subscription renewal failed:", {
            error: err instanceof Error ? err.message : String(err),
            stack: err instanceof Error ? err.stack : undefined,
            eventId: event.id,
            studioId,
            subscriptionId: invoice.subscription,
            customerId: invoice.customer,
          });
          return NextResponse.json({ error: "Studio renewal failed" }, { status: 500 });
        }
      }
      // ────────────────────────────────────────────────────────────────────
    }
    return NextResponse.json({ received: true });
  }

  if (event.type === "checkout.session.completed") {
    const session = event.data.object;

    const userId = session.metadata?.user_id;
    const paymentType = session.metadata?.payment_type || "beta_access";
    const referralCode = session.metadata?.referral_code || null;

    // ─── Spotlight purchase early branch ─────────────────────────────────
    // $14.99 → one Spotlight credit in its own pool. Must run BEFORE the
    // generic credit branches, which grant 1 analysis credit to unknown types.
    if (paymentType === "spotlight") {
      if (!userId) {
        console.error("Webhook: spotlight session missing user_id", session.id);
        return NextResponse.json({ received: true });
      }
      const serviceClient = await createServiceClient();
      try {
        await fulfillSpotlightPurchase(serviceClient, {
          userId,
          sessionKey: session.id,
          paymentIntent: typeof session.payment_intent === "string" ? session.payment_intent : null,
          amountCents: session.amount_total,
          currency: session.currency,
          referralCode,
        });
        // Always tell the founder, whichever side recorded the sale. (When the
        // customer's return to /spotlight/new settled it first, this call reports
        // "already recorded" — and that used to mean no email for a $14.99 sale.)
        {
          const spotlightUser = userId;
          const spotlightEmail = session.customer_email || session.customer_details?.email;
          const spotlightAmount = session.amount_total || SPOTLIGHT_PRICE_CENTS;
          runAfter("spotlight payment alert", async () =>
            notifyPayment(
              await emailForUser(serviceClient, spotlightUser, spotlightEmail),
              spotlightUser,
              "spotlight",
              spotlightAmount,
              { via: "Stripe (web)", dedupeKey: session.id }
            )
          );
        }
      } catch (err) {
        console.error("Webhook spotlight fulfillment failed:", err);
        return NextResponse.json({ error: "Spotlight fulfillment failed" }, { status: 500 });
      }
      return NextResponse.json({ received: true });
    }

    // ─── Practice Plan purchase early branch ─────────────────────────────
    // $4.99 content purchase — grants ZERO analysis credits. Records the
    // payment, marks the plan queued, and fires generation in the background.
    // Must run BEFORE the credit branches: the generic fallthrough grants
    // 1 credit to unknown payment types.
    if (paymentType === "practice_plan") {
      const videoId = session.metadata?.video_id;
      if (!userId || !videoId) {
        console.error("Webhook: practice_plan session missing user_id/video_id", session.id);
        return NextResponse.json({ received: true });
      }
      const serviceClient = await createServiceClient();
      try {
        // Idempotency on payments
        const { data: existingPay } = await serviceClient
          .from("payments")
          .select("id")
          .eq("stripe_session_id", session.id)
          .maybeSingle();
        if (!existingPay) {
          await serviceClient.from("payments").insert({
            user_id: userId,
            stripe_session_id: session.id,
            stripe_payment_intent:
              typeof session.payment_intent === "string" ? session.payment_intent : null,
            payment_type: "practice_plan",
            amount_cents: session.amount_total || 499,
            currency: session.currency || "usd",
            status: "completed",
            credits_granted: 0,
          }).then(({ error }) => {
            if (error && error.code !== "23505") {
              console.error("Practice plan payment insert error:", error);
            }
          });

          // A Practice Plan sale never emailed the founder. It does now.
          const planUser = userId;
          const planEmail = session.customer_email || session.customer_details?.email;
          const planAmount = session.amount_total || 499;
          runAfter("practice plan payment alert", async () =>
            notifyPayment(
              await emailForUser(serviceClient, planUser, planEmail),
              planUser,
              "practice_plan",
              planAmount,
              { via: "Stripe (web)", dedupeKey: session.id }
            )
          );
        }

        // Mark the plan paid-and-queued. Generation itself is triggered by the
        // plan viewer page (the customer lands there from the success_url and
        // its first poll kicks generation) — never inside this webhook, which
        // must return to Stripe fast to avoid retry storms.
        const { data: planRow } = await serviceClient
          .from("practice_plans")
          .select("id, status")
          .eq("video_id", videoId)
          .eq("user_id", userId)
          .maybeSingle();

        if (planRow && planRow.status !== "ready") {
          await serviceClient
            .from("practice_plans")
            .update({ status: "queued", source: "purchase", updated_at: new Date().toISOString() })
            .eq("id", planRow.id);
        } else if (!planRow) {
          await serviceClient.from("practice_plans").insert({
            user_id: userId,
            video_id: videoId,
            status: "queued",
            source: "purchase",
            stripe_session_id: session.id,
          });
        }
      } catch (err) {
        console.error("Webhook practice_plan handling failed:", err);
        // Plan row stays pending/queued; the viewer page retriggers.
      }
      return NextResponse.json({ received: true });
    }

    // ─── Studio subscription early branch (additive) ─────────────────────
    // Studio checkouts set payment_type="studio_subscription" and studio_id
    // on session metadata (the /studio/signup flow creates the studios row
    // before redirecting to Stripe). This branch sets up the shared pool at
    // 25 credits for the 30-day trial. The existing B2C branches below
    // remain in their original order and are not executed for studio flows.
    if (paymentType === "studio_subscription") {
      const studioId = session.metadata?.studio_id;
      if (!studioId) {
        console.error("Webhook: studio_subscription session missing studio_id", session.id);
        return NextResponse.json({ received: true });
      }
      const serviceClient = await createServiceClient();
      try {
        // Idempotency: if a payments row already exists for this session, skip.
        const { data: existing } = await serviceClient
          .from("payments")
          .select("id")
          .eq("stripe_session_id", session.id)
          .maybeSingle();

        if (!existing) {
          await serviceClient.from("payments").insert({
            user_id: userId,
            stripe_session_id: session.id,
            stripe_payment_intent:
              typeof session.payment_intent === "string" ? session.payment_intent : null,
            payment_type: "studio_subscription",
            amount_cents: session.amount_total || 0,
            currency: session.currency || "usd",
            status: "completed",
            credits_granted: 25,
          }).then(({ error }) => {
            if (error && error.code !== "23505") {
              console.error("Studio payment insert error:", error);
            }
          });
        }

        // Upsert the studio_credits pool: trial starts with 25 credits, bumps
        // to 50 on first invoice.payment_succeeded (billing_reason=cycle).
        const trialEndsAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
        const subscriptionId =
          typeof session.subscription === "string" ? session.subscription : null;

        const { error: upsertError } = await serviceClient
          .from("studio_credits")
          .upsert(
            {
              studio_id: studioId,
              total_credits: 25,
              used_credits: 0,
              trial_ends_at: trialEndsAt,
              subscription_status: "trial",
              stripe_subscription_id: subscriptionId,
              updated_at: new Date().toISOString(),
            },
            { onConflict: "studio_id" }
          );

        if (upsertError) {
          throw new Error(`studio_credits upsert failed: ${upsertError.message}`);
        }
        console.log(
          `Webhook: Studio ${studioId} trial started (pool=25, ends ${trialEndsAt})`
        );
      } catch (err) {
        console.error("Webhook: Studio checkout processing failed:", {
          error: err instanceof Error ? err.message : String(err),
          stack: err instanceof Error ? err.stack : undefined,
          eventId: event.id,
          sessionId: session.id,
          studioId,
          userId,
        });
        return NextResponse.json({ error: "Studio checkout failed" }, { status: 500 });
      }
      return NextResponse.json({ received: true });
    }
    // ──────────────────────────────────────────────────────────────────────

    if (!userId) {
      console.error("Webhook: No user_id in session metadata", session.id);
      return NextResponse.json({ received: true });
    }

    // ─── B2C subscription first-invoice branch ────────────────────────────
    // The Season Member ($4.99/mo) flow: set up the subscriptions row and
    // call resetSubscriptionCredits so the user starts with total=4, used=0,
    // and a billing period end from Stripe. Subsequent monthly renewals go
    // through invoice.payment_succeeded / subscription_cycle above.
    const isSubscription = paymentType === "subscription";
    if (isSubscription) {
      const serviceClient = await createServiceClient();
      const subscriptionId =
        typeof session.subscription === "string" ? session.subscription : null;
      const customerId =
        typeof session.customer === "string" ? session.customer : null;

      // Pull period_end from the Stripe subscription (not on the checkout session itself).
      // In recent Stripe API versions these fields moved to subscription items, so
      // check both locations to stay forward/backward compatible.
      let periodStart = new Date();
      let periodEnd = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
      if (subscriptionId) {
        try {
          const sub = (await stripe.subscriptions.retrieve(subscriptionId)) as unknown as {
            current_period_start?: number;
            current_period_end?: number;
            items?: { data?: Array<{ current_period_start?: number; current_period_end?: number }> };
          };
          const item = sub.items?.data?.[0];
          const pStart = sub.current_period_start ?? item?.current_period_start;
          const pEnd = sub.current_period_end ?? item?.current_period_end;
          if (pStart) periodStart = new Date(pStart * 1000);
          if (pEnd) periodEnd = new Date(pEnd * 1000);
        } catch (err) {
          console.error("Webhook: Failed to fetch subscription for period window:", err);
        }
      }

      try {
        // ── Idempotency layer 1: stripe_session_id ────────────────────────
        // If we've already processed this exact checkout session, Stripe is
        // re-firing the event and we must NOT grant credits again.
        const { data: existing } = await serviceClient
          .from("payments")
          .select("id")
          .eq("stripe_session_id", session.id)
          .maybeSingle();

        const alreadyProcessedSession = !!existing;

        if (!existing) {
          await serviceClient.from("payments").insert({
            user_id: userId,
            stripe_session_id: session.id,
            stripe_payment_intent:
              typeof session.payment_intent === "string" ? session.payment_intent : null,
            payment_type: "subscription",
            amount_cents: session.amount_total || 499,
            currency: session.currency || "usd",
            status: "completed",
            credits_granted: SUBSCRIPTION_CREDITS,
            referral_code: referralCode,
          }).then(({ error }) => {
            if (error && error.code !== "23505") {
              console.error("Subscription payment insert error:", error);
            }
          });
        }

        await serviceClient.from("subscriptions").upsert(
          {
            user_id: userId,
            stripe_subscription_id: subscriptionId,
            stripe_customer_id: customerId,
            status: "active",
            current_period_start: periodStart.toISOString(),
            current_period_end: periodEnd.toISOString(),
            cancel_at_period_end: false,
            updated_at: new Date().toISOString(),
          },
          { onConflict: "user_id" }
        );

        // ── Idempotency layer 2: billing_period_start ─────────────────────
        // Even if the session is new, the billing period might already have
        // been credited via a manual reconciliation row (different session
        // id, same period). This is the bug that double-credited Jody on
        // 2026-04-19: manual sub row inserted at 23:48, real Stripe webhook
        // fired at 03:14 the next morning, both granted +10 credits.
        // Now: if the billing period already has subscription credits
        // attached, skip the grant — but keep the payment + subscription
        // sync above so Stripe ↔ DB stay in alignment.
        const { data: existingCredits } = await serviceClient
          .from("user_credits")
          .select("billing_period_start, credit_source")
          .eq("user_id", userId)
          .maybeSingle();

        const periodAlreadyCredited =
          existingCredits?.credit_source === "subscription" &&
          existingCredits?.billing_period_start &&
          Math.abs(
            new Date(existingCredits.billing_period_start).getTime() -
              periodStart.getTime()
          ) < 60_000;

        if (alreadyProcessedSession) {
          console.log(
            `Webhook: subscription session ${session.id} already processed — skipping credit grant (idempotent re-fire)`
          );
        } else if (periodAlreadyCredited) {
          console.log(
            `Webhook: billing period ${periodStart.toISOString()} already credited for ${userId} via prior reconciliation — skipping grant`
          );
        } else {
          // Use the anti-arbitrage grant: extends if already in an active period,
          // resets otherwise. Prevents cancel→resubscribe-same-day credit washing.
          await grantSubscriptionCycle(
            serviceClient,
            userId,
            SUBSCRIPTION_CREDITS,
            periodStart,
            periodEnd
          );

          console.log(
            `Webhook: Season Member activated for ${userId} (+${SUBSCRIPTION_CREDITS} credits, expires ${periodEnd.toISOString()})`
          );
        }

        // Bought from a locked report: open it even if they never come back to
        // the site after paying.
        await openPurchasedReport(serviceClient, userId, session.metadata);

        await fulfillReferralOnPayment(serviceClient, userId, session.id, session.amount_total || 499);

        if (referralCode) {
          const { error: affErr } = await serviceClient.rpc("attribute_affiliate_revenue", {
            p_user_id: userId,
            p_amount_cents: session.amount_total || 499,
          });
          if (affErr) console.error("Affiliate attribution failed:", affErr);
        }

        // Owner alert + first-purchase welcome. These used to be started and
        // not awaited, which Vercel is free to cut off once the response is
        // sent; runAfter keeps the function alive until both have gone out,
        // without making Stripe wait for them.
        const customerEmail = session.customer_email || session.customer_details?.email || userId;
        const subAmount = session.amount_total || 499;
        runAfter("subscription payment alert", () =>
          notifyPayment(customerEmail, userId, "subscription", subAmount, { via: "Stripe (web)", dedupeKey: session.id })
        );
        runAfter("welcome email", () =>
          maybeSendWelcomeEmail(serviceClient, userId, customerEmail, "subscription")
        );
      } catch (err) {
        console.error("Webhook: Subscription checkout processing failed:", {
          error: err instanceof Error ? err.message : String(err),
          stack: err instanceof Error ? err.stack : undefined,
          eventId: event.id,
          sessionId: session.id,
          userId,
          subscriptionId,
          customerId,
          paymentType,
        });
        return NextResponse.json({ error: "Subscription setup failed" }, { status: 500 });
      }
      return NextResponse.json({ received: true });
    }

    // Determine credits to grant based on payment type
    // single = $1.99 = 1 credit
    // bogo   = $2.99 = 2 credits (buy one get one)
    // video_analysis / pack = $9.99 = 5 credits
    // beta_access (legacy) = 3 credits
    const isBeta = paymentType === "beta_access";
    const isPack = paymentType === "video_analysis";
    const isBogo = paymentType === "bogo";
    const isSingle = paymentType === "single";
    // intro = 99¢ one-time second analysis → 1 credit
    const isIntro = paymentType === "intro";
    const creditsToGrant = isBeta ? BETA_CREDITS : isPack ? 5 : isBogo ? 2 : isSingle || isIntro ? 1 : 1;

    const serviceClient = await createServiceClient();

    // Check for duplicate — idempotency
    const { data: existingPayment } = await serviceClient
      .from("payments")
      .select("id")
      .eq("stripe_session_id", session.id)
      .maybeSingle();

    if (existingPayment) {
      // Recorded by /success, /dashboard or verify-payment first. Make sure
      // its credits landed (exactly once — no-op if they did) and settle the
      // referral reward, which those paths may not have reached.
      {
        try {
          const { applied } = await applyPaymentCredits(serviceClient, session.id);
          if (applied) console.log(`Webhook: Applied pending credits for ${userId}`);
          await openPurchasedReport(serviceClient, userId, session.metadata);
          await fulfillReferralOnPayment(serviceClient, userId, session.id, session.amount_total || 0);
        } catch (err) {
          console.error("Webhook: Credit recovery failed:", {
            error: err instanceof Error ? err.message : String(err),
            stack: err instanceof Error ? err.stack : undefined,
            eventId: event.id,
            sessionId: session.id,
            userId,
            paymentType,
            creditsToGrant,
          });
          return NextResponse.json({ error: "Credit recovery failed" }, { status: 500 });
        }
      }
      // The customer's own return to the site recorded this payment before
      // Stripe's webhook got here. Those paths do not email the founder, and
      // this branch used to return without doing it either — so a sale could
      // land with no "Payment Received" email at all, depending on which side
      // won the race. The webhook is the one place every sale passes through:
      // it always sends the alert.
      {
        const lateEmail = session.customer_email || session.customer_details?.email || userId;
        const lateAmount = session.amount_total || (isBeta ? 999 : isPack ? 999 : isBogo ? 299 : isIntro ? 99 : 199);
        runAfter("payment alert", () =>
          notifyPayment(lateEmail, userId, paymentType, lateAmount, { via: "Stripe (web)", dedupeKey: session.id })
        );
      }
      return NextResponse.json({ received: true });
    }

    // Record payment and grant credits
    try {
      const amountFallback = isPack ? 999 : isBeta ? 999 : isBogo ? 299 : isIntro ? 99 : 199;
      const { error: insertError } = await serviceClient
        .from("payments")
        .insert({
          user_id: userId,
          stripe_session_id: session.id,
          stripe_payment_intent:
            typeof session.payment_intent === "string"
              ? session.payment_intent
              : null,
          payment_type: paymentType,
          amount_cents: session.amount_total || amountFallback,
          currency: session.currency || "usd",
          status: "completed",
          credits_granted: creditsToGrant,
          referral_code: referralCode,
          credits_applied: false, // granted below via apply_payment_credits
        });

      if (insertError) {
        // Unique constraint violation = success page already recorded this payment.
        // That's fine — continue to grant credits (they may not have been granted yet).
        if (insertError.code !== "23505") {
          throw new Error(`Payment insert failed: ${insertError.message}`);
        }
        console.log(`Webhook: Payment already recorded for session ${session.id}, ensuring credits granted...`);
      }

      // Exactly-once grant keyed on the session: whoever flips
      // credits_applied first grants; a racing /success page no-ops.
      await applyPaymentCredits(serviceClient, session.id);
    } catch (err) {
      console.error("Webhook: Failed to record payment or grant credits:", {
        error: err instanceof Error ? err.message : String(err),
        stack: err instanceof Error ? err.stack : undefined,
        eventId: event.id,
        sessionId: session.id,
        userId,
        paymentType,
        creditsToGrant,
        amountTotal: session.amount_total,
      });
      const failureMessage = err instanceof Error ? err.message : String(err);
      const failureContext = `user_id: ${userId}, payment_type: ${paymentType}, session: ${session.id}, credits: ${creditsToGrant}`;
      runAfter("webhook error alert", () =>
        notifyWebhookError("checkout.session.completed", failureMessage, failureContext)
      );
      // Return 500 so Stripe retries the webhook
      return NextResponse.json(
        { error: "Failed to process payment" },
        { status: 500 }
      );
    }

    console.log(
      `Webhook: Granted ${creditsToGrant} credits to ${userId} (${paymentType})`
    );

    // Bought from a locked report (by the dancer, or by a parent from a signed
    // link): spend one of those credits on opening it.
    await openPurchasedReport(serviceClient, userId, session.metadata);

    // Attribute revenue to affiliate if referral code present
    if (referralCode) {
      const { error: affErr } = await serviceClient.rpc("attribute_affiliate_revenue", {
        p_user_id: userId,
        p_amount_cents: session.amount_total || 0,
      });
      if (affErr) console.error("Affiliate attribution failed:", affErr);
    }

    // Referral reward: +1 to the friend and +1 to whoever referred them, on
    // the friend's first paid purchase. Idempotent; never throws.
    await fulfillReferralOnPayment(serviceClient, userId, session.id, session.amount_total || 0);

    // Send payment notification email (non-blocking, ok to fail)
    const customerEmail = session.customer_email || session.customer_details?.email || userId;
    const paidAmount = session.amount_total || (isBeta ? 999 : isPack ? 999 : isBogo ? 299 : isIntro ? 99 : 199);
    runAfter("payment alert", () =>
      notifyPayment(customerEmail, userId, paymentType, paidAmount, { via: "Stripe (web)", dedupeKey: session.id })
    );

    // Welcome email on a first purchase only (sendWelcomeOnce decides).
    runAfter("welcome email", () =>
      maybeSendWelcomeEmail(serviceClient, userId, customerEmail, paymentType)
    );
  }

  // ── Subscription lifecycle — cancellations and status updates ──────────────
  // When a user cancels, Stripe fires customer.subscription.updated with
  // cancel_at_period_end=true, then customer.subscription.deleted when the
  // period actually ends. In both cases we set expires_at so unused credits
  // disappear at period end — no arbitrage of "subscribe, collect 10, cancel,
  // use for a year."
  if (
    event.type === "customer.subscription.updated" ||
    event.type === "customer.subscription.deleted"
  ) {
    const sub = event.data.object as {
      id: string;
      customer?: string;
      status?: string;
      current_period_start?: number;
      current_period_end?: number;
      cancel_at_period_end?: boolean;
      canceled_at?: number | null;
      metadata?: Record<string, string>;
    };

    const userId = sub.metadata?.user_id;
    if (!userId) {
      // No user_id metadata → not a B2C subscription we manage. Studio subs
      // have studio_id instead; skip silently.
      return NextResponse.json({ received: true });
    }

    const serviceClient = await createServiceClient();
    const periodEnd = sub.current_period_end
      ? new Date(sub.current_period_end * 1000)
      : new Date();
    const canceledAt = sub.canceled_at ? new Date(sub.canceled_at * 1000) : null;
    const newStatus = event.type === "customer.subscription.deleted" ? "canceled" : (sub.status || "active");

    try {
      await serviceClient.from("subscriptions").upsert(
        {
          user_id: userId,
          stripe_subscription_id: sub.id,
          stripe_customer_id: sub.customer || null,
          status: newStatus,
          current_period_end: periodEnd.toISOString(),
          cancel_at_period_end: !!sub.cancel_at_period_end,
          canceled_at: canceledAt ? canceledAt.toISOString() : null,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "user_id" }
      );

      // If the user has canceled (either at-period-end flagged or already
      // deleted), lock in expiry. Already-expired dates make credits
      // immediately unusable; future dates let them run out the paid period.
      if (sub.cancel_at_period_end || event.type === "customer.subscription.deleted") {
        await markSubscriptionExpires(serviceClient, userId, periodEnd);
        console.log(
          `Webhook: Subscription ${sub.id} (${newStatus}) — credits expire ${periodEnd.toISOString()}`
        );

        // Alert founder so he can fire a win-back touch before access ends.
        // Lookup the user's email for the notification body.
        const { data: userRecord } = await serviceClient.auth.admin.getUserById(userId);
        const userEmail = userRecord.user?.email || userId;
        const cancelReason =
          event.type === "customer.subscription.deleted"
            ? "Subscription ended (Stripe)"
            : "Customer turned off renewal — access runs to the end of the paid month (Stripe)";
        const accessEnds = periodEnd.toLocaleDateString("en-US", {
          timeZone: "America/Los_Angeles",
          month: "long",
          day: "numeric",
          year: "numeric",
        });
        runAfter("cancel alert", () =>
          notifySubscriptionCanceled(userEmail, userId, cancelReason, accessEnds)
        );
      }
    } catch (err) {
      console.error("Webhook: subscription lifecycle handler failed:", {
        error: err instanceof Error ? err.message : String(err),
        stack: err instanceof Error ? err.stack : undefined,
        eventType: event.type,
        eventId: event.id,
        subscriptionId: sub.id,
        userId,
        newStatus,
        cancelAtPeriodEnd: sub.cancel_at_period_end,
      });
      const lifecycleMessage = err instanceof Error ? err.message : String(err);
      const lifecycleType = event.type;
      runAfter("webhook error alert", () =>
        notifyWebhookError(lifecycleType, lifecycleMessage, `subscription_id: ${sub.id}, user_id: ${userId}`)
      );
      return NextResponse.json({ error: "Subscription update failed" }, { status: 500 });
    }
  }

  return NextResponse.json({ received: true });
}
