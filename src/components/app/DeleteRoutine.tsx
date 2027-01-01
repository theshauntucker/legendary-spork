"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";

/** The question and the two buttons. Used at the end of a report and in Profile. */
export default function DeleteRoutine({ videoId, name, onKeep, onDeleted }: { videoId: string; name: string; onKeep: () => void; onDeleted: () => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const run = async () => {
    setBusy(true);
    setError("");
    try {
      const res = await fetch(`/api/videos/${videoId}`, { method: "DELETE" });
      if (res.ok) return onDeleted();
      const data = await res.json().catch(() => null);
      setError(data?.error || "We couldn't delete it just now. Try again.");
    } catch {
      setError("No connection. Nothing was confirmed as deleted. Try again in a moment.");
    }
    setBusy(false);
  };

  return (
    <div>
      <p className="rx-sub">
        This removes <span className="font-semibold text-white">{name}</span> for good: the frames, the score, every note, and its practice plan if it has one. It cannot be undone, and the report you used on it does not come back.
      </p>
      <p className="mt-3 text-[0.92rem] leading-relaxed text-[#A9A7B2]">Your account and your other routines stay. The video on your phone is not touched.</p>
      {error && <p role="alert" className="mt-3 text-[0.92rem] text-rose-200">{error}</p>}
      <button type="button" onClick={run} disabled={busy} className="rx-btn rx-block mt-5 !border-0 !bg-rose-600 !text-white">
        {busy ? <Loader2 className="h-5 w-5 animate-spin" aria-label="Deleting" /> : "Delete this routine"}
      </button>
      <button type="button" onClick={onKeep} disabled={busy} className="rx-btn rx-btn-quiet rx-block mt-2.5">Keep it</button>
    </div>
  );
}
