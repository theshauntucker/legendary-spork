"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Loader2, Send } from "lucide-react";
import { haptics } from "@/lib/haptics";
import { isIosShell, isUsStorefront } from "@/lib/native-iap";
import { shareLink } from "@/lib/share";
import { track } from "@/lib/track";

/**
 * For the dancer who wants the full report and has no card.
 *
 * Sends a parent a link to a page that shows the score, says what opens and
 * takes the payment, with no account to make. This page then opens itself.
 * In the iPhone app it shows only for United States App Store accounts, the
 * one storefront where Apple allows an app to point to a purchase outside it.
 */
export default function AskParent({ videoId, url, message, main }: { videoId: string; url: string; message: string; main: boolean }) {
  const router = useRouter();
  const key = `rx_parent_asked_${videoId}`;
  const [allowed, setAllowed] = useState(false);
  const [asked, setAsked] = useState(false);
  const [note, setNote] = useState("");

  useEffect(() => {
    let live = true;
    if (isIosShell()) isUsStorefront().then((ok) => live && setAllowed(ok));
    else setAllowed(true);
    try {
      if (localStorage.getItem(key)) setAsked(true);
    } catch {
      /* private mode */
    }
    return () => {
      live = false;
    };
  }, [key]);

  const check = useCallback(async () => {
    try {
      const r = await fetch(`/api/unlock-report?videoId=${videoId}`);
      const d = (await r.json()) as { unlocked?: boolean };
      if (r.ok && d.unlocked) {
        try {
          localStorage.removeItem(key);
        } catch {
          /* ignore */
        }
        haptics.success();
        router.replace(`/analysis/${videoId}?unlocked=1`);
        router.refresh();
        return true;
      }
    } catch {
      /* offline: the next check gets it */
    }
    return false;
  }, [videoId, key, router]);

  // Once asked, watch for the payment while this page is open, and look again
  // the moment they come back from Messages.
  useEffect(() => {
    if (!asked) return;
    let tries = 0;
    let timer: ReturnType<typeof setTimeout>;
    const loop = async () => {
      if (document.visibilityState === "visible" && (await check())) return;
      tries += 1;
      if (tries < 150) timer = setTimeout(loop, tries < 40 ? 6000 : 20000);
    };
    void loop();
    const back = () => document.visibilityState === "visible" && void check();
    document.addEventListener("visibilitychange", back);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", back);
    };
  }, [asked, check]);

  if (!allowed) return null;

  const send = async () => {
    haptics.tap();
    setNote("");
    const out = await shareLink({ title: "RoutineX report", text: message, url });
    if (out === "cancelled") return;
    if (out === "failed") {
      setNote("Your phone didn't open the share menu. Try once more.");
      return;
    }
    track("parent_link_shared", { copied: out === "copied" });
    if (out === "copied") setNote("Copied. Paste it in a message to them.");
    setAsked(true);
    try {
      localStorage.setItem(key, String(Date.now()));
    } catch {
      /* ignore */
    }
  };

  return (
    <div className="mt-3">
      <button type="button" onClick={send} className={`rx-btn rx-block ${main ? "rx-btn-quiet !border-white/30" : "rx-btn-quiet"}`}>
        <Send className="h-[1.15rem] w-[1.15rem]" aria-hidden /> {asked ? "Send it again" : "Ask a parent to open it"}
      </button>
      {asked ? (
        <p className="mt-2.5 flex items-center justify-center gap-2 text-center text-[0.86rem] text-[#C9C6D2]" role="status">
          {note ? <Check className="h-4 w-4 shrink-0 text-[#FCD34D]" aria-hidden /> : <Loader2 className="h-4 w-4 shrink-0 animate-spin" aria-hidden />}
          {note || "Waiting for them. This opens by itself once it's paid."}
        </p>
      ) : (
        <p className="rx-note mt-2 text-center">{note || "They pay from their own phone. No account, no app."}</p>
      )}
    </div>
  );
}
