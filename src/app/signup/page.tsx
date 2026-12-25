"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowRight, Check, Loader2, ShieldCheck } from "lucide-react";
import AuthShell from "@/components/app/AuthShell";
import PasswordField from "@/components/app/PasswordField";
import { createClient } from "@/lib/supabase/client";
import { suggestEmailFix, type EmailFix } from "@/lib/email-typos";
import { track } from "@/lib/track";
import { USER_ROLES, type UserRole } from "@/lib/user-role";

/**
 * Sign up (rebuilt Dec 24 2026). Two fields and one tap.
 *
 * The old screen opened on "Create Your Account", a second logo, a lock card,
 * four fields and a legal paragraph, before saying anything about the free
 * routine. Name is no longer asked (it was optional and nothing needed it),
 * the referral code hides behind a link unless the visitor arrived with one,
 * and the Dancer / Parent / Coach tap lets the next screens speak to the
 * right person and ask for consent they can truthfully give.
 */
function SignupForm() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [role, setRole] = useState<UserRole | null>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [referralCode, setReferralCode] = useState("");
  const [codeOpen, setCodeOpen] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  // A likely typo in the email (gmail.con, gmial.com…). Accounts are confirmed
  // without a verification email, so this is the only chance to catch it.
  const [emailFix, setEmailFix] = useState<EmailFix | null>(null);
  const [fixShownFor, setFixShownFor] = useState("");
  const [success, setSuccess] = useState(false);

  // ?ref= from the link, or the rx_ref cookie the middleware set when the
  // visitor landed on another page first.
  useEffect(() => {
    const fromUrl = searchParams.get("ref");
    const fromCookie = document.cookie.match(/(?:^|; )rx_ref=([^;]+)/)?.[1];
    const code = fromUrl || (fromCookie ? decodeURIComponent(fromCookie) : "");
    if (code) setReferralCode(code.toUpperCase());
  }, [searchParams]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (password.length < 6) {
      setError("Use at least 6 characters for your password.");
      return;
    }

    // Stop a mistyped email before it becomes an account nobody can reach.
    // An ending that cannot exist (".con") always stops here. A likely slip
    // ("gmial.com") stops once; pressing the button again keeps it as typed.
    const typed = email.trim().toLowerCase();
    const fix = suggestEmailFix(email);
    if (fix && (fix.undeliverable || fixShownFor !== typed)) {
      setEmailFix(fix);
      setFixShownFor(typed);
      if (fix.undeliverable) setError("That email address can't receive mail. Please check the ending.");
      return;
    }

    setLoading(true);
    const supabase = createClient();
    const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || "https://routinex.org";
    const { data: signUpData, error: authError } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: role ? { role } : {},
        emailRedirectTo: `${baseUrl}/auth/callback`,
      },
    });

    if (authError) {
      const already = /already (been )?registered|already exists/i.test(authError.message);
      setError(already ? "There's already an account with that email. Log in instead, or reset your password." : authError.message);
      setLoading(false);
      return;
    }

    // Auto-confirm is on: sign them in immediately so the free routine works.
    if (signUpData.user && !signUpData.session) {
      const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });
      if (signInError) {
        setError("There's already an account with that email. Log in instead, or reset your password.");
        setLoading(false);
        return;
      }
    }

    // First routine is free: grant the sample credit before we leave this page
    // so the next screen opens ready to go. Awaited, but a failure never blocks
    // signup (the dashboard and upload page grant it too).
    try {
      await fetch("/api/free-credit", { method: "POST" });
    } catch {
      /* safety nets cover it */
    }
    setSuccess(true);
    track("signup", { role: role ?? "unknown" });

    const code = referralCode.trim();
    // keepalive: these survive the move to the next screen.
    fetch("/api/notify-admin", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: "signup", email, role: role ?? undefined, referralCode: code || undefined }),
      keepalive: true,
    }).catch(() => {});
    // First-touch campaign tags (utm cookie) onto the new account. Tracking only.
    fetch("/api/attribution", { method: "POST", keepalive: true }).catch(() => {});
    if (code) {
      fetch("/api/referral", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code }),
        keepalive: true,
      }).catch(() => {});
    }

    // Came from a price on the pricing page: straight back to buying that.
    const get = searchParams.get("get") ?? "";
    router.push(get === "spotlight" ? "/spotlight/new" : /^(single|subscription|pack)$/.test(get) ? `/dashboard?get=${get}#get-reports` : "/upload?welcome=free");
    router.refresh();
  };

  return (
    <AuthShell
      title="Score your first routine free"
      sub="Make a free account, then pick a video. No card needed."
      foot={
        <>
          Already have an account?{" "}
          <Link href="/login" className="font-semibold text-white underline decoration-white/30 underline-offset-4">
            Log in
          </Link>
        </>
      }
    >
      {success ? (
        <div className="rx-card rx-card-lit rx-pad text-center" role="status">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#FBBF24]/15 text-[#FBBF24]">
            <Check className="h-6 w-6" aria-hidden />
          </span>
          <p className="rx-h2 mt-4">You&apos;re in</p>
          <p className="rx-sub mt-1.5">Your free routine is ready. Next, pick the video.</p>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <p className="rx-label mb-1.5" id="role-label">I&apos;m a</p>
            <div className="rx-seg" role="radiogroup" aria-labelledby="role-label">
              {(Object.keys(USER_ROLES) as UserRole[]).map((r) => (
                <button key={r} type="button" role="radio" aria-checked={role === r} onClick={() => setRole(r)}>
                  {USER_ROLES[r].label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label htmlFor="email" className="rx-label mb-1.5 block">Email</label>
            <input
              id="email"
              name="email"
              type="email"
              inputMode="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                setEmailFix(null);
              }}
              onBlur={() => setEmailFix(suggestEmailFix(email))}
              placeholder="you@example.com"
              required
              autoComplete="email"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              className="rx-field"
            />
            {emailFix && (
              <div className="mt-2 rounded-2xl border border-amber-400/30 bg-amber-400/10 px-4 py-3 text-sm text-amber-100">
                <p>
                  Did you mean <span className="break-all font-semibold text-white">{emailFix.suggestion}</span>?
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setEmail(emailFix.suggestion);
                    setEmailFix(null);
                    setError("");
                  }}
                  className="mt-2 inline-flex min-h-10 items-center rounded-full bg-white/10 px-4 text-sm font-semibold text-white"
                >
                  Yes, use that
                </button>
                <p className="mt-2 text-xs text-amber-100/80">Your report is sent to this address.</p>
              </div>
            )}
          </div>

          <PasswordField id="password" label="Password" value={password} onChange={setPassword} autoComplete="new-password" placeholder="At least 6 characters" />

          {codeOpen || referralCode ? (
            <div>
              <label htmlFor="code" className="rx-label mb-1.5 block">Referral code</label>
              <input
                id="code"
                type="text"
                value={referralCode}
                onChange={(e) => setReferralCode(e.target.value.toUpperCase())}
                autoComplete="off"
                autoCapitalize="characters"
                autoCorrect="off"
                spellCheck={false}
                autoFocus={codeOpen && !referralCode}
                className="rx-field uppercase tracking-wider"
              />
            </div>
          ) : (
            <button type="button" onClick={() => setCodeOpen(true)} className="-my-1 py-2 text-sm text-[#A9A7B2] underline decoration-white/20 underline-offset-4">
              Have a referral code?
            </button>
          )}

          {error && <p role="alert" className="text-sm leading-relaxed text-rose-300">{error}</p>}

          <button type="submit" disabled={loading} className="rx-btn rx-btn-main rx-block !mt-5">
            {loading ? <Loader2 className="h-5 w-5 animate-spin" aria-label="Creating your account" /> : <>Create free account <ArrowRight className="h-4 w-4" aria-hidden /></>}
          </button>

          <p className="flex items-center justify-center gap-1.5 text-sm text-[#C9C6D2]">
            <ShieldCheck className="h-4 w-4 shrink-0 text-[#FBBF24]" aria-hidden />
            Your video never leaves your device
          </p>
          <p className="rx-note text-center">
            Dancers and cheerleaders must be 13 or older, with a parent&apos;s OK. By continuing you agree to the{" "}
            <Link href="/terms" className="underline underline-offset-2">Terms</Link> and{" "}
            <Link href="/privacy" className="underline underline-offset-2">Privacy Policy</Link>.
          </p>
        </form>
      )}
    </AuthShell>
  );
}

export default function SignupPage() {
  return (
    <Suspense>
      <SignupForm />
    </Suspense>
  );
}
