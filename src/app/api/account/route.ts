import { NextResponse } from "next/server";
import { createClient, createServiceClient } from "@/lib/supabase/server";
import { getStripe } from "@/lib/stripe";
import {
  cancelStripeSubscriptions,
  removeUserFiles,
  userVideoPrefixes,
} from "@/lib/account-deletion";

export const dynamic = "force-dynamic";

const BILLING_FAILED =
  "We couldn't cancel your subscription, so nothing was deleted. Please try again in a minute, or email danceroutinex@gmail.com and we'll take care of it.";

/**
 * DELETE /api/account
 *
 * Order matters:
 *   1. Cancel web billing (Stripe). If that fails, stop. Never delete an
 *      account while it can still be charged.
 *   2. Remove stored files (best effort).
 *   3. Delete the user; every table hangs off auth.users with ON DELETE CASCADE.
 *
 * A subscription bought inside the iPhone app is billed by Apple and cannot be
 * cancelled from here; the settings screen tells the customer to cancel it in
 * their Apple ID first.
 */
export async function DELETE() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    const serviceClient = await createServiceClient();

    // ── 1. Stop Stripe billing ────────────────────────────────────────────
    const [{ data: sub }, { data: payments }] = await Promise.all([
      serviceClient
        .from("subscriptions")
        .select("stripe_subscription_id, stripe_customer_id")
        .eq("user_id", user.id)
        .maybeSingle(),
      serviceClient
        .from("payments")
        .select("stripe_session_id")
        .eq("user_id", user.id)
        .not("stripe_session_id", "is", null)
        .order("created_at", { ascending: false })
        .limit(25),
    ]);

    const paymentRefs = (payments ?? [])
      .map((p) => p.stripe_session_id as string | null)
      .filter((v): v is string => !!v);
    // Renewal rows store the subscription id in stripe_session_id.
    const subscriptionIds = [
      sub?.stripe_subscription_id as string | null | undefined,
      ...paymentRefs.filter((v) => v.startsWith("sub_")),
    ];
    const customerIds: Array<string | null | undefined> = [
      sub?.stripe_customer_id as string | null | undefined,
    ];
    const latestCheckout = paymentRefs.find((v) => v.startsWith("cs_"));
    const hasStripeHistory =
      subscriptionIds.some(Boolean) || customerIds.some(Boolean) || !!latestCheckout;

    if (hasStripeHistory) {
      let failed: Array<{ id: string; error: string }> = [];
      try {
        const stripe = getStripe();

        // No customer id on file: read it off their latest checkout so a
        // missing subscriptions row cannot hide a live subscription.
        if (!customerIds.some(Boolean) && latestCheckout) {
          try {
            const session = await stripe.checkout.sessions.retrieve(latestCheckout);
            if (typeof session.customer === "string") customerIds.push(session.customer);
            if (typeof session.subscription === "string") subscriptionIds.push(session.subscription);
          } catch (err) {
            // An old or test-mode session we can't read is not a reason to
            // block deletion; the ids on file are still cancelled below.
            console.error("Account deletion: checkout lookup failed:", err);
          }
        }

        const result = await cancelStripeSubscriptions(stripe, { subscriptionIds, customerIds });
        failed = result.failed;
        if (result.canceled.length || result.alreadyGone.length) {
          console.log("Account deletion: Stripe subscriptions closed", {
            userId: user.id,
            canceled: result.canceled,
            alreadyGone: result.alreadyGone,
          });
        }
      } catch (err) {
        failed = [{ id: "stripe", error: err instanceof Error ? err.message : String(err) }];
      }

      if (failed.length > 0) {
        console.error("Account deletion blocked: Stripe cancel failed", {
          userId: user.id,
          failed,
        });
        return NextResponse.json({ error: BILLING_FAILED }, { status: 502 });
      }
    }

    // ── 2. Remove stored files (best effort) ──────────────────────────────
    const { data: videos } = await serviceClient
      .from("videos")
      .select("storage_path, thumbnail_path, preprocessing_metadata")
      .eq("user_id", user.id);

    const knownPaths: string[] = [];
    for (const v of videos ?? []) {
      if (v.storage_path) knownPaths.push(v.storage_path as string);
      if (v.thumbnail_path) knownPaths.push(v.thumbnail_path as string);
      const meta = v.preprocessing_metadata as { frames?: Array<{ path?: string }> } | null;
      for (const f of meta?.frames ?? []) if (f?.path) knownPaths.push(f.path);
    }

    const videoFiles = await removeUserFiles(
      serviceClient.storage.from("videos"),
      userVideoPrefixes(user.id),
      knownPaths
    );
    const avatarFiles = await removeUserFiles(serviceClient.storage.from("avatars"), [user.id]);
    const storageErrors = [...videoFiles.errors, ...avatarFiles.errors];
    if (storageErrors.length > 0) {
      console.error("Account deletion: some files could not be removed", {
        userId: user.id,
        errors: storageErrors,
      });
    }

    // ── 3. Delete the user ────────────────────────────────────────────────
    const { error } = await serviceClient.auth.admin.deleteUser(user.id);

    if (error) {
      console.error("Account deletion failed:", error.message);
      return NextResponse.json(
        { error: "Failed to delete account" },
        { status: 500 }
      );
    }

    return NextResponse.json({ deleted: true });
  } catch (err) {
    console.error("Account deletion error:", err);
    return NextResponse.json(
      { error: "Failed to delete account" },
      { status: 500 }
    );
  }
}
