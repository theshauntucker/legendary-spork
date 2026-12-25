/**
 * Unified checkout entry point. All buy-buttons across the app call
 * `startCheckout(type)` instead of hitting /api/checkout directly.
 *
 * On the web → opens Stripe Checkout in a redirect (existing behavior).
 * Inside the iOS Capacitor shell → triggers native StoreKit IAP and
 * submits the receipt to /api/iap/validate-receipt for fulfillment.
 *
 * Why one helper:
 *   - The buy buttons live in 4+ places (Hero, Pricing, Dashboard, upload).
 *   - We want both flows to land users in the same Supabase state, with
 *     the same credit-grant logic, fired from a single audited code path.
 *   - Apple guideline 2.1(b) requires iOS purchases to use StoreKit;
 *     calling Stripe Checkout from inside the iOS WebView is a hard reject.
 *
 * Usage in components:
 *   const result = await startCheckout("subscription");
 *   if (!result.ok) showError(result.error);
 *   // Web flow redirects to Stripe; iOS flow returns { ok: true } once
 *   // the receipt is validated server-side and credits are granted.
 */

import {
  isIosShell,
  purchaseNative,
  submitReceiptToServer,
  markPurchaseFulfilled,
  rememberUnlock,
  forgetUnlock,
} from "./native-iap";
import { webTypeToIapProductId } from "./iap-products";

export type CheckoutType =
  | "spotlight"
  | "intro"
  | "single"
  | "bogo"
  | "pack"
  | "subscription"
  | "studio_subscription";

export type CheckoutResult =
  | { ok: true; redirected: boolean }
  | { ok: false; error: string; cancelled?: boolean; /** Waiting for a parent's approval (Ask to Buy). */ pending?: boolean };

export async function startCheckout(
  type: CheckoutType,
  options?: { referralCode?: string; /** Locked sample report to open with this purchase. */ unlockVideoId?: string; /** Website: come back to this practice plan after paying. */ planVideoId?: string }
): Promise<CheckoutResult> {
  // ── iOS native path ──────────────────────────────────────────────────────
  if (isIosShell()) {
    const productId = webTypeToIapProductId(type);
    // Kept until the report is really open, so a purchase that is approved or
    // confirmed later still opens the report it was made for.
    if (options?.unlockVideoId) rememberUnlock(options.unlockVideoId, productId);
    const purchase = await purchaseNative(productId);
    if (!purchase.ok) {
      const charged = /went through/i.test(purchase.error);
      if (!purchase.pending && !charged) forgetUnlock();
      return { ok: false, error: purchase.error, cancelled: purchase.cancelled, pending: purchase.pending };
    }
    const fulfilled = await submitReceiptToServer({
      receipt: purchase.receipt,
      jws: purchase.jws,
      transactionId: purchase.transactionId,
      productId: purchase.productId,
    });
    if (!fulfilled.ok) {
      // The customer HAS been charged. purchaseNative() already queued
      // this transaction and we deliberately do not finish it, so Apple
      // re-delivers it and the boot sweep in NativeIapBoot will fulfil
      // it. Tell them that rather than implying the money vanished.
      return {
        ok: false,
        error: `${fulfilled.error} — your purchase went through and your credits will be applied automatically next time you open the app.`,
      };
    }

    // Credits are persisted. Clear the pending queue and tell StoreKit
    // the transaction is consumed so Apple stops re-delivering it.
    await markPurchaseFulfilled(purchase.transactionId);

    // Bought from a locked sample report — open it with the new credit. If
    // this call fails the credit is still on the account and the report page
    // offers a one-tap "Unlock with 1 credit", so the purchase is never lost.
    if (options?.unlockVideoId) {
      try {
        const res = await fetch("/api/unlock-report", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ videoId: options.unlockVideoId }),
        });
        if (res.ok) forgetUnlock();
      } catch {
        /* report page retries */
      }
    }
    return { ok: true, redirected: false };
  }

  // ── Web Stripe path (unchanged) ─────────────────────────────────────────
  try {
    const res = await fetch("/api/checkout", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type,
        ...(options?.referralCode ? { referralCode: options.referralCode } : {}),
        ...(options?.unlockVideoId ? { unlockVideoId: options.unlockVideoId } : {}),
        ...(options?.planVideoId ? { planVideoId: options.planVideoId } : {}),
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      return { ok: false, error: data?.error ?? `HTTP ${res.status}` };
    }
    if (data.url) {
      window.location.href = data.url;
      return { ok: true, redirected: true };
    }
    return { ok: false, error: "Stripe didn't return a checkout URL" };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Network error during checkout",
    };
  }
}
