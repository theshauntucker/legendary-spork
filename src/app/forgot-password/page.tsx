"use client";

import { useState, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { Loader2, MailCheck } from "lucide-react";
import AuthShell from "@/components/app/AuthShell";

function ForgotForm() {
  const searchParams = useSearchParams();
  const [email, setEmail] = useState(searchParams.get("email") || "");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Something went wrong. Please try again.");
        return;
      }
      setSent(true);
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      title={sent ? "Check your email" : "Forgot your password?"}
      sub={sent ? undefined : "We'll email you a link to set a new one."}
      foot={
        <>
          {sent ? "Got the link?" : "Remembered it?"}{" "}
          <Link href="/login" className="font-semibold text-white underline decoration-white/30 underline-offset-4">
            {sent ? "Back to log in" : "Log in"}
          </Link>
        </>
      }
    >
      {sent ? (
        <div className="rx-card rx-card-lit rx-pad" role="status">
          <MailCheck className="h-7 w-7 text-[#FBBF24]" aria-hidden />
          <p className="rx-sub mt-3">
            If there&apos;s a RoutineX account for <span className="break-all text-white">{email}</span>, a reset link is on its
            way. It can take a minute. Check spam if you don&apos;t see it.
          </p>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="email" className="rx-label mb-1.5 block">Email</label>
            <input
              id="email"
              type="email"
              inputMode="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              required
              autoComplete="email"
              autoCapitalize="none"
              className="rx-field"
            />
          </div>
          {error && <p role="alert" className="text-sm leading-relaxed text-rose-300">{error}</p>}
          <button type="submit" disabled={loading} className="rx-btn rx-btn-main rx-block !mt-6">
            {loading ? <Loader2 className="h-5 w-5 animate-spin" aria-label="Sending" /> : "Send reset link"}
          </button>
        </form>
      )}
    </AuthShell>
  );
}

export default function ForgotPasswordPage() {
  return (
    <Suspense>
      <ForgotForm />
    </Suspense>
  );
}
