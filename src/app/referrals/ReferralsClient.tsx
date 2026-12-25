"use client";

import { useEffect, useState } from "react";
import { Check, Copy, Loader2, Share } from "lucide-react";
import { haptics } from "@/lib/haptics";
import { shareLink } from "@/lib/share";

interface Referrals {
  code: string;
  shareUrl: string;
  stats: { total: number; credited: number; pending: number; capped: number; monthlyCap: number; remainingThisMonth: number };
}

const TEXT = "I use RoutineX for judge-style feedback on our routines. Your first routine is scored free, and we each get a full report when you buy your first one.";

/** Invite a teammate: one link, one Share button, and where each invite stands. */
export default function ReferralsClient() {
  const [data, setData] = useState<Referrals | null>(null);
  const [failed, setFailed] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    fetch("/api/referrals", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then(setData)
      .catch(() => setFailed(true));
  }, []);

  const done = () => {
    haptics.success();
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };
  const share = async () => {
    if (data && (await shareLink({ title: "RoutineX", text: TEXT, url: data.shareUrl })) === "copied") done();
  };
  const copy = async () => {
    if (!data) return;
    await navigator.clipboard.writeText(data.shareUrl).then(done).catch(() => {});
  };

  return (
    <div className="rx-screen">
      <h1 className="rx-h1">Invite a teammate</h1>
      <p className="rx-sub mt-1.5">When they buy their first report, you each get a full one added. It happens by itself.</p>

      <section className="rx-card rx-card-lit rx-pad mt-5">
        {failed ? (
          <p className="rx-sub">Your link didn&apos;t load. Pull down to refresh, or try again in a minute.</p>
        ) : !data ? (
          <p className="flex items-center gap-3 py-6 text-[#C9C6D2]"><Loader2 className="h-5 w-5 animate-spin" aria-hidden /> Getting your link</p>
        ) : (
          <>
            <p className="text-[0.88rem] text-[#C9C6D2]">Your code</p>
            <p className="mt-0.5 font-[family-name:var(--font-display)] text-[2.4rem] font-semibold leading-none tracking-wide">{data.code}</p>
            <button type="button" onClick={share} className="rx-btn rx-btn-main rx-block mt-5"><Share className="h-[1.15rem] w-[1.15rem]" aria-hidden /> Share your link</button>
            <button type="button" onClick={copy} className="mt-2 flex min-h-11 w-full items-center justify-center gap-2 break-all text-[0.9rem] text-[#C9C6D2]">
              {copied ? <><Check className="h-4 w-4 text-[#FCD34D]" aria-hidden /> Copied</> : <><Copy className="h-4 w-4 shrink-0" aria-hidden /> {data.shareUrl.replace(/^https?:\/\//, "")}</>}
            </button>
          </>
        )}
      </section>

      {data && data.stats.total > 0 && (
        <div className="rx-list mt-5">
          <Line label="Joined with your link" value={data.stats.total} />
          <Line label="Reports you earned" value={data.stats.credited} />
          {data.stats.pending > 0 && <Line label="Haven't bought a report yet" value={data.stats.pending} />}
        </div>
      )}
      <p className="rx-note mt-4 px-1">Up to {data?.stats.monthlyCap ?? 10} earned reports a month. Invite as many people as you like.</p>
    </div>
  );
}

function Line({ label, value }: { label: string; value: number }) {
  return (
    <div className="rx-row !justify-between">
      <span>{label}</span>
      <span className="text-[1.1rem] font-bold tabular-nums">{value}</span>
    </div>
  );
}
