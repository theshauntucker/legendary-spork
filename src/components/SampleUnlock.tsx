"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Loader2, LockOpen } from "lucide-react";
import OfferPicker, { useOfferPrice } from "@/components/app/OfferPicker";
import AskParent from "@/components/report/AskParent";
import type { SampleSummaryProps } from "@/components/report/types";
import { nextAward } from "@/lib/award";
import { haptics } from "@/lib/haptics";
import type { UserRole } from "@/lib/user-role";

export type { SampleSummaryProps };

/**
 * The one ask on a free sample report: open the rest of it.
 *
 * Every payment goes through startCheckout(), so the web pays with Stripe and
 * the iPhone app pays with Apple, and both land back on this report, open. A
 * dancer without a card can hand it to a parent instead.
 */
export default function SampleUnlock({
  videoId, score, sample, creditsRemaining, framesExpireAt, asked, role, parentUrl, parentMessage, first,
}: {
  videoId: string;
  score: number;
  sample: SampleSummaryProps | null;
  creditsRemaining: number;
  framesExpireAt?: string | null;
  asked?: { label: string; answer: string } | null;
  role?: UserRole | null;
  parentUrl?: string | null;
  parentMessage: string;
  first?: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [timeLeft, setTimeLeft] = useState<string | null>(null);

  // A real deadline: the frames are deleted 24 hours after the run.
  useEffect(() => {
    if (!framesExpireAt) return;
    const end = new Date(framesExpireAt).getTime();
    const tick = () => {
      const ms = end - Date.now();
      if (ms <= 0) return setTimeLeft(null);
      const h = Math.floor(ms / 3_600_000);
      const m = Math.max(1, Math.floor((ms % 3_600_000) / 60_000));
      setTimeLeft(h > 0 ? `${h} ${h === 1 ? "hour" : "hours"}` : `${m} ${m === 1 ? "minute" : "minutes"}`);
    };
    tick();
    const t = setInterval(tick, 30_000);
    return () => clearInterval(t);
  }, [framesExpireAt]);

  const show = () => {
    haptics.success();
    router.replace(`/analysis/${videoId}?unlocked=1`);
    router.refresh();
  };

  const spendCredit = async () => {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/unlock-report", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ videoId }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.ok) return show();
      setError(data?.error || "The report didn't open. Nothing was used. Try again.");
    } catch {
      setError("The connection dropped. Nothing was used. Try again.");
    }
    setBusy(false);
  };

  const next = nextAward(score);
  const notes = sample?.lockedNoteCount ?? 0;
  const fixes = sample?.fixCount ?? 0;
  const title =
    next && next.points <= 4
      ? `${next.points} ${next.points === 1 ? "point" : "points"} from ${next.label}. See what's holding it back`
      : `See why it scored ${score}, and what to fix first`;
  const rows = [
    fixes > 0 ? `${fixes} fixes in order of points, with a drill for each` : "The fixes in order of points, with a drill for each",
    notes > 0 ? `${notes} more judge notes on the circled moments` : "Every judge note on the circled moments",
    "What the panel wrote on technique, performance and choreography",
    "A PDF for the teacher or coach",
  ];

  return (
    <section id="unlock" className="rx-card rx-card-lit rx-pad scroll-mt-24" aria-label="Open the full report" data-print-hide>
      <h2 className="rx-h2 !text-[1.6rem]">{title}</h2>
      {asked && (
        <p className="mt-3 rounded-2xl bg-white/[0.06] px-4 py-3 text-[0.95rem] leading-relaxed text-[#ECEAF1]">
          You asked: <span className="font-semibold text-white">{asked.label}</span> {asked.answer}
        </p>
      )}
      <ul className="mt-4 space-y-2">
        {rows.map((r) => (
          <li key={r} className="flex items-start gap-2.5 text-[0.96rem] leading-snug text-[#E3E1E9]">
            <Check className="mt-0.5 h-[1.1rem] w-[1.1rem] shrink-0 text-[#FBBF24]" aria-hidden /> {r}
          </li>
        ))}
      </ul>

      <div className="mt-5">
        {creditsRemaining > 0 ? (
          <>
            <button type="button" onClick={spendCredit} disabled={busy} className="rx-btn rx-btn-main rx-block">
              {busy ? <Loader2 className="h-5 w-5 animate-spin" aria-label="Opening" /> : <><LockOpen className="h-5 w-5" aria-hidden /> Open it with 1 report</>}
            </button>
            <p className="rx-note mt-2 text-center">You have {creditsRemaining} {creditsRemaining === 1 ? "report" : "reports"} on your account.</p>
            {error && <p role="alert" className="mt-3 text-center text-sm text-rose-200">{error}</p>}
          </>
        ) : (
          <OfferPicker mode="unlock" unlockVideoId={videoId} first={first} onDone={show}>
            {parentUrl && role !== "parent" && role !== "coach" && (
              <AskParent videoId={videoId} url={parentUrl} message={parentMessage} main={role === "dancer"} />
            )}
          </OfferPicker>
        )}
      </div>

      <p className="rx-note mt-4 text-center">
        {timeLeft ? `The circled frames are deleted for privacy in ${timeLeft}. ` : ""}Something off in the report? Email us and we credit your account.
      </p>
    </section>
  );
}

/** The bar at the bottom of a locked report. Steps aside while the offer itself is on screen. */
export function SampleUnlockBar({ creditsRemaining, first }: { creditsRemaining: number; first?: boolean }) {
  const [offerVisible, setOfferVisible] = useState(false);
  const price = useOfferPrice(first);
  useEffect(() => {
    const el = document.getElementById("unlock");
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setOfferVisible(e.isIntersecting), { rootMargin: "0px 0px -20% 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <div className="rx-unlock-bar" data-hidden={offerVisible || undefined} aria-hidden={offerVisible} data-print-hide>
      <button type="button" tabIndex={offerVisible ? -1 : 0} onClick={goToUnlock} className="rx-btn rx-btn-main rx-block">
        <LockOpen className="h-[1.15rem] w-[1.15rem]" aria-hidden /> {creditsRemaining > 0 ? "Open the full report" : `Full report from ${price("single")}`}
      </button>
    </div>
  );
}

/** Scroll to the offer. Used by every locked note, fix and category. */
export function goToUnlock() {
  haptics.tap();
  document.getElementById("unlock")?.scrollIntoView({ behavior: "smooth", block: "start" });
}
