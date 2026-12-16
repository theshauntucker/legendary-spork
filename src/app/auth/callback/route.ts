import { NextResponse } from "next/server";
import { runAfter } from "@/lib/background";
import { createClient, createServiceClient } from "@/lib/supabase/server";
import { notifyNewSignup } from "@/lib/notifications";

/** Only same-site relative paths — never let ?next= bounce users off-site. */
function safeNext(raw: string | null): string {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//") || raw.startsWith("/\\")) {
    return "/dashboard";
  }
  return raw;
}

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const next = safeNext(searchParams.get("next"));

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        const serviceClient = await createServiceClient();

        const isNew = Date.now() - new Date(user.created_at).getTime() < 60_000;
        if (isNew) {
          // After the redirect, with the function kept alive until it is out.
          const signupEmail = user.email || "unknown";
          const signupId = user.id;
          runAfter("signup alert", () => notifyNewSignup(signupEmail, signupId));
        }

        // First routine is free (Dec 2026). The dashboard and upload page grant
        // the sample credit and send the welcome email on arrival.

        if (next === "/dashboard" || next === "/") {
          const { data: profile } = await serviceClient
            .from("profiles")
            .select("profile_type")
            .eq("user_id", user.id)
            .maybeSingle();
          // Studio owners land on the studio board; everyone else on the dashboard.
          if (profile?.profile_type === "studio") {
            return NextResponse.redirect(`${origin}/studio/dashboard`);
          }
          return NextResponse.redirect(`${origin}/dashboard`);
        }
      }

      return NextResponse.redirect(`${origin}${next}`);
    }
  }

  // If something went wrong, redirect to login
  return NextResponse.redirect(`${origin}/login`);
}
