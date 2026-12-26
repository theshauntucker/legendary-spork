import { NextRequest, NextResponse } from "next/server";
import { optedOut, stopEmailsUrl } from "@/lib/email-optout";
import { dueFollowUps, FOLLOWUP_LOG, sendingHours, type FollowUpData } from "@/lib/followups";
import { followUpEmail } from "@/lib/followup-emails";
import { sendCustomerEmail } from "@/lib/notifications";
import { signLink } from "@/lib/signed-link";
import { createServiceClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const ADMIN_EMAIL = (process.env.ADMIN_EMAIL || "22tucker22@comcast.net").toLowerCase();
const SITE = "https://routinex.org";

/**
 * One reminder per run, every 10 minutes (see lib/followups.ts for who).
 * Without FOLLOWUP_EMAILS=1 it only reports how many people would be due.
 */
export async function GET(request: NextRequest) {
  if (request.headers.get("authorization") !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const now = new Date();
  const on = process.env.FOLLOWUP_EMAILS === "1";
  if (on && !sendingHours(now)) return NextResponse.json({ on, sent: 0, reason: "outside sending hours" });

  const svc = await createServiceClient();
  const since = new Date(now.getTime() - 22 * 86_400_000).toISOString();
  const [{ data: list, error: usersErr }, videos, analyses, credits, payments, sends, members, stopped] = await Promise.all([
    svc.auth.admin.listUsers({ page: 1, perPage: 1000 }),
    svc.from("videos").select("id, user_id, status, created_at, routine_name, style, entry_type").gte("created_at", since),
    svc.from("analyses").select("video_id, user_id, total_score, is_sample, unlocked_at, created_at, timeline_notes, improvement_priorities").gte("created_at", since),
    svc.from("user_credits").select("user_id").eq("sample_pending", true),
    svc.from("payments").select("user_id").eq("status", "completed"),
    svc.from("user_email_sends").select("user_id, email_kind").in("email_kind", Object.values(FOLLOWUP_LOG)),
    svc.from("studio_members").select("user_id"),
    optedOut(svc),
  ]);
  const failed = usersErr ?? videos.error ?? analyses.error ?? credits.error ?? payments.error ?? sends.error ?? members.error;
  if (failed) {
    console.error("follow-ups: lookup failed, nothing sent:", failed.message);
    return NextResponse.json({ error: failed.message }, { status: 500 });
  }

  const ids = (rows: unknown) => new Set(((rows ?? []) as Array<{ user_id: string }>).map((r) => r.user_id));
  /* eslint-disable @typescript-eslint/no-explicit-any */
  const data: FollowUpData = {
    users: list.users.map((u) => ({ id: u.id, email: u.email ?? null, createdAt: u.created_at })),
    videos: ((videos.data ?? []) as any[]).map((v) => ({ id: v.id, userId: v.user_id, status: v.status, createdAt: v.created_at, routineName: v.routine_name, style: v.style, entryType: v.entry_type })),
    analyses: ((analyses.data ?? []) as any[]).map((a) => ({
      videoId: a.video_id, userId: a.user_id, score: Number(a.total_score), isSample: !!a.is_sample, unlockedAt: a.unlocked_at, createdAt: a.created_at,
      notes: Array.isArray(a.timeline_notes) ? a.timeline_notes.length : 0,
      fixes: Array.isArray(a.improvement_priorities) ? a.improvement_priorities.length : 0,
      nextFix: Array.isArray(a.improvement_priorities) ? (a.improvement_priorities[0]?.item ?? null) : null,
    })),
    sampleReady: ids(credits.data),
    paid: ids(payments.data),
    sent: new Set(((sends.data ?? []) as any[]).map((s) => `${s.user_id}:${s.email_kind}`)),
    skip: new Set([...stopped, ...ids(members.data), ...list.users.filter((u) => u.email?.toLowerCase() === ADMIN_EMAIL).map((u) => u.id)]),
  };
  const due = dueFollowUps(data, now);
  const counts = { sample: 0, no_video: 0, rerun: 0 };
  for (const f of due) counts[f.kind] += 1;
  if (!on) return NextResponse.json({ on, sent: 0, due: counts });

  const next = due[0];
  if (!next) return NextResponse.json({ on, sent: 0, due: counts });

  // Claim it first: two runs at once must not both send.
  const log = { user_id: next.userId, email_kind: FOLLOWUP_LOG[next.kind] };
  const { error: claimed } = await svc.from("user_email_sends").insert(log);
  if (claimed) return NextResponse.json({ on, sent: 0, reason: claimed.message });

  const parent = next.kind === "sample" && next.videoId ? signLink("parent", next.videoId) : null;
  const stopUrl = stopEmailsUrl(next.userId);
  const { subject, html } = followUpEmail(next, { parentUrl: parent ? `${SITE}/for/${parent}` : null, stopUrl });
  const ok = await sendCustomerEmail(next.email, subject, html, { fromName: "Shaun at RoutineX", stopUrl });
  if (!ok) await svc.from("user_email_sends").delete().match(log);
  console.log(`follow-ups: ${next.kind} ${ok ? "sent" : "NOT accepted"} (${due.length} due)`);
  return NextResponse.json({ on, sent: ok ? 1 : 0, kind: next.kind, due: counts });
}
