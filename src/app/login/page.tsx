"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Loader2 } from "lucide-react";
import AuthShell from "@/components/app/AuthShell";
import PasswordField from "@/components/app/PasswordField";
import { createClient } from "@/lib/supabase/client";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  // Accept both ?redirect= and ?next= (referrals + studio guards send ?next=).
  // Same-site relative paths only.
  const rawRedirect = searchParams.get("redirect") || searchParams.get("next") || "";
  const redirect = (() => {
    if (!rawRedirect.startsWith("/") || typeof window === "undefined") return "/dashboard";
    try {
      // Resolve like the browser will (it strips tabs/newlines), then insist
      // on our own origin — blocks "/\t/evil.com"-style open redirects.
      const u = new URL(rawRedirect, window.location.origin);
      return u.origin === window.location.origin ? u.pathname + u.search + u.hash : "/dashboard";
    } catch {
      return "/dashboard";
    }
  })();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");

    const supabase = createClient();
    const { error: authError } = await supabase.auth.signInWithPassword({ email: email.trim(), password });

    if (authError) {
      setError(
        /invalid login credentials/i.test(authError.message)
          ? "That email and password don't match. Check for a typo, or reset your password."
          : authError.message,
      );
      setLoading(false);
      return;
    }

    router.push(redirect);
    router.refresh();
  };

  return (
    <AuthShell
      title="Welcome back"
      sub="Log in to see your reports and scores."
      foot={
        <>
          New to RoutineX?{" "}
          <Link href="/signup" className="font-semibold text-white underline decoration-white/30 underline-offset-4">
            Score your first routine free
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="email" className="rx-label mb-1.5 block">Email</label>
          <input
            id="email"
            name="email"
            type="email"
            inputMode="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            required
            autoComplete="email"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            className="rx-field"
          />
        </div>

        <PasswordField
          id="password"
          label="Password"
          value={password}
          onChange={setPassword}
          autoComplete="current-password"
          placeholder="Your password"
          aside={
            <Link
              href={email ? `/forgot-password?email=${encodeURIComponent(email)}` : "/forgot-password"}
              className="-my-2 py-2 text-sm text-[#C9C6D2] underline decoration-white/20 underline-offset-4"
            >
              Forgot password?
            </Link>
          }
        />

        {error && <p role="alert" className="text-sm leading-relaxed text-rose-300">{error}</p>}

        <button type="submit" disabled={loading} className="rx-btn rx-btn-main rx-block !mt-6">
          {loading ? <Loader2 className="h-5 w-5 animate-spin" aria-label="Logging in" /> : "Log in"}
        </button>
      </form>
    </AuthShell>
  );
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}
