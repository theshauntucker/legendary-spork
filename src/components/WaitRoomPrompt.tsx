"use client";

import { useEffect, useState } from "react";
import { Check, Gift, Loader2 } from "lucide-react";
import { haptics } from "@/lib/haptics";
import { isIosShell } from "@/lib/native-iap";
import { WAIT_ROOM_CHOICES } from "@/lib/wait-room";

/**
 * One question while the judges work. The answer is saved with the video and
 * the report points straight at the part that answers it.
 *
 * It sits in the page, under the progress, instead of sliding over it. A
 * written note can still earn a paying family one report (the server decides).
 */
export default function WaitRoomPrompt({ videoId }: { videoId: string }) {
  const key = `rx_wait_prompt_${videoId}`;
  const [step, setStep] = useState<"ask" | "note" | "done">("ask");
  const [choice, setChoice] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [sending, setSending] = useState(false);
  const [reward, setReward] = useState(false);
  const [granted, setGranted] = useState(false);

  useEffect(() => {
    try {
      if (localStorage.getItem(key)) setStep("done");
    } catch {
      /* private mode */
    }
    fetch("/api/feedback")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setReward(!!d?.rewardAvailable))
      .catch(() => {});
  }, [key]);

  const post = async (body: Record<string, unknown>) => {
    try {
      const res = await fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind: "pre_analysis", promptKey: "waitroom_focus", videoId, platform: isIosShell() ? "ios" : "web", ...body }),
      });
      const data = await res.json().catch(() => null);
      return !!data?.creditGranted;
    } catch {
      return false;
    }
  };

  const mark = () => {
    try {
      localStorage.setItem(key, "1");
    } catch {
      /* ignore */
    }
  };

  const pick = (label: string) => {
    haptics.tap();
    setChoice(label);
    setStep("note");
    mark();
    void post({ choice: label });
  };

  const send = async () => {
    setSending(true);
    setGranted(await post({ choice, body: note.trim() }));
    setSending(false);
    setStep("done");
  };

  if (step === "done" && !choice) return null;

  return (
    <section className="rx-card rx-pad" aria-label="While you wait">
      {step === "ask" && (
        <>
          <h2 className="rx-h2">What do you most want to know?</h2>
          <p className="rx-sub mt-1 !text-[0.92rem]">We&apos;ll point you to the answer in the report.</p>
          <div className="mt-4 grid gap-2">
            {WAIT_ROOM_CHOICES.map((c) => (
              <button key={c.key} type="button" onClick={() => pick(c.label)} className="rx-choice">
                {c.label}
              </button>
            ))}
          </div>
        </>
      )}

      {step === "note" && (
        <>
          <p className="flex items-center gap-2 text-[0.95rem] font-semibold text-white">
            <Check className="h-5 w-5 text-[#FBBF24]" aria-hidden /> {choice}
          </p>
          <label htmlFor="wait-note" className="rx-sub mt-3 block !text-[0.92rem]">
            Anything else you&apos;ve been wondering about this routine? Shaun reads every note.
          </label>
          {reward && (
            <p className="mt-2.5 flex items-start gap-2 text-[0.86rem] leading-snug text-amber-200">
              <Gift className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
              Leave a real sentence and one more report is on us, once per account.
            </p>
          )}
          <textarea
            id="wait-note"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            rows={2}
            maxLength={600}
            placeholder="The turns have been inconsistent all season"
            className="rx-field mt-3 !min-h-[4.6rem] resize-none"
          />
          <button type="button" onClick={send} disabled={sending || note.trim().length < 3} className="rx-btn rx-btn-quiet rx-btn-sm rx-block mt-2.5">
            {sending ? <Loader2 className="h-4 w-4 animate-spin" aria-label="Sending" /> : "Send note"}
          </button>
        </>
      )}

      {step === "done" && (
        <p className="flex items-center gap-2 text-[0.95rem] text-white" role="status">
          <Check className="h-5 w-5 shrink-0 text-[#FBBF24]" aria-hidden />
          {granted ? "Thank you. One more report is on your account." : "Thank you. Your note is with Shaun."}
        </p>
      )}
    </section>
  );
}
