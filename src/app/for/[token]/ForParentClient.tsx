"use client";

import { useEffect, useState } from "react";
import { Check, CreditCard, Loader2, ShieldCheck } from "lucide-react";
import { track } from "@/lib/track";

type Offer = "single" | "pack";

export default function ForParentClient({
  token, sessionId, open: openAtLoad, who, noteCount, fixCount, first,
}: {
  token: string;
  /** Back from the card page: this payment is being confirmed. */
  sessionId: string | null;
  open: boolean;
  who: string | null;
  noteCount: number;
  fixCount: number;
  /** The first-report price applies (INTRO_OFFER=1). */
  first: boolean;
}) {
  const [open, setOpen] = useState(openAtLoad);
  const [confirming, setConfirming] = useState(!!sessionId && !openAtLoad);
  const [slow, setSlow] = useState(false);
  const [offer, setOffer] = useState<Offer>("single");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!confirming || !sessionId) return;
    let live = true;
    let tries = 0;
    const ask = async () => {
      try {
        const r = await fetch(`/api/parent-checkout?token=${encodeURIComponent(token)}&session_id=${encodeURIComponent(sessionId)}`);
        const d = (await r.json()) as { open?: boolean };
        if (!live) return;
        if (d.open) {
          setOpen(true);
          setConfirming(false);
          return;
        }
      } catch {
        /* try again */
      }
      if (!live) return;
      tries += 1;
      if (tries >= 8) setSlow(true);
      setTimeout(ask, tries < 8 ? 2000 : 6000);
    };
    void ask();
    return () => {
      live = false;
    };
  }, [confirming, sessionId, token]);

  const pay = async () => {
    setBusy(true);
    setError("");
    track("unlock_tapped", { offer, where: "parent_link" });
    try {
      const res = await fetch("/api/parent-checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, offer }),
      });
      const d = (await res.json()) as { url?: string; error?: string; open?: boolean };
      if (d.url) {
        window.location.href = d.url;
        return;
      }
      if (d.open) setOpen(true);
      else setError(d.error || "The payment page didn't open. Nothing was charged. Try again.");
    } catch {
      setError("The connection dropped. Nothing was charged. Try again.");
    }
    setBusy(false);
  };

  if (open) {
    return (
      <div className="rx-card rx-card-lit rx-pad mt-6" role="status">
        <span className="flex h-11 w-11 items-center justify-center rounded-full bg-[#FBBF24]/15 text-[#FBBF24]"><Check className="h-6 w-6" aria-hidden /></span>
        <h2 className="rx-h2 mt-3">{sessionId ? "Thank you. It's open" : "This report is already open"}</h2>
        <p className="rx-sub mt-1.5">
          {who ? `${who} can read all of it now` : "All of it can be read now"} in RoutineX: every judge note, the fixes in order, and a PDF for the teacher.
        </p>
      </div>
    );
  }

  if (confirming) {
    return (
      <div className="rx-card rx-card-lit rx-pad mt-6" role="status">
        <p className="flex items-center gap-3 text-[1.02rem] font-semibold text-white"><Loader2 className="h-5 w-5 animate-spin" aria-hidden /> Opening the report</p>
        <p className="rx-sub mt-1.5">
          {slow
            ? "Your payment went through and the report is still opening. You can close this page. If it isn't open in a few minutes, email danceroutinex@gmail.com and we'll sort it out."
            : "This takes a few seconds."}
        </p>
      </div>
    );
  }

  const one = first ? "$0.99" : "$1.99";
  const rows = [
    noteCount > 1 ? `${noteCount} judge notes, each tied to a moment in the video` : "Every judge note, tied to a moment in the video",
    fixCount > 0 ? `${fixCount} fixes in order of points, with a drill for each` : "The fixes in order of points, with a drill for each",
    "A PDF to hand to the teacher or coach",
  ];
  const offers: Array<{ id: Offer; title: string; detail: string; price: string }> = [
    { id: "single", title: "This report", detail: "One payment.", price: one },
    { id: "pack", title: "5 reports", detail: "This one and 4 more this season. They never expire.", price: "$9.99" },
  ];

  return (
    <div className="rx-card rx-card-lit rx-pad mt-6">
      <h2 className="rx-h2">Open the full report</h2>
      <ul className="mt-3 space-y-2">
        {rows.map((r) => (
          <li key={r} className="flex items-start gap-2.5 text-[0.95rem] leading-snug text-[#E3E1E9]">
            <Check className="mt-0.5 h-[1.1rem] w-[1.1rem] shrink-0 text-[#FBBF24]" aria-hidden /> {r}
          </li>
        ))}
      </ul>
      <div className="rx-offers mt-5" role="radiogroup" aria-label="Choose how much">
        {offers.map((o) => (
          <button key={o.id} type="button" role="radio" aria-checked={offer === o.id} disabled={busy} onClick={() => setOffer(o.id)} className="rx-offer">
            <span className="rx-dot" aria-hidden />
            <span className="min-w-0 flex-1">
              <span className="block font-semibold text-white">{o.title}</span>
              <span className="mt-0.5 block text-[0.84rem] leading-snug text-[#A9A7B2]">{o.detail}</span>
            </span>
            <span className="shrink-0 text-[1.05rem] font-bold tabular-nums text-white">{o.price}</span>
          </button>
        ))}
      </div>
      <button type="button" onClick={pay} disabled={busy} className="rx-btn rx-btn-main rx-block mt-4">
        {busy ? <Loader2 className="h-5 w-5 animate-spin" aria-label="Opening the payment page" /> : <><CreditCard className="h-5 w-5" aria-hidden /> {offer === "single" ? `Open it for ${one}` : "Get 5 reports for $9.99"}</>}
      </button>
      {error && <p role="alert" className="mt-3 rounded-2xl bg-rose-500/10 px-4 py-3 text-sm leading-relaxed text-rose-200">{error}</p>}
      <p className="mt-3 flex items-center justify-center gap-1.5 text-center text-[0.84rem] text-[#C9C6D2]">
        <ShieldCheck className="h-4 w-4 shrink-0 text-[#FBBF24]" aria-hidden /> No account needed. Card or Apple Pay, through Stripe.
      </p>
      <p className="rx-note mt-1.5 text-center">Something off in the report? Email us and we credit the account.</p>
    </div>
  );
}
