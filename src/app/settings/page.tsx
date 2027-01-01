import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getUserCredits, isSampleRun } from "@/lib/credits";
import { createClient, createServiceClient } from "@/lib/supabase/server";
import { readRole } from "@/lib/user-role";
import SettingsClient, { type Membership } from "./SettingsClient";

export const metadata: Metadata = { title: "Profile — RoutineX" };

export default async function SettingsPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const svc = await createServiceClient();
  const [credits, { data: sub }, { data: videos }] = await Promise.all([
    getUserCredits(svc, user.id, user.email),
    svc.from("subscriptions").select("status, current_period_end, cancel_at_period_end, stripe_subscription_id").eq("user_id", user.id).maybeSingle(),
    svc.from("videos").select("id, routine_name, dancer_name, style, created_at").eq("user_id", user.id).order("created_at", { ascending: false }),
  ]);

  // Web members have a row in `subscriptions`; iPhone members only have a
  // paid-through date on their credits (Apple does the billing).
  let membership: Membership | null = null;
  if (sub?.stripe_subscription_id && ["active", "trialing", "past_due"].includes(sub.status)) {
    membership = { billedBy: "web", until: sub.current_period_end ?? null, ending: !!sub.cancel_at_period_end };
  } else if (credits.creditSource === "subscription" && credits.expiresAt && new Date(credits.expiresAt).getTime() > Date.now()) {
    membership = { billedBy: "apple", until: credits.expiresAt, ending: false };
  }

  const sampleNext = credits.hasCredits ? await isSampleRun(svc, user.id, user.email) : false;

  return (
    <SettingsClient
      email={user.email || ""}
      createdAt={user.created_at}
      role={readRole(user.user_metadata)}
      reports={credits.isAdmin ? null : credits.remaining}
      sampleNext={sampleNext}
      studio={credits.source === "studio"}
      membership={membership}
      routines={(videos ?? []).map((v) => ({
        id: v.id as string,
        name: (v.routine_name as string | null) || (v.style as string | null) || "Routine",
        detail: v.dancer_name && v.dancer_name !== "Dancer" ? (v.dancer_name as string) : "",
        createdAt: v.created_at as string,
      }))}
    />
  );
}
