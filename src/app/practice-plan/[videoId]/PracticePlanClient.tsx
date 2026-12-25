"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Check, ChevronDown, Loader2, Plus, Printer } from "lucide-react";
import { useOfferPrice } from "@/components/app/OfferPicker";
import { startCheckout } from "@/lib/checkout";
import { haptics } from "@/lib/haptics";
import { useQuietCorner } from "@/lib/quiet-corner";

export interface PlanContent {
  title: string;
  summary: string;
  focusAreas: Array<{ name: string; why: string; targetCategory: string }>;
  weeks: Array<{
    week: number;
    theme: string;
    days: Array<{
      day: string;
      minutes: number;
      blocks: Array<{ name: string; minutes: number; drill: string; sets: string; watchFor: string }>;
    }>;
  }>;
  checkpoints: Array<{ when: string; test: string; passSignal: string }>;
  parentTips: string[];
  motivation: string;
}

type Status = "none" | "pending_payment" | "queued" | "generating" | "ready" | "error";

/** Two weeks of drills built from one judge sheet. Included with Season Member. */
export default function PracticePlanClient({
  videoId,
  routineName,
  dancerName,
  initialStatus,
  initialContent,
  isMember,
  inIosApp,
  againHref,
}: {
  videoId: string;
  routineName: string;
  dancerName: string | null;
  initialStatus: string;
  initialContent: PlanContent | null;
  isMember: boolean;
  /** In the iPhone app the plan comes with Season Member only (Apple sells that, not the plan by itself). */
  inIosApp: boolean;
  againHref: string;
}) {
  const [status, setStatus] = useState<Status>(initialStatus as Status);
  const [content, setContent] = useState<PlanContent | null>(initialContent);
  const [member, setMember] = useState(isMember);
  const [working, setWorking] = useState(false);
  const [note, setNote] = useState("");
  const kicked = useRef(false);

  const generate = useCallback(async () => {
    setWorking(true);
    setNote("");
    try {
      const res = await fetch("/api/practice-plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ videoId }),
      });
      const data = await res.json();
      if (data.status === "ready") {
        const plan = await fetch(`/api/practice-plan?videoId=${videoId}`).then((r) => r.json());
        setContent(plan.content);
        setStatus("ready");
      } else if (data.status === "checkout" && data.url) {
        window.location.href = data.url;
        return;
      } else if (data.status === "generating" || data.status === "queued") {
        setStatus("generating");
      } else if (data.status !== "member_only") {
        setStatus("error");
        setNote(data.error || "The plan didn't finish. Try again.");
      }
    } catch {
      setStatus("error");
      setNote("No connection. Try again in a moment.");
    } finally {
      setWorking(false);
    }
  }, [videoId]);

  // Back from paying (?paid=1), or a plan that is already owed: build it now.
  useEffect(() => {
    if (kicked.current) return;
    const paid = window.location.search.includes("paid=1");
    if (status === "queued" || (paid && status !== "ready")) {
      kicked.current = true;
      setStatus("generating");
      generate();
    }
  }, [status, generate]);

  // While it is being written, here or by the payment webhook.
  useEffect(() => {
    if (status !== "generating") return;
    const t = setInterval(async () => {
      try {
        const data = await fetch(`/api/practice-plan?videoId=${videoId}`).then((r) => r.json());
        if (data.status === "ready") {
          setContent(data.content);
          setStatus("ready");
        } else if (data.status === "error") setStatus("error");
      } catch {
        /* next tick */
      }
    }, 4000);
    return () => clearInterval(t);
  }, [status, videoId]);

  if (status === "ready" && content) return <Plan content={content} videoId={videoId} dancerName={dancerName} againHref={againHref} />;

  const building = status === "generating" || status === "queued" || (working && member);
  return (
    <div className="rx-screen">
      <h1 className="rx-h1">{building ? "Writing the plan" : status === "error" ? "The plan didn't finish" : "A practice plan from this judge sheet"}</h1>
      <p className="rx-sub mt-2">
        {building
          ? `Every note on "${routineName}" is being matched to a drill, then paced over two weeks. Usually under a minute.`
          : status === "error"
            ? note || "Nothing was lost and you won't pay again. Try it once more."
            : `Two weeks at home, built from the notes on "${routineName}". Nothing generic.`}
      </p>

      {building ? (
        <div className="rx-card rx-pad mt-6 flex items-center gap-4"><Loader2 className="h-6 w-6 animate-spin text-[#F472B6]" aria-hidden /><span className="text-[#E3E1E9]">You can leave this open. It appears here when it&apos;s ready.</span></div>
      ) : status === "error" ? (
        <button type="button" onClick={generate} disabled={working} className="rx-btn rx-btn-main rx-block mt-6">{working ? <Loader2 className="h-5 w-5 animate-spin" aria-label="Working" /> : "Try again"}</button>
      ) : (
        <>
          <div className="rx-list mt-6">
            {[
              ["4 days a week, 20 to 30 minutes", "Fits around classes. No studio or equipment needed."],
              ["Every drill answers a note", "Each one says which judge's note it fixes and what to watch for."],
              ["A check at the end of each week", "Film it and you know whether the fix has landed."],
            ].map(([title, detail]) => (
              <div key={title} className="rx-row !items-start">
                <Check className="mt-1 h-4 w-4 shrink-0 text-[#FCD34D]" strokeWidth={3} aria-hidden />
                <span><span className="block font-semibold">{title}</span><span className="block text-[0.88rem] leading-snug text-[#A9A7B2]">{detail}</span></span>
              </div>
            ))}
          </div>
          {member ? (
            <button type="button" onClick={generate} disabled={working} className="rx-btn rx-btn-main rx-block mt-5">Build the plan</button>
          ) : (
            <Buy videoId={videoId} inIosApp={inIosApp} onPlan={generate} onMember={() => { setMember(true); setStatus("generating"); generate(); }} />
          )}
          {member && <p className="rx-note mt-2.5 text-center">Included with Season Member.</p>}
        </>
      )}
    </div>
  );
}

function Buy({ videoId, inIosApp, onPlan, onMember }: { videoId: string; inIosApp: boolean; onPlan: () => Promise<void>; onMember: () => void }) {
  const [pick, setPick] = useState<"member" | "plan">("member");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const price = useOfferPrice();
  const monthly = price("subscription");
  const quiet = useQuietCorner<HTMLDivElement>();

  const go = async () => {
    setBusy(true);
    setNote("");
    if (pick === "plan") {
      await onPlan();
      return;
    }
    const r = await startCheckout("subscription", { planVideoId: videoId });
    if (!r.ok) {
      setBusy(false);
      if (!r.cancelled) setNote(r.error);
      return;
    }
    if (!r.redirected) onMember();
  };

  const options = [
    { key: "member" as const, title: "Season Member", detail: "This plan, every plan after it, and 4 full reports a month.", price: monthly, per: "a month" },
    ...(inIosApp ? [] : [{ key: "plan" as const, title: "Just this plan", detail: "One payment. Yours to keep.", price: "$4.99", per: "once" }]),
  ];
  return (
    <div className="mt-6" ref={quiet}>
      <div className="rx-offers" role="radiogroup" aria-label="Choose how to pay">
        {options.map((o) => (
          <button key={o.key} type="button" role="radio" aria-checked={pick === o.key} disabled={busy} className="rx-offer" onClick={() => { haptics.tap(); setPick(o.key); }}>
            <span className="rx-dot" aria-hidden />
            <span className="min-w-0 flex-1">
              <span className="block text-[1rem] font-semibold text-white">{o.title}</span>
              <span className="mt-0.5 block text-[0.84rem] leading-snug text-[#A9A7B2]">{o.detail}</span>
            </span>
            <span className="shrink-0 text-right text-[1.05rem] font-bold tabular-nums text-white">{o.price}<span className="block text-[0.74rem] font-medium text-[#A9A7B2]">{o.per}</span></span>
          </button>
        ))}
      </div>
      <button type="button" onClick={go} disabled={busy} className="rx-btn rx-btn-main rx-block mt-4">
        {busy ? <Loader2 className="h-5 w-5 animate-spin" aria-label="Working on it" /> : pick === "member" ? `Join for ${monthly} a month` : "Get this plan for $4.99"}
      </button>
      {pick === "member" && (
        <p className="rx-note mt-2.5 text-center">
          {monthly} a month. Renews automatically until you cancel, any time. <Link href="/terms" className="underline underline-offset-2">Terms</Link> · <Link href="/privacy" className="underline underline-offset-2">Privacy</Link>
        </p>
      )}
      {note && <p role="alert" className="mt-3 rounded-2xl bg-rose-500/10 px-4 py-3 text-sm leading-relaxed text-rose-200">{note}</p>}
    </div>
  );
}

function Plan({ content, videoId, dancerName, againHref }: { content: PlanContent; videoId: string; dancerName: string | null; againHref: string }) {
  const days = content.weeks.flatMap((w, wi) => w.days.map((_, di) => `${wi}-${di}`));
  const [done, setDone] = useState<string[]>([]);
  const [open, setOpen] = useState<string | null>(null);

  // Which days are ticked off is a note to yourself on this device.
  useEffect(() => {
    let saved: string[] = [];
    try {
      saved = JSON.parse(localStorage.getItem(`rx_plan_${videoId}`) ?? "[]");
    } catch {
      /* private mode */
    }
    setDone(saved);
    setOpen(days.find((d) => !saved.includes(d)) ?? null);
  }, [videoId]); // eslint-disable-line react-hooks/exhaustive-deps

  const toggle = (key: string) => {
    const next = done.includes(key) ? done.filter((d) => d !== key) : [...done, key];
    haptics.success();
    setDone(next);
    if (next.includes(key)) setOpen(days.find((d) => !next.includes(d)) ?? null);
    try {
      localStorage.setItem(`rx_plan_${videoId}`, JSON.stringify(next));
    } catch {
      /* private mode */
    }
  };

  return (
    <div className="rx-screen">
      <h1 className="rx-h1">{content.title}</h1>
      <p className="rx-sub mt-2">{content.summary}</p>

      <div className="rx-card rx-pad mt-5" data-print-hide>
        <div className="flex items-baseline justify-between gap-3">
          <p className="font-semibold">{done.length === 0 ? "Two weeks, 4 days a week" : done.length === days.length ? "All of it done" : `${done.length} of ${days.length} days done`}</p>
          <button type="button" onClick={() => window.print()} className="web-only flex min-h-9 items-center gap-2 text-[0.9rem] text-[#C9C6D2]"><Printer className="h-4 w-4" aria-hidden /> Print</button>
        </div>
        <div className="rx-bar mt-3"><span style={{ width: `${(done.length / days.length) * 100}%` }} /></div>
      </div>

      <section className="mt-9">
        <h2 className="rx-h2">What it fixes</h2>
        <div className="rx-list mt-3.5">
          {content.focusAreas.map((f) => (
            <div key={f.name} className="rx-row !block">
              <p className="font-semibold">{f.name} <span className="font-normal text-[#85838F]">· {f.targetCategory}</span></p>
              <p className="mt-1 text-[0.94rem] leading-relaxed text-[#C9C6D2]">{f.why}</p>
            </div>
          ))}
        </div>
      </section>

      {content.weeks.map((w, wi) => (
        <section key={w.week} className="mt-9">
          <h2 className="rx-h2">Week {w.week}</h2>
          <p className="rx-sub mt-1 !text-[0.95rem]">{w.theme}</p>
          <div className="mt-3.5 space-y-3">
            {w.days.map((d, di) => {
              const key = `${wi}-${di}`;
              const isDone = done.includes(key);
              const isOpen = open === key;
              return (
                <div key={key} className="rx-card">
                  <button type="button" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : key)} className="flex w-full items-center gap-3.5 p-4 text-left">
                    <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[0.82rem] font-bold ${isDone ? "bg-[#FBBF24] text-black" : "bg-white/10 text-[#C9C6D2]"}`}>{isDone ? <Check className="h-4 w-4" strokeWidth={3} aria-hidden /> : di + 1}</span>
                    <span className="min-w-0 flex-1"><span className="block font-semibold">{d.day}</span><span className="block text-[0.84rem] text-[#A9A7B2]">{d.minutes} minutes · {d.blocks.length} drills{isDone ? " · done" : ""}</span></span>
                    <ChevronDown className={`h-5 w-5 shrink-0 text-[#85838F] transition-transform ${isOpen ? "rotate-180" : ""}`} data-print-hide aria-hidden />
                  </button>
                  <div className={`border-t border-white/[0.07] px-4 pb-4 print:!block ${isOpen ? "" : "hidden"}`}>
                    {d.blocks.map((b) => (
                      <div key={b.name} className="border-b border-white/[0.06] py-4">
                        <p className="font-semibold">{b.name}</p>
                        <p className="mt-0.5 text-[0.84rem] text-[#A9A7B2]">{b.minutes} min · {b.sets}</p>
                        <p className="mt-2 text-[0.97rem] leading-relaxed text-[#E3E1E9]">{b.drill}</p>
                        <p className="mt-2 text-[0.92rem] leading-relaxed text-[#C9C6D2]"><span className="font-semibold text-[#FCD34D]">Watch for: </span>{b.watchFor}</p>
                      </div>
                    ))}
                    <button type="button" onClick={() => toggle(key)} className={`rx-btn rx-block mt-4 ${isDone ? "rx-btn-quiet" : "rx-btn-main"}`} data-print-hide>{isDone ? "Not done yet" : "Mark this day done"}</button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      ))}

      <section className="mt-9">
        <h2 className="rx-h2">Film these</h2>
        <div className="rx-list mt-3.5">
          {content.checkpoints.map((c) => (
            <div key={c.when + c.test} className="rx-row !block">
              <p className="text-[0.88rem] font-semibold text-[#FCD34D]">{c.when}</p>
              <p className="mt-1 leading-relaxed">{c.test}</p>
              <p className="mt-1.5 text-[0.92rem] leading-relaxed text-[#C9C6D2]"><span className="font-semibold text-white">You&apos;ve got it when: </span>{c.passSignal}</p>
            </div>
          ))}
        </div>
      </section>

      {content.parentTips?.length > 0 && (
        <section className="mt-9">
          <h2 className="rx-h2">For whoever is helping</h2>
          <ul className="rx-list mt-3.5">{content.parentTips.map((t) => <li key={t} className="rx-row text-[0.95rem] leading-relaxed text-[#E3E1E9]">{t}</li>)}</ul>
        </section>
      )}

      <p className="mt-9 font-[family-name:var(--font-display)] text-[1.25rem] leading-snug text-[#E3E1E9]">{content.motivation}</p>
      <Link href={againHref} className="rx-btn rx-btn-main rx-block mt-6" data-print-hide><Plus className="h-5 w-5" aria-hidden /> Score {dancerName ? `${dancerName}'s` : "the"} next run</Link>
    </div>
  );
}
