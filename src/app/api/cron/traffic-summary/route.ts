import { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { notifyDailySummary, ownerEmail, paymentLabel } from "@/lib/notifications";
import { sourceLabel } from "@/lib/attribution";
import { SCORING_MODELS } from "@/lib/scoring/models";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const DAY_MS = 24 * 60 * 60 * 1000;
const ADMIN_EMAIL = (process.env.ADMIN_EMAIL || ownerEmail()).toLowerCase();

/**
 * Daily summary for the founder — Vercel Cron, 13:00 UTC (early morning
 * Pacific). The path keeps its old name so the schedule in vercel.json does
 * not have to change; what it sends is the business summary, not web traffic.
 *
 * Counts the last 24 hours: signups (and where they came from), reports
 * delivered, sample reports unlocked, payments, Bayda chats — and, first,
 * anything that failed or is stuck. The founder's own test runs are left out.
 */
export async function GET(request: NextRequest) {
  // Verify cron secret to prevent unauthorized calls
  const authHeader = request.headers.get("authorization");
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const serviceClient = await createServiceClient();
  const now = Date.now();
  const since = new Date(now - DAY_MS).toISOString();
  const weekSince = new Date(now - 7 * DAY_MS).toISOString();

  // ── Signups: straight from the accounts themselves ────────────────────────
  // (This used to count user_credits rows, which also get created by bulk
  // credit grants — a one-off grant on Dec 13 showed up as "28 visitors".)
  let signups = 0;
  let weekSignups = 0;
  let adminId: string | null = null;
  const newUserIds: string[] = [];
  try {
    for (let page = 1; page <= 10; page++) {
      const { data, error } = await serviceClient.auth.admin.listUsers({ page, perPage: 1000 });
      if (error) throw error;
      const users = data?.users ?? [];
      for (const u of users) {
        if ((u.email || "").toLowerCase() === ADMIN_EMAIL) adminId = u.id;
        if (!u.created_at) continue;
        if (u.created_at >= weekSince) weekSignups++;
        if (u.created_at >= since) {
          signups++;
          newUserIds.push(u.id);
        }
      }
      if (users.length < 1000) break;
    }
  } catch (err) {
    console.error("Daily summary: could not list accounts:", err);
  }

  // ── Where the new signups came from (first-touch campaign tags) ───────────
  const signupSources: string[] = [];
  if (newUserIds.length > 0) {
    const { data: tagged, error: tagErr } = await serviceClient
      .from("signup_attribution")
      .select("user_id, utm_source, utm_medium, utm_campaign")
      .in("user_id", newUserIds);
    if (tagErr) {
      console.warn("Daily summary: signup sources unavailable:", tagErr.message);
    } else {
      const counts = new Map<string, number>();
      for (const t of tagged ?? []) {
        const label =
          sourceLabel({ source: t.utm_source, medium: t.utm_medium, campaign: t.utm_campaign }) || "(tag)";
        counts.set(label, (counts.get(label) ?? 0) + 1);
      }
      const untagged = newUserIds.length - (tagged?.length ?? 0);
      for (const [label, n] of [...counts.entries()].sort((a, b) => b[1] - a[1])) {
        signupSources.push(`${label}: ${n}`);
      }
      if (counts.size > 0 && untagged > 0) signupSources.push(`no tag: ${untagged}`);
    }
  }

  // ── Reports ───────────────────────────────────────────────────────────────
  const { data: weekAnalyses } = await serviceClient
    .from("analyses")
    .select("user_id, created_at, is_sample, unlocked_at, model:score_integrity->>model")
    .gte("created_at", weekSince);
  const realAnalyses = (weekAnalyses ?? []).filter((a) => a.user_id !== adminId);
  const dayAnalyses = realAnalyses.filter((a) => a.created_at >= since);
  const samplesWaiting = realAnalyses.filter((a) => a.is_sample && !a.unlocked_at).length;

  // Which model scored today's reports. Anything not from the first-choice
  // model means that model failed and a backup stepped in: the customer still
  // got a report, but it is the early warning that the main scorer is in trouble.
  const firstChoice = SCORING_MODELS[0];
  const modelCounts = new Map<string, number>();
  for (const a of dayAnalyses) {
    const m = (a as { model?: string | null }).model;
    if (m) modelCounts.set(m, (modelCounts.get(m) ?? 0) + 1);
  }
  const scoredBy = [...modelCounts.entries()].map(([m, n]) => `${m}: ${n}`);
  const backupReports = [...modelCounts.entries()]
    .filter(([m]) => m !== firstChoice)
    .reduce((total, [, n]) => total + n, 0);

  const { count: samplesUnlocked } = await serviceClient
    .from("analyses")
    .select("*", { count: "exact", head: true })
    .gte("unlocked_at", since);

  // ── Payments ──────────────────────────────────────────────────────────────
  const { data: weekPayments } = await serviceClient
    .from("payments")
    .select("payment_type, amount_cents, created_at")
    .gte("created_at", weekSince)
    .eq("status", "completed");
  const dayPayments = (weekPayments ?? []).filter((p) => p.created_at >= since);
  const sum = (rows: Array<{ amount_cents: number | null }>) =>
    rows.reduce((total, p) => total + (p.amount_cents || 0), 0);
  const byType = new Map<string, number>();
  for (const p of dayPayments) byType.set(p.payment_type, (byType.get(p.payment_type) ?? 0) + 1);
  const paymentLines = [...byType.entries()].map(([type, n]) => `${paymentLabel(type)}: ${n}`);

  // ── Bayda ─────────────────────────────────────────────────────────────────
  const { count: baydaChats } = await serviceClient
    .from("bayda_conversations")
    .select("*", { count: "exact", head: true })
    .gte("updated_at", since)
    .not("session_key", "like", "claudetest%");

  // ── Trouble ───────────────────────────────────────────────────────────────
  // Failed = uploaded in the last 24h and ended in error. (Not "updated" in
  // the last 24h: the frame cleanup touches old failed rows and would recount
  // them.) Stuck = still "processing" 15 minutes after its last sign of life.
  const { count: failedAnalyses } = await serviceClient
    .from("videos")
    .select("*", { count: "exact", head: true })
    .eq("status", "error")
    .gte("created_at", since);

  const { count: stuckVideos } = await serviceClient
    .from("videos")
    .select("*", { count: "exact", head: true })
    .eq("status", "processing")
    .gte("created_at", weekSince)
    .lt("updated_at", new Date(now - 15 * 60 * 1000).toISOString());

  const period = `24 hours to ${new Date(now).toLocaleString("en-US", {
    timeZone: "America/Los_Angeles",
    weekday: "long",
    month: "long",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  })} PT`;

  const summary = {
    period,
    signups,
    signupSources,
    reports: dayAnalyses.length,
    sampleReports: dayAnalyses.filter((a) => a.is_sample).length,
    scoredBy,
    backupReports,
    firstChoiceModel: firstChoice,
    samplesUnlocked: samplesUnlocked || 0,
    samplesWaiting,
    payments: dayPayments.length,
    revenueCents: sum(dayPayments),
    paymentLines,
    baydaChats: baydaChats || 0,
    failedAnalyses: failedAnalyses || 0,
    stuckVideos: stuckVideos || 0,
    week: {
      signups: weekSignups,
      reports: realAnalyses.length,
      payments: (weekPayments ?? []).length,
      revenueCents: sum(weekPayments ?? []),
    },
  };

  await notifyDailySummary(summary);

  return NextResponse.json({ success: true, summary });
}
