"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Lock, Check, Loader2, Clock, ShieldCheck } from "lucide-react";
import { startCheckout, type CheckoutType } from "@/lib/checkout";

export interface SampleSummaryProps {
  noteCount: number;
  lockedNoteCount: number;
  fixCount: number;
  highImpactFixes: number;
}

/**
 * The one ask on a free sample report: open the rest of it.
 *
 * Shown twice on a locked report — once right under the judge sheet and once
 * at the bottom — plus a slim bar pinned to the bottom of the screen. Every
 * button goes through startCheckout(), so the web pays with Stripe and the
 * iPhone app pays with Apple, and both land back on this report, open.
 */
export default function SampleUnlock({
  videoId,
  dancerName,
  sample,
  creditsRemaining,
  framesExpireAt,
  id,
}: {
  videoId: string;
  dancerName: string;
  sample: SampleSummaryProps | null;
  creditsRemaining: number;
  framesExpireAt?: string | null;
  id?: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState<CheckoutType | "credit" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [timeLeft, setTimeLeft] = useState<string | null>(null);

  // Real deadline, not a marketing one: frames are deleted 24h after the run.
  useEffect(() => {
    if (!framesExpireAt) return;
    const end = new Date(framesExpireAt).getTime();
    const tick = () => {
      const ms = end - Date.now();
      if (ms <= 0) return setTimeLeft(null);
      const h = Math.floor(ms / 3_600_000);
      const m = Math.floor((ms % 3_600_000) / 60_000);
      setTimeLeft(h > 0 ? `${h}h ${m}m` : `${m}m`);
    };
    tick();
    const t = setInterval(tick, 30_000);
    return () => clearInterval(t);
  }, [framesExpireAt]);

  const useExistingCredit = async () => {
    if (busy) return;
    setBusy("credit");
    setError(null);
    try {
      const res = await fetch("/api/unlock-report", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ videoId }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.ok) {
        router.replace(`/analysis/${videoId}?unlocked=1`);
        router.refresh();
        return;
      }
      setError(data?.error || "Could not unlock the report. Nothing was charged.");
    } catch {
      setError("Network problem. Nothing was charged — try again.");
    }
    setBusy(null);
  };

  const buy = async (type: CheckoutType) => {
    if (busy) return;
    setBusy(type);
    setError(null);
    const result = await startCheckout(type, { unlockVideoId: videoId });
    if (!result.ok) {
      if (!result.cancelled) setError(result.error);
      setBusy(null);
      return;
    }
    // Web: the browser is already on its way to Stripe and comes back to this
    // report through /success. iPhone: the purchase is done — reload it open.
    if (!result.redirected) {
      router.replace(`/analysis/${videoId}?unlocked=1`);
      router.refresh();
    }
  };

  const who = dancerName && dancerName !== "Dancer" ? `${dancerName}'s` : "the";
  const notes = sample?.lockedNoteCount ?? 0;
  const fixes = sample?.fixCount ?? 0;

  const rows = [
    notes > 0
      ? `${notes} more timestamped ${notes === 1 ? "note" : "notes"} — what the judges saw at each circled moment`
      : "Every timestamped note — what the judges saw at each circled moment",
    fixes > 0
      ? `${fixes} ${fixes === 1 ? "fix" : "fixes"} ranked by how much each one is worth, with a drill for each`
      : "The fixes, ranked by how much each one is worth, with a drill for each",
    "Written feedback from the panel on Technique, Performance, Choreography and Overall Impression",
    "A PDF to hand to the teacher, and a place in the Season Tracker",
  ];

  return (
    <div id={id} className="scroll-mt-24" data-print-hide>
      <div className="rounded-2xl border border-gold-400/30 bg-gradient-to-br from-primary-600/20 via-accent-500/10 to-gold-500/15 p-5 sm:p-7">
        <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-gold-400">
          <Lock className="h-3.5 w-3.5" />
          Free sample report
        </div>
        <h2 className="mt-2 text-xl sm:text-2xl font-bold text-white">
          You have the score. Unlock {who} full report to see why.
        </h2>

        <ul className="mt-4 space-y-2">
          {rows.map((r) => (
            <li key={r} className="flex items-start gap-2.5 text-sm text-surface-200 leading-relaxed">
              <Check className="mt-0.5 h-4 w-4 shrink-0 text-green-400" />
              <span>{r}</span>
            </li>
          ))}
        </ul>

        {timeLeft && (
          <div className="mt-4 inline-flex items-center gap-2 rounded-full bg-black/30 px-3 py-1.5 text-xs font-semibold text-gold-400">
            <Clock className="h-3.5 w-3.5" />
            The frames and circles are deleted for privacy in {timeLeft}
          </div>
        )}

        {creditsRemaining > 0 ? (
          <div className="mt-5">
            <button
              onClick={useExistingCredit}
              disabled={!!busy}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-full bg-gradient-to-r from-primary-600 via-accent-500 to-gold-500 px-8 py-4 text-base font-bold text-white disabled:opacity-60"
            >
              {busy === "credit" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Lock className="h-4 w-4" />}
              Unlock with 1 credit
            </button>
            <p className="mt-2 text-xs text-surface-200">
              You have {creditsRemaining} {creditsRemaining === 1 ? "credit" : "credits"} on your account.
            </p>
          </div>
        ) : (
          <div className="mt-5 grid gap-3 sm:grid-cols-3">
            <button
              onClick={() => buy("single")}
              disabled={!!busy}
              className="rounded-2xl border border-white/15 bg-white/5 p-4 text-left hover:bg-white/10 transition-colors disabled:opacity-60"
            >
              <p className="text-[11px] font-bold uppercase tracking-wider text-primary-300">This report</p>
              <p className="mt-1 text-2xl font-extrabold text-white">$1.99</p>
              <p className="mt-1 text-xs text-surface-200 leading-relaxed">Unlock this one report. One-time.</p>
              <span className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-full bg-white/10 px-4 py-2.5 text-sm font-bold text-white">
                {busy === "single" && <Loader2 className="h-4 w-4 animate-spin" />}
                Unlock — $1.99
              </span>
            </button>

            <button
              onClick={() => buy("subscription")}
              disabled={!!busy}
              className="relative rounded-2xl border border-gold-400/50 bg-gradient-to-br from-primary-600/30 to-accent-500/20 p-4 text-left hover:opacity-95 transition-opacity disabled:opacity-60"
            >
              <span className="absolute -top-2.5 left-4 rounded-full bg-gradient-to-r from-primary-600 via-accent-500 to-gold-500 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
                Best value
              </span>
              <p className="text-[11px] font-bold uppercase tracking-wider text-gold-400">Season Member</p>
              <p className="mt-1 text-2xl font-extrabold text-white">
                $4.99<span className="text-sm font-semibold text-surface-200">/mo</span>
              </p>
              <p className="mt-1 text-xs text-surface-200 leading-relaxed">
                This report + 3 more every month. Practice plans included. Renews monthly until you cancel.
              </p>
              <span className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-primary-600 via-accent-500 to-gold-500 px-4 py-2.5 text-sm font-bold text-white">
                {busy === "subscription" && <Loader2 className="h-4 w-4 animate-spin" />}
                Unlock + join
              </span>
            </button>

            <button
              onClick={() => buy("pack")}
              disabled={!!busy}
              className="rounded-2xl border border-white/15 bg-white/5 p-4 text-left hover:bg-white/10 transition-colors disabled:opacity-60"
            >
              <p className="text-[11px] font-bold uppercase tracking-wider text-primary-300">Competition Pack</p>
              <p className="mt-1 text-2xl font-extrabold text-white">$9.99</p>
              <p className="mt-1 text-xs text-surface-200 leading-relaxed">This report + 4 more. No subscription. Never expire.</p>
              <span className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-full bg-white/10 px-4 py-2.5 text-sm font-bold text-white">
                {busy === "pack" && <Loader2 className="h-4 w-4 animate-spin" />}
                Unlock + 4 more
              </span>
            </button>
          </div>
        )}

        {error && <p className="mt-3 text-sm text-red-300">{error}</p>}

        <p className="mt-4 flex items-start gap-2 text-xs text-surface-200/80 leading-relaxed">
          <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-green-400" />
          The report opens the second payment clears. Your video never left your phone. If something in the report is off, email us and we credit your account.
        </p>
      </div>
    </div>
  );
}

/** Slim bar pinned to the bottom of a locked report. Scrolls to the prices. */
export function SampleUnlockBar({ targetId, creditsRemaining }: { targetId: string; creditsRemaining: number }) {
  return (
    <div
      className="fixed inset-x-0 bottom-0 z-40 border-t border-white/10 bg-[#09090B]/95 backdrop-blur pl-4 pr-[4.9rem] py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
      data-print-hide
    >
      <div className="mx-auto flex max-w-4xl items-center justify-between gap-3">
        <div className="hidden min-w-0 sm:block">
          <p className="truncate text-sm font-bold text-white">Free sample report</p>
          <p className="truncate text-xs text-surface-200">The notes, fixes and feedback are locked</p>
        </div>
        <a
          href={`#${targetId}`}
          className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 rounded-full bg-gradient-to-r from-primary-600 via-accent-500 to-gold-500 px-5 py-3 text-sm font-bold text-white"
        >
          <Lock className="h-3.5 w-3.5" />
          {creditsRemaining > 0 ? "Unlock the full report with 1 credit" : "Unlock the full report — from $1.99"}
        </a>
      </div>
    </div>
  );
}
