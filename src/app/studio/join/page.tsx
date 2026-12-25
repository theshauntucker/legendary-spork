"use client";

import { useEffect, useState, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { CheckCircle, Loader2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

/**
 * Join flow:
 * - ?code=xxx pre-fills the invite code.
 * - If the user is not signed in, they enter email/password and we either
 *   sign them in or create an account on the fly (same auto-confirm pattern
 *   as /signup).
 * - Then POST /api/studio/join consumes the invite.
 * - On success, land on /studio/team.
 */
function JoinForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const supabase = createClient();

  const [code, setCode] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [sessionReady, setSessionReady] = useState<boolean | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    const urlCode = searchParams.get("code");
    if (urlCode) setCode(urlCode);

    supabase.auth.getUser().then(({ data }) => {
      setSessionReady(!!data.user);
    });
  }, [searchParams, supabase.auth]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");

    if (!code.trim()) {
      setError("Invite code is required.");
      setLoading(false);
      return;
    }

    // Ensure the user has an authenticated session
    if (!sessionReady) {
      if (mode === "signup") {
        if (password.length < 6) {
          setError("Password must be at least 6 characters.");
          setLoading(false);
          return;
        }
        const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || "https://routinex.org";
        const { data: signUpData, error: authError } = await supabase.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: `${baseUrl}/auth/callback` },
        });
        if (authError) {
          setError(authError.message);
          setLoading(false);
          return;
        }
        if (signUpData.user && !signUpData.session) {
          const { error: siErr } = await supabase.auth.signInWithPassword({ email, password });
          if (siErr) {
            setError("Account created but sign-in failed. Please log in.");
            setLoading(false);
            return;
          }
        }
        // Copy the first-touch campaign tags onto the new account (tracking only)
        fetch("/api/attribution", { method: "POST", keepalive: true }).catch(() => {});
      } else {
        const { error: siErr } = await supabase.auth.signInWithPassword({ email, password });
        if (siErr) {
          setError(siErr.message);
          setLoading(false);
          return;
        }
      }
    }

    // Consume invite
    const res = await fetch("/api/studio/join", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code: code.trim() }),
    });
    if (!res.ok) {
      const { error: apiErr } = await res.json().catch(() => ({ error: "Could not join studio" }));
      setError(apiErr || "Could not join studio");
      setLoading(false);
      return;
    }

    setSuccess(true);
    setTimeout(() => {
      router.push("/studio/dashboard");
      router.refresh();
    }, 1000);
  };

  if (success) {
    return (
      <div className="rx-screen">
        <div className="rx-narrow rx-card rx-card-lit rx-pad text-center" role="status">
          <CheckCircle className="mx-auto h-10 w-10 text-[#FCD34D]" aria-hidden />
          <h1 className="rx-h2 mt-4">You&apos;re in</h1>
          <p className="rx-sub mt-1.5">Opening your studio dashboard.</p>
        </div>
      </div>
    );
  }
  return (
    <div className="rx-screen">
      <div className="rx-narrow">
        <h1 className="rx-h1">Join your studio</h1>
        <p className="rx-sub mt-2">Use the invite code from your studio owner.</p>
        <form onSubmit={handleSubmit} className="mt-7 space-y-4">
          <label className="block"><span className="rx-label mb-1.5 block">Invite code</span><input className="rx-field font-mono tracking-wide" required autoCapitalize="none" autoCorrect="off" spellCheck={false} value={code} onChange={(e) => setCode(e.target.value)} placeholder="4f2k-h8pz-r3xm" /></label>
          {sessionReady === false && (
            <>
              <div className="rx-seg" role="group" aria-label="Account">
                <button type="button" aria-pressed={mode === "signin"} onClick={() => setMode("signin")}>I have an account</button>
                <button type="button" aria-pressed={mode === "signup"} onClick={() => setMode("signup")}>I&apos;m new here</button>
              </div>
              <label className="block"><span className="rx-label mb-1.5 block">Email</span><input className="rx-field" required type="email" inputMode="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} /></label>
              <label className="block"><span className="rx-label mb-1.5 block">Password</span><input className="rx-field" required minLength={6} type="password" autoComplete={mode === "signup" ? "new-password" : "current-password"} placeholder={mode === "signup" ? "At least 6 characters" : undefined} value={password} onChange={(e) => setPassword(e.target.value)} /></label>
            </>
          )}
          {error && <p role="alert" className="rounded-2xl bg-rose-500/10 px-4 py-3 text-sm leading-relaxed text-rose-200">{error}</p>}
          <button type="submit" disabled={loading || sessionReady === null} className="rx-btn rx-btn-main rx-block">{loading ? <Loader2 className="h-5 w-5 animate-spin" aria-label="Joining" /> : "Join the studio"}</button>
        </form>
        <p className="rx-sub mt-7 text-center text-[0.95rem]">Run a studio yourself? <Link href="/studio/signup" className="rx-link">See RoutineX Studio</Link></p>
      </div>
    </div>
  );
}

export default function StudioJoinPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-primary-400" />
        </div>
      }
    >
      <JoinForm />
    </Suspense>
  );
}
