"use client";

import { useEffect, useState } from "react";
import { Gift, Loader2, Star, X } from "lucide-react";
import { APP_STORE_ID } from "@/lib/app-store";
import { haptics } from "@/lib/haptics";
import { isIosShell } from "@/lib/native-iap";

/**
 * "How did this report land?" Once per account, after a real look at a report
 * (time on the page and some scrolling).
 *
 * The stars are about the report and go to Shaun. The App Store link is then
 * offered to everyone, whatever they tapped: Apple does not allow asking only
 * the happy ones. A written note can earn a paying family one more report,
 * once per account (the server decides; the line shows only when it will pay).
 */
const LS_KEY = "rx_review_prompt_done";

export default function RateReportPrompt({ analysisId }: { analysisId: string }) {
  const [visible, setVisible] = useState(false);
  const [step, setStep] = useState<"rate" | "note" | "thanks">("rate");
  const [rating, setRating] = useState(0);
  const [note, setNote] = useState("");
  const [publish, setPublish] = useState(false);
  const [name, setName] = useState("");
  const [sending, setSending] = useState(false);
  const [reward, setReward] = useState(false);
  const [granted, setGranted] = useState(false);
  const happy = rating >= 4;

  useEffect(() => {
    try {
      if (localStorage.getItem(LS_KEY)) return;
    } catch {
      /* private mode: the server flag still guards */
    }
    let scrolled = false;
    let elapsed = false;
    const show = () => scrolled && elapsed && setVisible(true);
    const onScroll = () => {
      if (window.scrollY > 700) {
        scrolled = true;
        show();
      }
    };
    const timer = window.setTimeout(() => {
      elapsed = true;
      show();
    }, 20_000);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  useEffect(() => {
    if (!visible) return;
    fetch("/api/feedback")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setReward(!!d?.rewardAvailable))
      .catch(() => {});
  }, [visible]);

  const record = async (payload: Record<string, unknown>) => {
    try {
      localStorage.setItem(LS_KEY, "1");
    } catch {
      /* ignore */
    }
    try {
      await fetch("/api/review-prompt", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ analysisId, platform: isIosShell() ? "ios" : "web", ...payload }),
      });
    } catch {
      /* never in the way */
    }
  };

  const send = async () => {
    setSending(true);
    const body = note.trim();
    try {
      const res = await fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "report_rating",
          promptKey: "report_stars",
          analysisId,
          rating: rating || null,
          body,
          platform: isIosShell() ? "ios" : "web",
          testimonial: happy && publish ? { allow: true, displayName: name.trim(), role: "RoutineX family" } : undefined,
        }),
      });
      const data = await res.json().catch(() => null);
      setGranted(!!data?.creditGranted);
    } catch {
      /* the rating itself is already saved */
    }
    await record({ rating, feedback: body });
    setSending(false);
    setStep("thanks");
  };

  if (!visible) return null;
  const close = () => {
    if (step === "rate") void record({ rating: null, dismissed: true });
    setVisible(false);
  };

  return (
    <div className="rx-prompt" role="dialog" aria-label="Rate this report" data-print-hide>
      <button type="button" onClick={close} aria-label="Close" className="app-icon-btn absolute right-1.5 top-1.5"><X className="h-5 w-5" /></button>

      {step === "rate" && (
        <>
          <h2 className="rx-h2 pr-10">How did this report land?</h2>
          <div className="mt-3 flex gap-1.5">
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                aria-label={`${n} ${n === 1 ? "star" : "stars"}`}
                className="p-1.5"
                onClick={() => {
                  haptics.select();
                  setRating(n);
                  void record({ rating: n });
                  setStep("note");
                }}
              >
                <Star className={`h-9 w-9 ${n <= rating ? "fill-[#FBBF24] text-[#FBBF24]" : "text-white/30"}`} aria-hidden />
              </button>
            ))}
          </div>
        </>
      )}

      {step === "note" && (
        <>
          <h2 className="rx-h2 pr-10">{happy ? "What helped most?" : "What was off?"}</h2>
          <p className="rx-sub mt-1 !text-[0.92rem]">{happy ? "A sentence goes straight to Shaun." : "It goes straight to Shaun, and we credit your account when a report misses."}</p>
          {reward && (
            <p className="mt-2 flex items-start gap-2 text-[0.86rem] leading-snug text-amber-200"><Gift className="mt-0.5 h-4 w-4 shrink-0" aria-hidden /> A real sentence adds one more report, once per account.</p>
          )}
          <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} maxLength={1500} aria-label="Your note" className="rx-field mt-3 !min-h-[4.6rem] resize-none" />
          {happy && (
            <label className="mt-2.5 flex items-start gap-2.5 text-[0.84rem] leading-snug text-[#C9C6D2]">
              <input type="checkbox" checked={publish} onChange={(e) => setPublish(e.target.checked)} className="rx-check !h-5 !w-5" />
              You can show this on routinex.org. Nothing about the dancer.
            </label>
          )}
          {happy && publish && <input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} placeholder="First name and state (optional)" className="rx-field mt-2.5" />}
          <button type="button" onClick={send} disabled={sending || note.trim().length < 3} className="rx-btn rx-btn-quiet rx-btn-sm rx-block mt-3">
            {sending ? <Loader2 className="h-4 w-4 animate-spin" aria-label="Sending" /> : "Send"}
          </button>
          <StoreButton rating={rating} onOpen={() => void record({ rating, clickedStore: true })} />
        </>
      )}

      {step === "thanks" && (
        <>
          <h2 className="rx-h2 pr-10">Thank you</h2>
          <p className="rx-sub mt-1 !text-[0.95rem]">{granted ? "One more report is on your account." : "Shaun has your note."}</p>
          <StoreButton rating={rating} onOpen={() => void record({ rating, clickedStore: true })} />
        </>
      )}
    </div>
  );
}

function StoreButton({ rating, onOpen }: { rating: number; onOpen: () => void }) {
  const app = isIosShell();
  return (
    <a
      href={app ? `itms-apps://apps.apple.com/app/id${APP_STORE_ID}?action=write-review` : `https://apps.apple.com/us/app/routinex-dance-cheer-ai/id${APP_STORE_ID}?action=write-review`}
      target={app ? undefined : "_blank"}
      rel="noopener noreferrer"
      onClick={onOpen}
      className={rating >= 4 ? "rx-btn rx-btn-main rx-btn-sm rx-block mt-2.5" : "mt-3 block text-center text-[0.86rem] text-[#C9C6D2] underline decoration-white/25 underline-offset-4"}
    >
      Review the app on the App Store
    </a>
  );
}
