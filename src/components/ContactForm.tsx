"use client";

import { useEffect, useState } from "react";
import { Check, Loader2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

const TOPICS = ["Billing or refund", "A report didn't work", "Account or login", "Studio plan", "An idea", "Press or partnerships", "Something else"];

/** The message form on Contact and Support. It lands in the RoutineX inbox. */
export default function ContactForm({ topics = false, about = "", ask = "Message", hint, send: sendLabel = "Send it" }: { topics?: boolean; /** The topic, when the page already knows it. */ about?: string; ask?: string; hint?: string; send?: string }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [topic, setTopic] = useState(about);
  const [message, setMessage] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "sent" | "failed">("idle");

  // Signed in: the reply should reach the address the reports are on.
  useEffect(() => {
    createClient().auth.getSession().then(({ data }) => {
      const known = data.session?.user.email;
      if (known) setEmail((typed) => typed || known);
    }).catch(() => {});
  }, []);

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    setState("sending");
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, message: topic ? `[${topic}]\n\n${message}` : message }),
      });
      setState(res.ok ? "sent" : "failed");
      if (res.ok) setMessage("");
    } catch {
      setState("failed");
    }
  };

  if (state === "sent") {
    return (
      <div className="rx-card rx-card-lit rx-pad" role="status">
        <p className="flex items-center gap-2.5 font-[family-name:var(--font-display)] text-[1.4rem] font-semibold"><Check className="h-6 w-6 text-[#FCD34D]" strokeWidth={3} aria-hidden /> It&apos;s in</p>
        <p className="rx-sub mt-1.5">We reply to {email} within 24 hours, usually sooner.</p>
        <button type="button" onClick={() => setState("idle")} className="rx-btn rx-btn-quiet rx-btn-sm mt-4">Write another</button>
      </div>
    );
  }
  return (
    <form onSubmit={send} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block"><span className="rx-label mb-1.5 block">Your name</span><input className="rx-field" required autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} /></label>
        <label className="block"><span className="rx-label mb-1.5 block">Your email</span><input className="rx-field" required type="email" inputMode="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} /></label>
      </div>
      {topics && (
        <label className="block">
          <span className="rx-label mb-1.5 block">What it&apos;s about</span>
          <select className="rx-field" data-empty={topic ? undefined : ""} value={topic} onChange={(e) => setTopic(e.target.value)}>
            <option value="">Choose one, or skip it</option>
            {TOPICS.map((t) => <option key={t}>{t}</option>)}
          </select>
        </label>
      )}
      <label className="block"><span className="rx-label mb-1.5 block">{ask}</span><textarea className="rx-field !min-h-[8.5rem] resize-y" required placeholder={hint} value={message} onChange={(e) => setMessage(e.target.value)} /></label>
      {state === "failed" && <p role="alert" className="rounded-2xl bg-rose-500/10 px-4 py-3 text-sm leading-relaxed text-rose-200">That didn&apos;t send. Try again, or email danceroutinex@gmail.com.</p>}
      <button type="submit" disabled={state === "sending"} className="rx-btn rx-btn-main rx-block">{state === "sending" ? <Loader2 className="h-5 w-5 animate-spin" aria-label="Sending" /> : sendLabel}</button>
    </form>
  );
}
