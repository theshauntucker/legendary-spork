"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle, Eye, EyeOff, Loader2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { US_STATES } from "@/lib/studio/us-states";

/** The account form. Only on the link we send a studio after the sale: /studio/signup?setup=1 */
export default function StudioSetup() {
  const router = useRouter();

  const [ownerName, setOwnerName] = useState("");
  const [studioName, setStudioName] = useState("");
  const [region, setRegion] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");

    if (!ownerName.trim()) {
      setError("Your name is required.");
      setLoading(false);
      return;
    }
    if (!studioName.trim() || studioName.trim().length < 2) {
      setError("Studio name must be at least 2 characters.");
      setLoading(false);
      return;
    }
    if (!region) {
      setError("Please choose your state.");
      setLoading(false);
      return;
    }
    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      setLoading(false);
      return;
    }

    const supabase = createClient();
    const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || "https://routinex.org";

    // 1. Create auth user (mirrors existing /signup so account creation
    //    behavior is identical — auto-confirm produces an immediate session)
    const { data: signUpData, error: authError } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { full_name: ownerName, account_type: "studio_owner" },
        emailRedirectTo: `${baseUrl}/auth/callback`,
      },
    });
    if (authError) {
      setError(authError.message);
      setLoading(false);
      return;
    }

    // Auto-confirm may not issue a session in some configs — sign in if so
    if (signUpData.user && !signUpData.session) {
      const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });
      if (signInError) {
        setError("Account created but sign-in failed. Please log in.");
        setLoading(false);
        return;
      }
    }

    // Copy the first-touch campaign tags onto the new account (tracking only)
    fetch("/api/attribution", { method: "POST", keepalive: true }).catch(() => {});

    // 2. Create the studios row + owner member via our API route
    const signupRes = await fetch("/api/studio/signup", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ studioName: studioName.trim(), region }),
    });
    if (!signupRes.ok) {
      const { error: apiErr } = await signupRes.json().catch(() => ({ error: "Unknown error" }));
      setError(apiErr || "Could not create studio.");
      setLoading(false);
      return;
    }

    // 3. Land directly on the studio dashboard. Billing ($500/mo) is
    //    activated by our team.
    setSuccess(true);
    setTimeout(() => {
      router.push("/studio/dashboard");
      router.refresh();
    }, 1200);
  };

  if (success) {
    return (
      <div className="rx-screen">
        <div className="rx-narrow rx-card rx-card-lit rx-pad text-center" role="status">
          <CheckCircle className="mx-auto h-10 w-10 text-[#FCD34D]" aria-hidden />
          <h1 className="rx-h2 mt-4">Your studio is ready</h1>
          <p className="rx-sub mt-1.5">Opening your studio dashboard.</p>
        </div>
      </div>
    );
  }
  return (
    <div className="rx-screen">
      <div className="rx-narrow">
        <h1 className="rx-h1">Set up your studio</h1>
        <p className="rx-sub mt-2">You&apos;ll be the owner. Teachers and choreographers join later with an invite code.</p>
        <form onSubmit={handleSubmit} className="mt-7 space-y-4">
          <label className="block"><span className="rx-label mb-1.5 block">Your name</span><input className="rx-field" required autoComplete="name" value={ownerName} onChange={(e) => setOwnerName(e.target.value)} /></label>
          <label className="block"><span className="rx-label mb-1.5 block">Studio name</span><input className="rx-field" required minLength={2} autoComplete="organization" value={studioName} onChange={(e) => setStudioName(e.target.value)} /></label>
          <label className="block">
            <span className="rx-label mb-1.5 block">State</span>
            <select className="rx-field" required data-empty={region ? undefined : ""} value={region} onChange={(e) => setRegion(e.target.value)}>
              <option value="">Choose your state</option>
              {US_STATES.map((s) => <option key={s.code} value={s.code}>{s.name}</option>)}
            </select>
            <span className="rx-note mt-1.5 block">Used to tell you when another studio in your state has locked in the same song. We don&apos;t show them who you are.</span>
          </label>
          <label className="block"><span className="rx-label mb-1.5 block">Email</span><input className="rx-field" required type="email" inputMode="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} /></label>
          <label className="block">
            <span className="rx-label mb-1.5 block">Password</span>
            <span className="relative block">
              <input className="rx-field !pr-12" required minLength={6} type={showPassword ? "text" : "password"} autoComplete="new-password" placeholder="At least 6 characters" value={password} onChange={(e) => setPassword(e.target.value)} />
              <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-1 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center text-[#A9A7B2]" aria-label={showPassword ? "Hide password" : "Show password"}>{showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}</button>
            </span>
          </label>
          {error && <p role="alert" className="rounded-2xl bg-rose-500/10 px-4 py-3 text-sm leading-relaxed text-rose-200">{error}</p>}
          <button type="submit" disabled={loading} className="rx-btn rx-btn-main rx-block">{loading ? <Loader2 className="h-5 w-5 animate-spin" aria-label="Creating" /> : "Create the studio account"}</button>
          <p className="rx-note text-center">RoutineX Studio is $500 a month. We turn on billing with you.</p>
        </form>
      </div>
    </div>
  );
}
