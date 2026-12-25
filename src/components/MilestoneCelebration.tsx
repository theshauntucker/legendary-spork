"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Check, Gift, Loader2, Share2, Star, Trophy, Users } from "lucide-react";
import Confetti from "@/components/Confetti";
import Sheet from "@/components/app/Sheet";
import { APP_STORE_ID } from "@/lib/app-store";
import { haptics } from "@/lib/haptics";
import { isIosShell } from "@/lib/native-iap";
import { shareLink } from "@/lib/share";

/**
 * The celebration card. Once per account per milestone: a first report, a
 * personal best, an award level up, a third routine, a Diamond. The page hands
 * down the ones this account has not seen, highest value first; the first is
 * shown and marked spent. One ask on each, never two.
 */
export type MilestoneAsk = "review" | "share" | "refer" | "feedback";

export interface Milestone {
  key: string;
  eyebrow: string;
  title: string;
  body: string;
  stat?: string;
  ask: MilestoneAsk;
}

export default function MilestoneCelebration({
  milestones, videoId, line, scoreUrl,
}: {
  milestones: Milestone[];
  videoId: string;
  /** "Lyrical solo: 279 out of 300, High Gold" */
  line: string;
  scoreUrl: string | null;
}) {
  const [active] = useState<Milestone | null>(milestones[0] ?? null);
  const [visible, setVisible] = useState(false);
  const [copied, setCopied] = useState(false);
  const [note, setNote] = useState("");
  const [sending, setSending] = useState(false);
  const [reward, setReward] = useState(false);
  const [result, setResult] = useState<"sent" | "granted" | null>(null);

  useEffect(() => {
    if (!active) return;
    // Let the report land first. It is a reward, not a gate.
    const timer = window.setTimeout(() => {
      setVisible(true);
      haptics.milestone();
    }, 2200);
    fetch("/api/milestone", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ key: active.key, videoId }),
    }).catch(() => {});
    if (active.ask === "feedback") {
      fetch("/api/feedback")
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => setReward(!!d?.rewardAvailable))
        .catch(() => {});
    }
    return () => window.clearTimeout(timer);
  }, [active, videoId]);

  if (!active) return null;
  const close = () => setVisible(false);

  const share = async () => {
    const out = await shareLink({ title: "RoutineX", text: `${line}. Scored by RoutineX.`, url: scoreUrl ?? "https://routinex.org" });
    if (out === "shared") close();
    if (out === "copied") {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    }
  };

  const send = async () => {
    setSending(true);
    let granted = false;
    try {
      const res = await fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind: "milestone", promptKey: active.key, body: note.trim(), videoId, platform: isIosShell() ? "ios" : "web" }),
      });
      granted = !!(await res.json().catch(() => null))?.creditGranted;
    } catch {
      /* ignore */
    }
    setSending(false);
    setResult(granted ? "granted" : "sent");
  };

  const app = isIosShell();
  return (
    <Sheet open={visible} onClose={close} title={active.title}>
      <Confetti count={26} seed={active.key.length} />
      {active.stat && (
        <p className="mt-2 flex items-center gap-2.5 font-[family-name:var(--font-display)] text-[2.6rem] font-semibold leading-tight text-[#FCD34D]">
          <Trophy className="h-7 w-7" aria-hidden /> {active.stat}
        </p>
      )}
      <p className="rx-sub mt-2">{active.body}</p>

      <div className="relative mt-5">
        {active.ask === "review" && (
          <a
            href={app ? `itms-apps://apps.apple.com/app/id${APP_STORE_ID}?action=write-review` : `https://apps.apple.com/us/app/routinex-dance-cheer-ai/id${APP_STORE_ID}?action=write-review`}
            target={app ? undefined : "_blank"}
            rel="noopener noreferrer"
            onClick={close}
            className="rx-btn rx-btn-main rx-block"
          >
            <Star className="h-5 w-5" aria-hidden /> Review RoutineX on the App Store
          </a>
        )}
        {active.ask === "share" && (
          <button type="button" onClick={share} className="rx-btn rx-btn-main rx-block">
            {copied ? <><Check className="h-5 w-5" aria-hidden /> Link copied</> : <><Share2 className="h-5 w-5" aria-hidden /> Share the score</>}
          </button>
        )}
        {active.ask === "refer" && (
          <Link href="/referrals" className="rx-btn rx-btn-main rx-block"><Users className="h-5 w-5" aria-hidden /> Invite a teammate</Link>
        )}
        {active.ask === "feedback" &&
          (result ? (
            <p className="text-[0.98rem] text-white" role="status">{result === "granted" ? "Thank you. One more report is on your account." : "Thank you. Shaun has your note."}</p>
          ) : (
            <>
              {reward && <p className="mb-2.5 flex items-start gap-2 text-[0.88rem] leading-snug text-amber-200"><Gift className="mt-0.5 h-4 w-4 shrink-0" aria-hidden /> A real sentence adds one more report to your account, once.</p>}
              <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} maxLength={800} aria-label="What surprised you" placeholder="The thing I didn't expect was" className="rx-field !min-h-[4.6rem] resize-none" />
              <button type="button" onClick={send} disabled={sending || note.trim().length < 3} className="rx-btn rx-btn-main rx-block mt-3">
                {sending ? <Loader2 className="h-5 w-5 animate-spin" aria-label="Sending" /> : "Send it to Shaun"}
              </button>
            </>
          ))}
        <button type="button" onClick={close} className="mt-1.5 min-h-11 w-full text-[0.92rem] text-[#A9A7B2]">Back to the report</button>
      </div>
    </Sheet>
  );
}
