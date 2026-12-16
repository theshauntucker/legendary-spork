import type { SupabaseClient } from "@supabase/supabase-js";
import { sendWelcomeEmail, notifyWelcomeSent } from "@/lib/notifications";

/**
 * Send the welcome email to a brand-new paying customer — exactly once,
 * whichever path fulfilled the purchase.
 *
 * Why this exists (Dec 8 2026): the welcome only fired from the Stripe
 * webhook and /api/verify-payment. Neither iPhone path
 * (/api/iap/validate-receipt, /api/iap/server-notification) sent it, so
 * App Store buyers — most new customers — never got one. The two Stripe
 * paths also each decided "first payment?" on their own and could both send.
 *
 * How "once" is enforced: user_email_sends has a primary key on
 * (user_id, email_kind). The insert below is the claim; only the first
 * caller gets it, every other path (and every retry) is a no-op.
 *
 * Who counts as new: a customer whose FIRST completed payment is less than
 * a day old. That keeps long-time customers — who were welcomed before this
 * log existed — from getting a second welcome on a later purchase.
 *
 * Never throws. An email problem must not undo a paid purchase.
 */
const WELCOME_KIND = "welcome";
const NEW_CUSTOMER_WINDOW_MS = 24 * 60 * 60 * 1000;

export async function sendWelcomeOnce(
  serviceClient: SupabaseClient,
  userId: string,
  paymentType: string,
  knownEmail?: string | null
): Promise<boolean> {
  try {
    if (!userId) return false;
    // Spotlight and studio buyers get their own instructions; this email is
    // about routine-scoring credits.
    if (paymentType === "spotlight" || paymentType === "studio_subscription") return false;

    const { data: firstPayment, error: payErr } = await serviceClient
      .from("payments")
      .select("created_at")
      .eq("user_id", userId)
      .eq("status", "completed")
      .order("created_at", { ascending: true })
      .limit(1)
      .maybeSingle();
    if (payErr) {
      console.error("Welcome email: first-payment lookup failed:", payErr);
      return false;
    }
    if (!firstPayment?.created_at) return false;
    if (Date.now() - new Date(firstPayment.created_at).getTime() > NEW_CUSTOMER_WINDOW_MS) {
      return false;
    }

    const { data: userRecord } = await serviceClient.auth.admin.getUserById(userId);
    const email =
      userRecord?.user?.email ||
      (knownEmail && knownEmail.includes("@") ? knownEmail : "");
    if (!email || !email.includes("@")) {
      console.error("Welcome email: could not resolve an email for user", userId);
      return false;
    }
    const meta = (userRecord?.user?.user_metadata ?? {}) as Record<string, unknown>;
    const fullName =
      typeof meta.full_name === "string"
        ? meta.full_name
        : typeof meta.name === "string"
        ? meta.name
        : "";
    const firstName = fullName.trim() ? fullName.trim() : null;

    // Claim the send. 23505 = another path already has it.
    const { error: claimErr } = await serviceClient
      .from("user_email_sends")
      .insert({ user_id: userId, email_kind: WELCOME_KIND });
    if (claimErr) {
      if (claimErr.code !== "23505") {
        console.error("Welcome email: could not claim the send:", claimErr);
      }
      return false;
    }

    const delivered = await sendWelcomeEmail(email, firstName, paymentType);
    if (!delivered) {
      // Release the claim so the next purchase or retry can try again.
      await serviceClient
        .from("user_email_sends")
        .delete()
        .eq("user_id", userId)
        .eq("email_kind", WELCOME_KIND)
        .then(() => {}, () => {});
      console.error(`WELCOME EMAIL NOT DELIVERED to ${email} (${paymentType})`);
      return false;
    }

    await notifyWelcomeSent(email, paymentType).catch(() => {});
    console.log(`Welcome email sent to ${email} (first payment: ${paymentType})`);
    return true;
  } catch (err) {
    console.error("Welcome email: sendWelcomeOnce failed:", err);
    return false;
  }
}
