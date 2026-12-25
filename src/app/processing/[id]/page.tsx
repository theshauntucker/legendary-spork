"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { Check, Loader2, RotateCcw } from "lucide-react";
import GetTheApp from "@/components/app/GetTheApp";
import WaitRoomPrompt from "@/components/WaitRoomPrompt";
import { haptics } from "@/lib/haptics";

type Status = "processing" | "ready" | "uploaded" | "analyzed" | "error";

const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

/** The wait: their own frame under the light, what is happening, one question. */
export default function ProcessingPage() {
  const router = useRouter();
  const videoId = useParams().id as string;

  const [status, setStatus] = useState<Status>("processing");
  const [queued, setQueued] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [still, setStill] = useState<string | null>(null);
  const [retrying, setRetrying] = useState(false);
  const [retryError, setRetryError] = useState("");
  const [run, setRun] = useState(0);
  const opened = useRef(false);

  useEffect(() => {
    try {
      setStill(sessionStorage.getItem(`rx_still_${videoId}`));
    } catch {
      /* private mode, or opened on another device */
    }
  }, [videoId]);

  useEffect(() => {
    const startedAt = Date.now();
    let stop = false;

    const check = async () => {
      try {
        const res = await fetch(`/api/videos/${videoId}/status`);
        if (!res.ok || stop) return;
        const data = await res.json();
        setQueued(!!data.retryQueued);

        if (data.status === "analyzed" && data.analysisId) {
          if (opened.current) return;
          opened.current = true;
          stop = true;
          setStatus("analyzed");
          haptics.success();
          setTimeout(() => router.push(`/analysis/${videoId}`), 1100);
        } else if (data.status === "error") {
          setStatus("error");
          // A queued routine keeps being checked: the cron finishes it.
          if (!data.retryQueued) stop = true;
        } else {
          setStatus(data.status);
          if (Date.now() - startedAt > 6 * 60 * 1000) {
            setStatus("error");
            stop = true;
          }
        }
      } catch {
        /* offline for a moment: the next check picks it up */
      }
    };

    void check();
    const poll = setInterval(() => (stop ? clearInterval(poll) : void check()), 3000);
    const tick = setInterval(() => setSeconds(Math.floor((Date.now() - startedAt) / 1000)), 1000);
    return () => {
      stop = true;
      clearInterval(poll);
      clearInterval(tick);
    };
  }, [videoId, router, run]);

  const retry = useCallback(async () => {
    setRetrying(true);
    setRetryError("");
    try {
      const res = await fetch(`/api/videos/${videoId}/retry`, { method: "POST" });
      if (res.ok) {
        setStatus("processing");
        setQueued(false);
        setSeconds(0);
        setRun((n) => n + 1);
      } else {
        const data = await res.json().catch(() => ({}));
        setRetryError(data.error || "That didn't start. Pick the video again and we'll score it fresh.");
      }
    } catch {
      setRetryError("The connection dropped. Check it and try again.");
    } finally {
      setRetrying(false);
    }
  }, [videoId]);

  const done = status === "analyzed";
  const failed = status === "error" && !queued;
  const working = !done && !failed && !queued;

  const title = done ? "Your report is ready" : queued ? "You're in the queue" : failed ? "This one didn't finish" : "The judges are scoring";
  const line = done
    ? "Opening it now."
    : queued
      ? "The judges are busy. Your routine is safe and gets scored automatically. We'll email you when the report is ready, so you can close this."
      : failed
        ? "Something went wrong while scoring. Nothing extra was used from your account."
        : seconds >= 180
          ? "Longer routines take a few extra minutes. It still opens here by itself."
          : "Usually 1 to 3 minutes. It opens here by itself, and we email you when it's ready.";

  const steps = [
    { label: "Still frames received", state: "done" },
    { label: "Three judges scoring technique, performance and choreography", state: done ? "done" : working ? "now" : "next" },
    { label: "Your report", state: done ? "done" : "next" },
  ] as const;

  return (
    <div className="rx-screen">
      <h1 className="rx-h1" aria-live="polite">{title}</h1>
      <p className="rx-sub mt-2.5">{line}</p>

      {!failed && (
        <div className="rx-card rx-card-lit mt-6">
          <div className="rx-scan" data-still={still ? "" : undefined} data-idle={done || queued || undefined}>
            {still ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={still} alt="A still from the routine being scored" />
            ) : (
              <span className="flex h-full items-center justify-center">
                <Image src="/sunset-x.png" alt="" width={92} height={92} />
              </span>
            )}
          </div>
          <ol className="rx-pad space-y-3.5">
            {steps.map((s) => (
              <li key={s.label} className="flex items-start gap-3 text-[0.96rem] leading-snug">
                <span className="mt-px flex h-6 w-6 shrink-0 items-center justify-center">
                  {s.state === "done" ? (
                    <Check className="h-5 w-5 text-[#FBBF24]" aria-hidden />
                  ) : s.state === "now" ? (
                    <Loader2 className="h-5 w-5 animate-spin text-[#F472B6]" aria-hidden />
                  ) : (
                    <span className="h-2 w-2 rounded-full bg-white/25" />
                  )}
                </span>
                <span className={s.state === "next" ? "text-[#85838F]" : "text-white"}>{s.label}</span>
                {s.state === "now" && <span className="ml-auto shrink-0 tabular-nums text-[#A9A7B2]">{clock(seconds)}</span>}
              </li>
            ))}
          </ol>
        </div>
      )}

      {failed && (
        <div className="mt-6 space-y-3">
          <button type="button" onClick={retry} disabled={retrying} className="rx-btn rx-btn-main rx-block">
            {retrying ? <Loader2 className="h-5 w-5 animate-spin" aria-label="Starting again" /> : <><RotateCcw className="h-5 w-5" aria-hidden /> Score it again</>}
          </button>
          <Link href="/upload" className="rx-btn rx-btn-quiet rx-block">Pick another video</Link>
          {retryError && <p role="alert" className="text-center text-sm text-rose-200">{retryError}</p>}
        </div>
      )}

      {(working || queued) && (
        <div className="mt-5 space-y-4">
          <WaitRoomPrompt videoId={videoId} />
          <GetTheApp from="waiting" line="Same login. This report will be there too." />
          <p className="rx-note text-center">Your video is still on your device. Only still frames were sent.</p>
        </div>
      )}
    </div>
  );
}
