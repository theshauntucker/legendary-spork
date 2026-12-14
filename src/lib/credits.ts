import { SupabaseClient } from "@supabase/supabase-js";
import { getStudioForUser } from "@/lib/studio/membership";

const BETA_CREDITS = 3;

// Admin emails that bypass payment — add yours here
const ADMIN_EMAILS = [
  process.env.ADMIN_EMAIL?.toLowerCase(), // Set in Vercel env vars
].filter(Boolean);

export function isAdmin(email: string | undefined): boolean {
  if (!email) return false;
  return ADMIN_EMAILS.includes(email.toLowerCase());
}

interface CreditStatus {
  hasCredits: boolean;
  remaining: number;
  isBetaMember: boolean;
  isAdmin: boolean;
  totalCredits: number;
  usedCredits: number;
  // ─── Studio-pool extensions (all optional, undefined for B2C users) ────
  // A non-studio user's response contains none of these fields — the object
  // returned for B2C users is byte-identical to pre-studio behavior.
  source?: "personal" | "studio";
  studioId?: string;
  studioSubscriptionStatus?: string | null;
  // ─── Subscription-pool extensions (optional, undefined for pack users) ─
  creditSource?: "pack" | "subscription" | "beta" | "admin" | "trial";
  expiresAt?: string | null;
  billingPeriodStart?: string | null;
}

/**
 * Intro offer eligibility — "free first, 99¢ second, then regular pricing".
 *
 * A user can buy the 99¢ intro analysis exactly once, and only if they have
 * never completed a purchase of any kind (Stripe or Apple). Admins are never
 * eligible (they don't pay). Checked server-side at checkout AND used by the
 * dashboard to decide whether to show the intro card.
 */
export async function isIntroOfferEligible(
  serviceClient: SupabaseClient,
  userId: string,
  userEmail?: string
): Promise<boolean> {
  // Dec 13 2026: the offer is "first report free as a sample, unlock it at the
  // regular price". The 99¢ intro is retired from every screen. Set
  // INTRO_OFFER=1 in Vercel to bring it back without a deploy.
  if (process.env.INTRO_OFFER !== "1") return false;
  if (isAdmin(userEmail)) return false;
  return !(await hasCompletedPayment(serviceClient, userId));
}

/** True once the account has completed any purchase (Stripe or Apple). */
export async function hasCompletedPayment(
  serviceClient: SupabaseClient,
  userId: string
): Promise<boolean> {
  const { count, error } = await serviceClient
    .from("payments")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .eq("status", "completed");
  if (error) {
    console.error("hasCompletedPayment: payments lookup failed", error.message);
    return true; // fail toward "paying customer" — never lock a report by mistake
  }
  return (count ?? 0) > 0;
}

/**
 * Check if a user has credits remaining to analyze a video.
 * Admins always have credits.
 */
export async function getUserCredits(
  serviceClient: SupabaseClient,
  userId: string,
  userEmail?: string
): Promise<CreditStatus> {
  // Admin bypass — behavior preserved exactly
  if (isAdmin(userEmail)) {
    return {
      hasCredits: true,
      remaining: 999,
      isBetaMember: true,
      isAdmin: true,
      totalCredits: 999,
      usedCredits: 0,
    };
  }

  // ─── Studio branch (additive) ─────────────────────────────────────────
  // If the user is a member of a studio, their balance IS the shared pool.
  // This branch only triggers for users who joined a studio; every existing
  // B2C user has zero studio_members rows and falls through to the original
  // code path below, byte-identical to pre-studio behavior.
  const studio = await getStudioForUser(serviceClient, userId);
  if (studio) {
    const studioRemaining = Math.max(0, studio.totalCredits - studio.usedCredits);
    return {
      hasCredits: studioRemaining > 0,
      remaining: studioRemaining,
      isBetaMember: false,
      isAdmin: false,
      totalCredits: studio.totalCredits,
      usedCredits: studio.usedCredits,
      source: "studio",
      studioId: studio.studioId,
      studioSubscriptionStatus: studio.subscriptionStatus,
    };
  }
  // ──────────────────────────────────────────────────────────────────────

  const { data: credits } = await serviceClient
    .from("user_credits")
    .select("*")
    .eq("user_id", userId)
    .single();

  if (!credits) {
    // No credit record = hasn't paid
    return {
      hasCredits: false,
      remaining: 0,
      isBetaMember: false,
      isAdmin: false,
      totalCredits: 0,
      usedCredits: 0,
    };
  }

  // carryover_credits = never-expiring credits (free, 99¢, single, BOGO, pack,
  // referral) held alongside a subscription pool. See
  // supabase-credits-2026-09-carryover-referrals.sql.
  const carryover: number = credits.carryover_credits ?? 0;

  // Subscription credits expire at end of billing period if the user cancels.
  // Pack credits have expires_at=NULL and never expire. If the subscription
  // is still active, expires_at is the current period end — also fine to
  // gate on (refresh writes new expires_at each cycle).
  const nowMs = Date.now();
  const expiresAt = credits.expires_at ? new Date(credits.expires_at).getTime() : null;
  const expired =
    credits.credit_source === "subscription" && expiresAt !== null && expiresAt < nowMs;

  const poolRemaining = expired ? 0 : Math.max(0, credits.total_credits - credits.used_credits);
  const remaining = poolRemaining + carryover;

  return {
    hasCredits: remaining > 0,
    remaining,
    isBetaMember: credits.is_beta_member,
    isAdmin: false,
    totalCredits: credits.total_credits + carryover,
    usedCredits: credits.used_credits,
    creditSource: credits.credit_source ?? "pack",
    expiresAt: credits.expires_at ?? null,
    billingPeriodStart: credits.billing_period_start ?? null,
  };
}

/**
 * Use one credit after a successful analysis.
 */
export async function useCredit(
  serviceClient: SupabaseClient,
  userId: string,
  userEmail?: string
): Promise<void> {
  // Don't deduct from admins — behavior preserved exactly
  if (isAdmin(userEmail)) return;

  // ─── Studio branch (additive) ─────────────────────────────────────────
  // Studio members draw from the shared pool. B2C users have no
  // studio_members row and fall through to the original RPC call below.
  const studio = await getStudioForUser(serviceClient, userId);
  if (studio) {
    // Atomic conditional update: only succeeds if pool has credit left.
    // Using .select() with WHERE guards prevents under-deducting into negative.
    const { data: drained, error } = await serviceClient
      .from("studio_credits")
      .update({
        used_credits: studio.usedCredits + 1,
        updated_at: new Date().toISOString(),
      })
      .eq("studio_id", studio.studioId)
      .eq("used_credits", studio.usedCredits)        // optimistic lock
      .lt("used_credits", studio.totalCredits)       // don't drain past total
      .select("studio_id");

    if (error) {
      throw new Error(`studio_credits update failed: ${error.message}`);
    }
    if (!drained || drained.length === 0) {
      // Either pool empty or lost the optimistic-lock race. Surface so the
      // caller can refund / show an error rather than silently do nothing.
      throw new Error("Studio credit pool exhausted or updated concurrently");
    }
    // NOTE: studio_analysis_links audit row is written by the caller in a
    // subsequent phase once process/route.ts is updated to pass video context.
    // For Phase A, the pool deduction alone is sufficient.
    return;
  }
  // ──────────────────────────────────────────────────────────────────────

  // Use RPC for atomic increment to avoid race conditions
  await serviceClient.rpc("increment_used_credits", { p_user_id: userId });
}

/**
 * Grant credits to a user after payment.
 * Uses insert-first approach to avoid read-then-write race conditions.
 * If a row already exists (unique constraint on user_id), falls back to
 * the add_credits RPC to atomically increment.
 */
export async function grantCredits(
  serviceClient: SupabaseClient,
  userId: string,
  credits: number,
  isBetaPurchase: boolean
): Promise<void> {
  // Try inserting a new credit record first (handles first-time users)
  const { error: insertError } = await serviceClient
    .from("user_credits")
    .insert({
      user_id: userId,
      total_credits: credits,
      used_credits: 0,
      is_beta_member: isBetaPurchase,
    });

  if (!insertError) {
    // New row created — done
    return;
  }

  // If error is NOT a unique constraint violation, it's a real failure
  if (insertError.code !== "23505") {
    throw new Error(`user_credits insert failed: ${insertError.message}`);
  }

  // Row already exists — add credits via atomic RPC
  const { error: rpcError } = await serviceClient.rpc("add_credits", {
    p_user_id: userId,
    p_credits: credits,
    p_is_beta: isBetaPurchase,
  });
  if (rpcError) {
    throw new Error(`add_credits RPC failed: ${rpcError.message}`);
  }
}

/**
 * The free first analysis — every account gets exactly one, ever.
 *
 * "Ever" is enforced by the existence of a user_credits row: paid, gifted,
 * referred or previously-granted accounts all have one and are skipped.
 * Admins (unlimited) and studio members (shared pool) are skipped too.
 *
 * Called from every door a new user can come through — /api/free-credit
 * (signup), /auth/callback (email links) and the dashboard (safety net) —
 * so no path can leave a new account at zero. Idempotent: the insert-first
 * grant hits the unique constraint if two callers race, and we swallow that.
 *
 * Returns true only when it actually granted.
 */
export async function grantFreeCreditIfNew(
  serviceClient: SupabaseClient,
  userId: string,
  userEmail?: string
): Promise<boolean> {
  // Dec 13 2026: the first analysis is FREE again — as a sample report. The
  // account's first run is scored in full; the report opens with the score,
  // the judge sheet and one full note, and the rest unlocks with any regular
  // purchase (see isSampleRun / unlockSampleReport below). The free months of
  // Sep-Oct converted 0% because the whole report was free; the 99¢ month
  // lost 17 of 23 signups at the pay screen. This keeps the free door and
  // moves the ask to the moment they are looking at their own dancer's score.
  // The gate lives HERE so every safety-net caller agrees. Set
  // FREE_FIRST_ANALYSIS=0 in Vercel to switch the free sample off.
  if (process.env.FREE_FIRST_ANALYSIS === "0") return false;
  if (isAdmin(userEmail)) return false;

  const { data: existing } = await serviceClient
    .from("user_credits")
    .select("user_id")
    .eq("user_id", userId)
    .maybeSingle();
  if (existing) return false;

  const studio = await getStudioForUser(serviceClient, userId);
  if (studio) return false;

  const { error } = await serviceClient.from("user_credits").insert({
    user_id: userId,
    total_credits: 1,
    used_credits: 0,
    is_beta_member: false,
    sample_pending: true,
  });
  if (error) {
    // 23505 = another request granted it a split-second earlier. Fine.
    if (error.code !== "23505") {
      console.error("grantFreeCreditIfNew: insert failed", error.message);
    }
    return false;
  }
  console.log(`free-credit: granted first analysis (sample) to ${userId}`);
  // Welcome email with the exact steps — once per account, never blocks the grant.
  if (userEmail && userEmail.includes("@")) {
    try {
      const { error: claimErr } = await serviceClient
        .from("user_email_sends")
        .insert({ user_id: userId, email_kind: "signup_welcome" });
      if (!claimErr) {
        const { sendSampleWelcomeEmail } = await import("@/lib/notifications");
        const { data: u } = await serviceClient.auth.admin.getUserById(userId);
        const meta = (u?.user?.user_metadata ?? {}) as Record<string, unknown>;
        const name =
          typeof meta.full_name === "string" ? meta.full_name : typeof meta.name === "string" ? meta.name : null;
        const sent = await sendSampleWelcomeEmail(userEmail, name);
        if (!sent) {
          await serviceClient
            .from("user_email_sends")
            .delete()
            .eq("user_id", userId)
            .eq("email_kind", "signup_welcome")
            .then(() => {}, () => {});
        }
      }
    } catch (err) {
      console.error("signup welcome email failed (credit still granted):", err);
    }
  }
  return true;
}

/**
 * Grant the credits for a one-time Stripe purchase EXACTLY ONCE.
 *
 * The webhook, /success, /api/verify-payment and the dashboard all race on
 * the same checkout session. The payments row is the lock: the first caller
 * to flip payments.credits_applied false→true grants (through add_credits,
 * so carryover rules apply); every later caller is a no-op. Rows created
 * before 2026-09-11 default to credits_applied=true (already granted).
 */
export async function applyPaymentCredits(
  serviceClient: SupabaseClient,
  stripeSessionId: string
): Promise<{ applied: boolean; credits: number }> {
  const { data, error } = await serviceClient.rpc("apply_payment_credits", {
    p_stripe_session_id: stripeSessionId,
  });
  if (error) throw new Error(`apply_payment_credits failed: ${error.message}`);
  const r = data as { status?: string; credits?: number } | null;
  return { applied: r?.status === "applied", credits: r?.credits ?? 0 };
}

/**
 * Check if a user has credits in the database.
 * Used by webhook/success/dashboard to verify credits were actually granted.
 */
export async function hasCreditsInDb(
  serviceClient: SupabaseClient,
  userId: string
): Promise<boolean> {
  const { data } = await serviceClient
    .from("user_credits")
    .select("total_credits, carryover_credits")
    .eq("user_id", userId)
    .maybeSingle();

  return !!data && data.total_credits + (data.carryover_credits ?? 0) > 0;
}

/**
 * Refund one credit (decrement used_credits) when analysis fails after payment.
 */
export async function refundCredit(
  serviceClient: SupabaseClient,
  userId: string,
  userEmail?: string
): Promise<void> {
  if (isAdmin(userEmail)) return;

  await serviceClient.rpc("decrement_used_credits", { p_user_id: userId });
}

/**
 * Reset a user's credits for a subscription billing cycle.
 * Use-it-or-lose-it semantics — total is SET to p_credits (not added),
 * used_credits is zeroed, and expires_at is the end of the billing period.
 *
 * This is what makes the $4.99/mo tier arbitrage-proof: you can't subscribe,
 * collect 10, cancel, and use them for a year. When the period ends (either
 * because we refresh it or because cancel_at_period_end fires), unused credits
 * are gone.
 */
export async function resetSubscriptionCredits(
  serviceClient: SupabaseClient,
  userId: string,
  credits: number,
  periodStart: Date,
  periodEnd: Date
): Promise<void> {
  const { error } = await serviceClient.rpc("reset_subscription_credits", {
    p_user_id: userId,
    p_credits: credits,
    p_period_start: periodStart.toISOString(),
    p_period_end: periodEnd.toISOString(),
  });
  if (error) {
    throw new Error(`reset_subscription_credits failed: ${error.message}`);
  }
}

/**
 * Subscription billing cycle grant — anti-arbitrage aware.
 *
 * The naive flow (always call resetSubscriptionCredits) has a hole: a user
 * can subscribe on day 1 → use 3 credits → cancel → immediately resubscribe
 * and have their balance RESET to 10/0. That lets them buy 20 credits in one
 * billing period for the price of one month.
 *
 * This function closes the hole:
 *   - If the user already has a live subscription row (credit_source =
 *     'subscription' and expires_at > now), we EXTEND: new total = previous
 *     total + p_credits, used stays the same, expires_at advances to the
 *     new period end. Effectively the resubscribe is an additive top-up.
 *   - Otherwise (no row, expired row, or pack-sourced row), we RESET —
 *     identical to the original behavior.
 *
 * This means resubscribing never wipes the used_credits counter, so a user
 * can't wash away the 3 credits they already spent this month by recycling.
 * Legitimate users pay nothing in penalty: if they never used any of the 10,
 * they still end up with 10 unused after extension.
 */
export async function grantSubscriptionCycle(
  serviceClient: SupabaseClient,
  userId: string,
  credits: number,
  periodStart: Date,
  periodEnd: Date
): Promise<void> {
  const { data: existing } = await serviceClient
    .from("user_credits")
    .select("total_credits, used_credits, credit_source, expires_at, billing_period_start")
    .eq("user_id", userId)
    .maybeSingle();

  const now = Date.now();
  const existingExpiresAt = existing?.expires_at
    ? new Date(existing.expires_at).getTime()
    : null;
  const isLiveSubRow =
    !!existing &&
    existing.credit_source === "subscription" &&
    existingExpiresAt !== null &&
    existingExpiresAt > now;

  // Idempotency: this exact billing period was already credited (webhook and
  // /success racing on the same checkout, or Stripe/Apple re-delivering).
  if (
    existing?.credit_source === "subscription" &&
    existing.billing_period_start &&
    Math.abs(new Date(existing.billing_period_start).getTime() - periodStart.getTime()) < 60_000
  ) {
    return;
  }

  // A NEW period that starts at/after the current one ends is a renewal —
  // use-it-or-lose-it reset (Apple renews a little before expiry, which used
  // to fall into the extend branch and roll unused credits over).
  const isRenewal =
    isLiveSubRow &&
    existingExpiresAt !== null &&
    periodStart.getTime() >= existingExpiresAt - 6 * 60 * 60 * 1000;

  if (!isLiveSubRow || isRenewal) {
    // First-ever sub, expired sub, or pack-sourced row: reset.
    await resetSubscriptionCredits(
      serviceClient,
      userId,
      credits,
      periodStart,
      periodEnd
    );
    return;
  }

  // Resubscribe inside an active period — ADD to the subscription pool, don't
  // reset. (Not add_credits: that RPC now routes credits on a live
  // subscription row into never-expiring carryover, which is for purchases.)
  const { error: updErr } = await serviceClient
    .from("user_credits")
    .update({
      total_credits: (existing?.total_credits ?? 0) + credits,
      credit_source: "subscription",
      billing_period_start: periodStart.toISOString(),
      expires_at: periodEnd.toISOString(),
    })
    .eq("user_id", userId);
  if (updErr) {
    throw new Error(`user_credits period update failed: ${updErr.message}`);
  }
}

/**
 * Mark subscription credits as expiring at a specific time (used when a
 * subscription is canceled — expires_at = current_period_end, so the user
 * keeps what they have for the rest of the paid period, then it's gone).
 */
export async function markSubscriptionExpires(
  serviceClient: SupabaseClient,
  userId: string,
  expiresAt: Date
): Promise<void> {
  const { error } = await serviceClient.rpc("mark_subscription_expires", {
    p_user_id: userId,
    p_expires_at: expiresAt.toISOString(),
  });
  if (error) {
    throw new Error(`mark_subscription_expires failed: ${error.message}`);
  }
}

/** Monthly subscription grant — the $4.99/mo "Season Member" tier. */
export const SUBSCRIPTION_CREDITS = 4;

export { BETA_CREDITS };


// ─── Free sample report → paid unlock (Dec 13 2026) ─────────────────────────
//
// A new account's free credit is a SAMPLE credit (user_credits.sample_pending).
// The run is scored exactly like a paid one — same model, same rubric, same
// frames. The only difference is what the report page shows before it is
// unlocked. Unlocking costs one regular credit, from any purchase.
//
// Who never gets a locked report: admins, studio members, anyone who has ever
// completed a purchase, and every account whose credit predates this launch
// (sample_pending defaults to false, so old free/gift credits stay full).

/** Should the analysis about to be saved for this user be a locked sample? */
export async function isSampleRun(
  serviceClient: SupabaseClient,
  userId: string,
  userEmail?: string
): Promise<boolean> {
  try {
    if (isAdmin(userEmail)) return false;
    const { data: row, error } = await serviceClient
      .from("user_credits")
      .select("sample_pending")
      .eq("user_id", userId)
      .maybeSingle();
    if (error || !row?.sample_pending) return false;
    if (await getStudioForUser(serviceClient, userId)) return false;
    if (await hasCompletedPayment(serviceClient, userId)) return false;
    return true;
  } catch (err) {
    console.error("isSampleRun failed — treating as a full report:", err);
    return false;
  }
}

/** The sample credit has been spent (or superseded by a purchase). */
export async function clearSamplePending(serviceClient: SupabaseClient, userId: string): Promise<void> {
  await serviceClient
    .from("user_credits")
    .update({ sample_pending: false })
    .eq("user_id", userId)
    .eq("sample_pending", true)
    .then(() => {}, () => {});
}

export type UnlockResult =
  | { ok: true; alreadyUnlocked: boolean; remaining: number }
  | { ok: false; reason: "not_found" | "needs_credit" | "error"; message: string };

/**
 * Unlock a sample report with one regular credit.
 *
 * Order matters: the report is claimed first with a conditional update (only
 * one caller can flip unlocked_at from NULL), THEN the credit is deducted. If
 * the deduction fails the claim is released — a customer is never charged a
 * credit without the report opening, and a double-tap can't charge two.
 */
export async function unlockSampleReport(
  serviceClient: SupabaseClient,
  userId: string,
  videoId: string,
  userEmail?: string
): Promise<UnlockResult> {
  const { data: analysis, error } = await serviceClient
    .from("analyses")
    .select("id, is_sample, unlocked_at")
    .eq("video_id", videoId)
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) return { ok: false, reason: "error", message: error.message };
  if (!analysis) return { ok: false, reason: "not_found", message: "Report not found" };

  const credits = await getUserCredits(serviceClient, userId, userEmail);
  if (!analysis.is_sample || analysis.unlocked_at) {
    return { ok: true, alreadyUnlocked: true, remaining: credits.remaining };
  }
  if (!credits.hasCredits) {
    return { ok: false, reason: "needs_credit", message: "No credits on this account yet" };
  }

  const { data: claimed, error: claimErr } = await serviceClient
    .from("analyses")
    .update({ unlocked_at: new Date().toISOString() })
    .eq("id", analysis.id)
    .is("unlocked_at", null)
    .select("id");
  if (claimErr) return { ok: false, reason: "error", message: claimErr.message };
  if (!claimed || claimed.length === 0) {
    // Another request unlocked it a moment ago — that request owns the charge.
    return { ok: true, alreadyUnlocked: true, remaining: credits.remaining };
  }

  try {
    await useCredit(serviceClient, userId, userEmail);
  } catch (err) {
    await serviceClient.from("analyses").update({ unlocked_at: null }).eq("id", analysis.id);
    return { ok: false, reason: "error", message: err instanceof Error ? err.message : "Could not use a credit" };
  }
  console.log(`sample-unlock: ${userId} unlocked report ${videoId}`);
  return { ok: true, alreadyUnlocked: false, remaining: Math.max(0, credits.remaining - 1) };
}
