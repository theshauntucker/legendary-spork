import type { SupabaseClient } from "@supabase/supabase-js";
import { getStripe } from "@/lib/stripe";
import { applyPaymentCredits, unlockSampleReport } from "@/lib/credits";

/**
 * Paying for somebody else's locked report from a signed link.
 *
 * The payer has no account and never signs in. The money buys credits on the
 * DANCER'S account (metadata.user_id, written by our server from the signed
 * link, never taken from the browser), and one of them opens the report
 * (metadata.unlock_video_id). Fulfilment normally happens in the Stripe
 * webhook; settleParentCheckout() is the same work, done when the payer comes
 * back, so the page never has to wait on the webhook.
 */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const PARENT_OFFERS = {
  single: { paymentType: "single", credits: 1, cents: 199, name: "RoutineX: one full report", description: "Opens the full report for this routine: every judge note, the ranked fixes with drills, and a PDF for the teacher." },
  /** "This report" while the first-report price is switched on (INTRO_OFFER=1). The server picks it, never the browser. */
  intro: { paymentType: "intro", credits: 1, cents: 99, name: "RoutineX: the first full report", description: "Opens the full report for this routine: every judge note, the ranked fixes with drills, and a PDF for the teacher." },
  pack: { paymentType: "video_analysis", credits: 5, cents: 999, name: "RoutineX Competition Pack: 5 full reports", description: "Opens this report and adds 4 more for the season. They never expire." },
} as const;

export type ParentOffer = keyof typeof PARENT_OFFERS;

/**
 * Open the report a purchase was made for. Called after its credits are on the
 * account. Safe to call from every path that sees the sale: the unlock is
 * claimed once, so a second call never spends a second credit.
 */
export async function openPurchasedReport(
  svc: SupabaseClient,
  userId: string,
  metadata: Record<string, string> | null | undefined,
): Promise<boolean> {
  const videoId = metadata?.unlock_video_id;
  if (!videoId || !UUID.test(videoId)) return false;
  try {
    const r = await unlockSampleReport(svc, userId, videoId);
    if (!r.ok) console.error(`Purchase unlock: report ${videoId} stayed locked: ${r.message}`);
    return r.ok;
  } catch (err) {
    console.error("Purchase unlock failed (the credit is still on the account):", err);
    return false;
  }
}

/** Returns true once the sale is recorded, the credits are on the account and the report is open. */
export async function settleParentCheckout(svc: SupabaseClient, sessionId: string, videoId: string): Promise<boolean> {
  const session = await getStripe().checkout.sessions.retrieve(sessionId);
  const meta = (session.metadata ?? {}) as Record<string, string>;
  if (session.payment_status !== "paid" || meta.unlock_video_id !== videoId || !meta.user_id) return false;
  const offer = Object.values(PARENT_OFFERS).find((o) => o.paymentType === meta.payment_type);
  if (!offer) return false;

  const { error } = await svc.from("payments").insert({
    user_id: meta.user_id,
    stripe_session_id: session.id,
    stripe_payment_intent: typeof session.payment_intent === "string" ? session.payment_intent : null,
    payment_type: offer.paymentType,
    amount_cents: session.amount_total ?? offer.cents,
    currency: session.currency || "usd",
    status: "completed",
    credits_granted: offer.credits,
    referral_code: meta.referral_code || null,
    credits_applied: false,
  });
  // 23505: the webhook recorded it first. Its credits are applied exactly once below either way.
  if (error && error.code !== "23505") throw new Error(`payment insert: ${error.message}`);
  await applyPaymentCredits(svc, session.id);
  return openPurchasedReport(svc, meta.user_id, meta);
}
