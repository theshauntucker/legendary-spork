"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Loader2 } from "lucide-react";
import { startCheckout, type CheckoutType } from "@/lib/checkout";
import { getNativePrices, isIosShell } from "@/lib/native-iap";
import { haptics } from "@/lib/haptics";
import { useQuietCorner } from "@/lib/quiet-corner";
import { track } from "@/lib/track";

/**
 * The one way to buy reports, used on a locked sample, on the dashboard and on
 * the upload screen when the account is out of reports.
 *
 * Three choices as rows, one button. The button always says exactly what will
 * be charged. Prices are the ones in the pricing source of truth (Dec 13
 * 2026); inside the iPhone app Apple's own price for the person's country
 * replaces them, because that is what they will be charged.
 */
type Offer = Extract<CheckoutType, "single" | "subscription" | "pack">;

type Priced = Offer | "spotlight";

const APPLE_ID: Record<Priced, string> = { single: "routinex_single", subscription: "routinex_monthly", pack: "routinex_pack", spotlight: "routinex_spotlight" };
const USD: Record<Priced, string> = { single: "$1.99", subscription: "$4.99", pack: "$9.99", spotlight: "$14.99" };

const COPY: Record<"unlock" | "buy", Record<Offer, { title: string; detail: string; button: (price: string) => string }>> = {
  unlock: {
    single: { title: "This report", detail: "Open it in full. One payment.", button: (p) => `Unlock this report for ${p}` },
    subscription: { title: "Season Member", detail: "This report and 3 more this month, then 4 a month. Practice plans included.", button: (p) => `Unlock and join for ${p} a month` },
    pack: { title: "Competition Pack", detail: "This report and 4 more. They never expire.", button: (p) => `Unlock with the 5-pack for ${p}` },
  },
  buy: {
    single: { title: "One full report", detail: "One routine, scored in full. Never expires.", button: (p) => `Get one report for ${p}` },
    subscription: { title: "Season Member", detail: "4 full reports a month, practice plans and the Season Tracker. Rate locked while you stay subscribed.", button: (p) => `Join for ${p} a month` },
    pack: { title: "Competition Pack", detail: "5 full reports for the season. They never expire.", button: (p) => `Get 5 reports for ${p}` },
  },
};

const ORDER: Offer[] = ["single", "subscription", "pack"];

const FIRST_USD = "$0.99";
const FIRST_APPLE_ID = "routinex_intro";

/**
 * Apple's price for this person in the iPhone app, ours on the web.
 *
 * `first`: this account may open its first report at the first-report price.
 * The server only ever says so while INTRO_OFFER=1 is set in Vercel (it is off).
 * In the app it also needs Apple's own 99¢ product to be on sale; without it
 * the normal price is shown and charged.
 */
export function useOfferPrices(first = false): { price: (o: Priced) => string; intro: boolean } {
  const [app, setApp] = useState(false);
  const [native, setNative] = useState<Record<string, string> | null>(null);
  useEffect(() => {
    let live = true;
    setApp(isIosShell());
    getNativePrices().then((p) => live && setNative(p)).catch(() => {});
    return () => {
      live = false;
    };
  }, []);
  const intro = first && (app ? !!native?.[FIRST_APPLE_ID] : true);
  return {
    intro,
    price: (o) => (o === "single" && intro ? (native?.[FIRST_APPLE_ID] ?? FIRST_USD) : (native?.[APPLE_ID[o]] ?? USD[o])),
  };
}

export const useOfferPrice = (first = false) => useOfferPrices(first).price;

export default function OfferPicker({
  mode,
  unlockVideoId,
  initial = "single",
  first = false,
  onDone,
  children,
}: {
  mode: "unlock" | "buy";
  unlockVideoId?: string;
  initial?: Offer;
  /** The first-report price applies to "This report" (see useOfferPrices). */
  first?: boolean;
  /** The purchase finished here (iPhone app). On the web the browser is already on its way to Stripe. */
  onDone: () => void;
  /** Anything that belongs right under the button. */
  children?: React.ReactNode;
}) {
  const [pick, setPick] = useState<Offer>(initial);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ kind: "error" | "pending"; text: string } | null>(null);
  const { price, intro } = useOfferPrices(first);
  const quiet = useQuietCorner<HTMLDivElement>();

  const buy = async () => {
    if (busy) return;
    setBusy(true);
    setNote(null);
    track("unlock_tapped", { offer: pick, where: mode });
    const result = await startCheckout(pick === "single" && intro ? "intro" : pick, unlockVideoId ? { unlockVideoId } : undefined);
    if (!result.ok) {
      setBusy(false);
      if (result.pending) setNote({ kind: "pending", text: result.error });
      else if (!result.cancelled) {
        haptics.error();
        setNote({ kind: "error", text: result.error });
      }
      return;
    }
    if (!result.redirected) {
      haptics.success();
      onDone();
      setBusy(false);
    }
  };

  return (
    <div ref={quiet}>
      <div className="rx-offers" role="radiogroup" aria-label="Choose how to pay">
        {ORDER.map((o) => {
          const c = COPY[mode][o];
          return (
            <button
              key={o}
              type="button"
              role="radio"
              aria-checked={pick === o}
              disabled={busy}
              className="rx-offer"
              onClick={() => {
                haptics.tap();
                setPick(o);
              }}
            >
              <span className="rx-dot" aria-hidden />
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-center gap-x-2 text-[1rem] font-semibold text-white">
                  {c.title}
                  {o === "subscription" && <span className="rx-tag">Lowest price per report</span>}
                </span>
                <span className="mt-0.5 block text-[0.84rem] leading-snug text-[#A9A7B2]">{o === "single" && intro ? `Your first full report. ${USD.single} after that.` : c.detail}</span>
              </span>
              <span className="shrink-0 text-right text-[1.05rem] font-bold tabular-nums text-white">
                {price(o)}
                {o === "subscription" && <span className="block text-[0.74rem] font-medium text-[#A9A7B2]">a month</span>}
              </span>
            </button>
          );
        })}
      </div>

      <button type="button" onClick={buy} disabled={busy} className="rx-btn rx-btn-main rx-block mt-4">
        {busy ? <Loader2 className="h-5 w-5 animate-spin" aria-label="Working on it" /> : COPY[mode][pick].button(price(pick))}
      </button>

      {pick === "subscription" && (
        <p className="rx-note mt-2.5 text-center">
          {price("subscription")} a month. Renews automatically until you cancel, any time.{" "}
          <Link href="/terms" className="underline underline-offset-2">Terms</Link> ·{" "}
          <Link href="/privacy" className="underline underline-offset-2">Privacy</Link>
        </p>
      )}

      {note && (
        <p role="alert" className={`mt-3 rounded-2xl px-4 py-3 text-sm leading-relaxed ${note.kind === "pending" ? "bg-[#FBBF24]/10 text-amber-100" : "bg-rose-500/10 text-rose-200"}`}>
          {note.text}
        </p>
      )}

      {children}
    </div>
  );
}
