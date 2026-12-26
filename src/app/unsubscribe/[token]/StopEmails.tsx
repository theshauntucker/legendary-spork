"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";

export default function StopEmails({ token }: { token: string }) {
  const [state, setState] = useState<"ask" | "busy" | "stopped" | "failed">("ask");
  const send = async (on: boolean) => {
    setState("busy");
    const ok = await fetch("/api/unsubscribe", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token, on }) })
      .then((r) => r.ok)
      .catch(() => false);
    setState(!ok ? "failed" : on ? "ask" : "stopped");
  };
  const stopped = state === "stopped";
  return (
    <>
      <h1 className="rx-h1">{stopped ? "Done. No more reminders" : "Stop the reminders?"}</h1>
      <p className="rx-sub mt-2">
        {stopped
          ? "You still get your reports and receipts. Nothing else."
          : "This turns off the weekly recap and reminder emails. You still get an email when a report is ready, and receipts."}
      </p>
      {state === "failed" && <p role="alert" className="mt-4 rounded-2xl bg-rose-500/10 px-4 py-3 text-sm text-rose-200">That didn&apos;t save. Try again, or email danceroutinex@gmail.com.</p>}
      <button type="button" onClick={() => send(stopped)} disabled={state === "busy"} className={`rx-btn rx-block mt-6 ${stopped ? "rx-btn-quiet" : "rx-btn-main"}`}>
        {state === "busy" ? <Loader2 className="h-5 w-5 animate-spin" aria-label="Saving" /> : stopped ? "Turn them back on" : "Stop them"}
      </button>
    </>
  );
}
