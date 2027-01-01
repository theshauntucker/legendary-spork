import { NextResponse } from "next/server";
import { createClient, createServiceClient } from "@/lib/supabase/server";
import { getStripe } from "@/lib/stripe";
import {
  cancelStripeSubscriptions,
  removeUserFiles,
  userVideoPrefixes,
} from "@/lib/account-deletion";
import { notifyAccountDeleted, notifyCritical } from "@/lib/notifications";
import { runAfter } from "@/lib/background";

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

    let subscriptionCancelled = false;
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
        subscriptionCancelled = result.canceled.length > 0;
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
        // The customer has just been told to email us. Make sure the founder
        // hears about it even if they never do.
        const blockedEmail = user.email || user.id;
        const blockedDetail = failed.map((f) => `${f.id}: ${f.error}`).join("; ").slice(0, 600);
        runAfter("account deletion blocked alert", () =>
          notifyCritical(
            "A customer could not delete their account",
            "They asked to delete their account, but their Stripe subscription could not be cancelled, so nothing was deleted (an account is never removed while it can still be charged). They were asked to try again or email support. Cancel the subscription in Stripe, then delete the account for them or ask them to try again.",
            { customer: blockedEmail, user_id: user.id, stripe_error: blockedDetail }
          )
        );
        return NextResponse.json({ error: BILLING_FAILED }, { status: 502 });
      }
    }

    // ── 2. Remove stored files (best effort) ──────────────────────────────
    const { data: videos } = await serviceClient
      .from("videos")
      .select("id, storage_path, thumbnail_path, preprocessing_metadata")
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

    // What they had, read before the rows cascade away with the account.
    const [{ count: reportCount }, { data: paidRows }] = await Promise.all([
      serviceClient.from("analyses").select("*", { count: "exact", head: true }).eq("user_id", user.id),
      serviceClient.from("payments").select("amount_cents").eq("user_id", user.id).eq("status", "completed"),
    ]);

    // Scoring test runs hold written feedback and have no link to the account,
    // so they do not cascade with it.
    const videoIds = (videos ?? []).map((v) => v.id as string);
    for (let i = 0; i < videoIds.length; i += 100) {
      const { error: shadowErr } = await serviceClient.from("scoring_shadow_runs").delete().in("video_id", videoIds.slice(i, i + 100));
      if (shadowErr) console.error("Account deletion: scoring test runs not removed", shadowErr.message);
    }

    // ── 3. Delete the user ────────────────────────────────────────────────
    const { error } = await serviceClient.auth.admin.deleteUser(user.id);

    if (error) {
      console.error("Account deletion failed:", error.message);
      const stuckEmail = user.email || user.id;
      const stuckError = error.message.slice(0, 600);
      runAfter("account deletion failed alert", () =>
        notifyCritical(
          "A customer could not delete their account",
          "Their web subscription (if any) was cancelled and their stored files were removed, but the account itself could not be deleted. They were asked to try again. Delete it for them in Supabase.",
          { customer: stuckEmail, user_id: user.id, error: stuckError }
        )
      );
      return NextResponse.json(
        { error: "Failed to delete account" },
        { status: 500 }
      );
    }

    // Tell the founder who left. This is the only record of it there will be.
    const deletedEmail = user.email || user.id;
    const memberSince = user.created_at
      ? new Date(user.created_at).toLocaleDateString("en-US", {
          timeZone: "America/Los_Angeles",
          month: "long",
          day: "numeric",
          year: "numeric",
        })
      : null;
    const paidCents = (paidRows ?? []).reduce((sum, p) => sum + ((p.amount_cents as number | null) || 0), 0);
    runAfter("account deleted alert", () =>
      notifyAccountDeleted(deletedEmail, {
        memberSince,
        reports: reportCount || 0,
        payments: (paidRows ?? []).length,
        paidCents,
        subscriptionCancelled,
        filesRemoved: videoFiles.removed + avatarFiles.removed,
        fileErrors: storageErrors.length,
      })
    );

    return NextResponse.json({ deleted: true });
  } catch (err) {
    console.error("Account deletion error:", err);
    return NextResponse.json(
      { error: "Failed to delete account" },
      { status: 500 }
    );
  }
}
