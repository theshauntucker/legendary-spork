"use client";

import { useEffect, useState, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { Loader2 } from "lucide-react";
import AuthShell from "@/components/app/AuthShell";
import PasswordField from "@/components/app/PasswordField";
import { createClient } from "@/lib/supabase/client";

function ResetForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [phase, setPhase] = useState<"verifying" | "ready" | "invalid" | "done">("verifying");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // Exchange the one-time token from the email for a recovery session.
  useEffect(() => {
    const tokenHash = searchParams.get("token_hash");
    const supabase = createClient();
    (async () => {
      if (tokenHash) {
        const { error: vErr } = await supabase.auth.verifyOtp({ type: "recovery", token_hash: tokenHash });
        if (!vErr) {
          setPhase("ready");
          return;
        }
      }
      // Already in a recovery session (e.g. page refresh after verifying)?
      const { data } = await supabase.auth.getSession();
      setPhase(data.session ? "ready" : "invalid");
    })();
  }, [searchParams]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (password.length < 6) {
      setError("Use at least 6 characters.");
      return;
    }
    if (password !== confirm) {
      setError("Those passwords don't match.");
      return;
    }
    setLoading(true);
    const supabase = createClient();
    const { error: uErr } = await supabase.auth.updateUser({ password });
    setLoading(false);
    if (uErr) {
      setError(uErr.message);
      return;
    }
    setPhase("done");
    setTimeout(() => {
      router.push("/dashboard");
      router.refresh();
    }, 1200);
  };

  return (
    <AuthShell title={phase === "done" ? "Password updated" : phase === "invalid" ? "That link has expired" : "Choose a new password"}>
      {phase === "verifying" && (
        <p className="rx-sub flex items-center gap-2.5" role="status">
          <Loader2 className="h-5 w-5 animate-spin text-[#F0ABFC]" aria-hidden /> Checking your reset link…
        </p>
      )}

      {phase === "invalid" && (
        <>
          <p className="rx-sub">Reset links work once and expire after about an hour.</p>
          <Link href="/forgot-password" className="rx-btn rx-btn-main rx-block mt-6">Send a new link</Link>
        </>
      )}

      {phase === "done" && <p className="rx-sub" role="status">Taking you to your reports…</p>}

      {phase === "ready" && (
        <form onSubmit={handleSubmit} className="space-y-4">
          <PasswordField id="new-password" label="New password" value={password} onChange={setPassword} autoComplete="new-password" placeholder="At least 6 characters" />
          <PasswordField id="confirm-password" label="Type it again" value={confirm} onChange={setConfirm} autoComplete="new-password" />
          {error && <p role="alert" className="text-sm leading-relaxed text-rose-300">{error}</p>}
          <button type="submit" disabled={loading} className="rx-btn rx-btn-main rx-block !mt-6">
            {loading ? <Loader2 className="h-5 w-5 animate-spin" aria-label="Saving" /> : "Save password"}
          </button>
        </form>
      )}
    </AuthShell>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense>
      <ResetForm />
    </Suspense>
  );
}
