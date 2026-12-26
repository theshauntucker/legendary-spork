import type { SupabaseClient } from "@supabase/supabase-js";
import { signLink } from "@/lib/signed-link";

/**
 * "Stop these emails": covers reminders and the weekly recap. Receipts, report
 * links and password emails still go out. Kept as one row in
 * user_email_sends, so there is nothing new to migrate.
 */
export const OPTED_OUT = "opted_out";

const SITE = process.env.NEXT_PUBLIC_SITE_URL || "https://routinex.org";

export function stopEmailsUrl(userId: string): string | null {
  const token = signLink("emails", userId);
  return token ? `${SITE}/unsubscribe/${token}` : null;
}

export async function optedOut(svc: SupabaseClient): Promise<Set<string>> {
  const { data, error } = await svc.from("user_email_sends").select("user_id").eq("email_kind", OPTED_OUT);
  // Not knowing who said stop is a reason not to send.
  if (error) throw new Error(`opt-outs could not be read: ${error.message}`);
  return new Set((data ?? []).map((r: { user_id: string }) => r.user_id));
}

export async function setOptedOut(svc: SupabaseClient, userId: string, off: boolean): Promise<boolean> {
  const { error } = off
    ? await svc.from("user_email_sends").upsert({ user_id: userId, email_kind: OPTED_OUT, sent_at: new Date().toISOString() }, { onConflict: "user_id,email_kind" })
    : await svc.from("user_email_sends").delete().eq("user_id", userId).eq("email_kind", OPTED_OUT);
  if (error) console.error("email opt-out write failed:", error.message);
  return !error;
}
