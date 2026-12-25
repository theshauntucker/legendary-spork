import { Resend } from "resend";
import { escapeHtml } from "@/lib/internal-auth";

const OWNER_EMAIL = process.env.OWNER_EMAIL || "22tucker22@comcast.net";

/** Where owner alerts go. One definition, so no route repeats the address. */
export function ownerEmail(): string {
  return OWNER_EMAIL;
}

function getResend(): Resend | null {
  const key = process.env.RESEND_API_KEY;
  if (!key) {
    console.warn("RESEND_API_KEY not set — skipping email notification");
    return null;
  }
  return new Resend(key);
}

/**
 * Derive a readable text/plain alternative from an HTML email body.
 *
 * Sending HTML with NO text/plain part is one of the strongest spam signals
 * there is — essentially every legitimate bulk sender ships
 * multipart/alternative, and filters weight its absence heavily. Combined with
 * a young, low-volume sending domain, HTML-only is how a perfectly
 * authenticated email still lands in spam (confirmed Aug 2026: a customer found
 * our message in her spam folder even though SPF/DKIM/DMARC all pass).
 *
 * This is intentionally simple — it does not need to be a full renderer, it
 * needs to produce something a human could read if their client shows it.
 */
function htmlToPlainText(html: string): string {
  return html
    // Anchors become "label (url)" so links survive the conversion.
    .replace(/<a\b[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi, (_m, href, label) => {
      const text = String(label).replace(/<[^>]+>/g, "").trim();
      return text && !text.includes(href) ? `${text} (${href})` : href;
    })
    .replace(/<\s*br\s*\/?\s*>/gi, "\n")
    .replace(/<\/\s*(p|div|tr|h[1-6]|li|table)\s*>/gi, "\n")
    .replace(/<\s*li\b[^>]*>/gi, "• ")
    .replace(/<\s*(style|script)\b[\s\S]*?<\/\s*\1\s*>/gi, "")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&mdash;/gi, "—")
    .replace(/&ndash;/gi, "–")
    .replace(/&rsquo;|&#39;/gi, "'")
    .replace(/&ldquo;|&rdquo;|&quot;/gi, '"')
    .replace(/&middot;/gi, "·")
    .replace(/&rarr;/gi, "->")
    .replace(/&plusmn;/gi, "+/-")
    .replace(/&[a-z#0-9]+;/gi, "")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .split("\n")
    .map((line) => line.trim())
    .join("\n")
    .trim();
}

/** The founder is in California. Every owner alert shows Pacific time, labelled PT. */
function ownerNow(): string {
  return `${new Date().toLocaleString("en-US", { timeZone: "America/Los_Angeles" })} PT`;
}

/**
 * @param dedupeKey  Optional. Two sends with the same key inside 24 hours are
 *   delivered once (the email provider enforces it). Used for payment alerts,
 *   where Stripe can deliver the same event more than once: without it a
 *   re-delivered webhook would read as a second sale.
 */
async function sendEmail(subject: string, html: string, dedupeKey?: string) {
  const resend = getResend();
  if (!resend) {
    console.warn("RESEND_API_KEY not configured — email skipped:", subject);
    return;
  }

  try {
    // Never let a slow email provider hold up a customer's page or a webhook:
    // stop waiting after 10 seconds (the send itself may still complete).
    const send = resend.emails.send({
      // Send owner alerts from the VERIFIED routinex.org domain, not the shared
      // onboarding@resend.dev sandbox sender. OWNER_EMAIL is a comcast.net
      // address, and Comcast aggressively filters mail from shared/unaligned
      // sender domains — which is why owner alerts silently stopped arriving
      // while /api/contact (which already sends from notifications@routinex.org)
      // kept landing fine. Same mailbox, same provider, different From.
      from: "RoutineX Alerts <notifications@routinex.org>",
      replyTo: OWNER_EMAIL,
      to: OWNER_EMAIL,
      subject,
      html,
      text: htmlToPlainText(html),
    }, dedupeKey ? { idempotencyKey: dedupeKey.slice(0, 250) } : undefined);
    const result = await Promise.race([
      send,
      new Promise<null>((resolve) => setTimeout(() => resolve(null), 10_000)),
    ]);
    if (!result) {
      console.error("OWNER EMAIL TIMED OUT after 10s (may still arrive):", subject);
      return;
    }

    // The same key reused inside 24 hours is refused by the provider: with a
    // different body ("invalid_idempotent_request", our alerts carry the time)
    // or while the first send is still in flight ("concurrent_idempotent_requests").
    // Both mean the alert already went out: that is the dedupe working. Any
    // other error, including a malformed key, is a real failure.
    if (
      result.error &&
      dedupeKey &&
      (result.error.name === "invalid_idempotent_request" || result.error.name === "concurrent_idempotent_requests")
    ) {
      console.log("Owner email already sent (duplicate suppressed):", subject);
      return;
    }

    // The Resend SDK (v6) does NOT throw on API errors — it returns
    // { data: null, error: {...} }. This code used to read `result.id` (which
    // is always undefined; the id lives at result.data.id) and never looked at
    // result.error, so a REJECTED send logged the exact same
    // "Email sent" line as a successful one. Every owner alert could have been
    // failing for weeks and the logs would look perfectly healthy.
    if (result.error) {
      console.error(
        "OWNER EMAIL REJECTED by Resend:",
        subject,
        JSON.stringify(result.error)
      );
      return;
    }
    console.log("Owner email sent:", subject, "id:", result.data?.id);
  } catch (err) {
    console.error("Failed to send notification email:", subject, err);
  }
}

export async function notifyNewSignup(email: string, userIdOrName: string = "", source: string = "", who: string = "") {
  const now = ownerNow();
  await sendEmail(
    `🎉 New Signup: ${email}`,
    `
    <div style="font-family: sans-serif; max-width: 500px;">
      <h2 style="color: #7c3aed;">New User Signed Up</h2>
      <p><strong>Email:</strong> ${email}</p>
      ${who ? `<p><strong>Who:</strong> ${who}</p>` : ""}
      ${userIdOrName ? `<p><strong>Name / ID:</strong> ${userIdOrName}</p>` : ""}
      <p><strong>Source:</strong> ${source || "No campaign tag"}</p>
      <p><strong>Time:</strong> ${now}</p>
      <hr style="border: none; border-top: 1px solid #e5e7eb;" />
      <p style="color: #6b7280; font-size: 12px;">RoutineX Notification</p>
    </div>
    `
  );
}

/**
 * What was bought, in the words of today's price list. Kept beside the alert
 * that uses it so a pricing change has one obvious place to update.
 * (Until Dec 15 2026 a $1.99 single showed up in the founder's inbox as
 * "BOGO, 2 credits", and Spotlight and the 99¢ intro as "Unknown type".)
 */
export function paymentLabel(paymentType: string): string {
  switch (paymentType) {
    case "single":
      return "One full report (1 credit)";
    case "video_analysis":
      return "Competition Pack (5 credits)";
    case "subscription":
      return "Season Member — NEW subscriber (4 reports a month)";
    case "subscription_renewal":
      return "Season Member — monthly renewal (4 reports reset)";
    case "spotlight":
      return "Spotlight (one dancer, deep breakdown)";
    case "practice_plan":
      return "Practice Plan";
    case "studio_subscription":
      return "Studio plan";
    case "intro":
      return "99¢ intro report (retired offer, 1 credit)";
    case "bogo":
      return "BOGO (retired offer, 2 credits)";
    case "beta_access":
      return "Legacy beta access";
    default:
      return `Unknown type (${paymentType})`;
  }
}

export async function notifyPayment(
  email: string,
  userId: string,
  paymentType: string,
  amountCents: number,
  opts: {
    via?: "Stripe (web)" | "Apple (iPhone app)";
    /** One alert per sale: pass the Stripe session or invoice id. */
    dedupeKey?: string;
  } = {}
) {
  const now = ownerNow();
  const amount = (amountCents / 100).toFixed(2);
  const typeLabel = paymentLabel(paymentType);

  await sendEmail(
    `Payment Received: $${amount} from ${email}`,
    `
    <div style="font-family: sans-serif; max-width: 500px;">
      <h2 style="color: #16a34a;">Payment Received!</h2>
      <p><strong>Customer:</strong> ${email}</p>
      <p><strong>Amount:</strong> $${amount}</p>
      <p><strong>What:</strong> ${typeLabel}</p>
      ${opts.via ? `<p><strong>Paid through:</strong> ${opts.via}</p>` : ""}
      <p><strong>User ID:</strong> ${userId}</p>
      <p><strong>Time:</strong> ${now}</p>
      <hr style="border: none; border-top: 1px solid #e5e7eb;" />
      <p style="color: #6b7280; font-size: 12px;">RoutineX Notification</p>
    </div>
    `,
    opts.dedupeKey ? `payment-alert/${opts.dedupeKey}` : undefined
  );
}

/**
 * A renewal charge did not go through. The subscription is not cancelled yet
 * (Stripe and Apple both retry), but this is the moment a quick personal note
 * saves the customer.
 */
export async function notifyPaymentFailed(
  email: string,
  userId: string,
  detail: string,
  via: "Stripe (web)" | "Apple (iPhone app)",
  dedupeKey?: string
) {
  await sendEmail(
    `⚠️ Subscription payment failed: ${email}`,
    `
    <div style="font-family: sans-serif; max-width: 500px;">
      <h2 style="color: #f97316;">A subscription payment did not go through</h2>
      <p><strong>Customer:</strong> ${escapeHtml(email)}</p>
      <p><strong>Billed through:</strong> ${via}</p>
      <p><strong>Detail:</strong> ${escapeHtml(detail)}</p>
      <p><strong>User ID:</strong> ${userId}</p>
      <p><strong>Time:</strong> ${ownerNow()}</p>
      <hr style="border: none; border-top: 1px solid #e5e7eb;" />
      <p style="color: #6b7280; font-size: 12px;">The card is usually retried automatically. Nothing has been cancelled by this email.</p>
    </div>
    `,
    dedupeKey ? `payment-failed/${dedupeKey}` : undefined
  );
}

export interface DailySummary {
  /** e.g. "Tuesday, December 15" (the day the numbers are for, Pacific time). */
  period: string;
  signups: number;
  /** "instagram / bio: 2", "no tag: 3" … empty when nothing was tagged. */
  signupSources: string[];
  reports: number;
  sampleReports: number;
  /** "claude-fable-5-2: 3" — which model scored the day's reports. */
  scoredBy: string[];
  /** Reports the first-choice model failed on, scored by a backup instead. */
  backupReports: number;
  firstChoiceModel: string;
  samplesUnlocked: number;
  /** Free sample reports from the last 7 days that are still locked. */
  samplesWaiting: number;
  payments: number;
  revenueCents: number;
  /** "One full report (1 credit): 2" … */
  paymentLines: string[];
  baydaChats: number;
  failedAnalyses: number;
  stuckVideos: number;
  week: { signups: number; reports: number; payments: number; revenueCents: number };
}

/**
 * The 5 AM email. One screen: what came in yesterday, what needs a look.
 *
 * Until Dec 15 2026 this went out as "Traffic Summary: 1 visitors" — the
 * "visitors" were new signups, "page views" were reports run, and revenue was
 * listed as a page with "views". It read like a dead site on days with real
 * signups, so it was being deleted unread.
 */
export async function notifyDailySummary(d: DailySummary) {
  const money = (cents: number) => `$${(cents / 100).toFixed(2)}`;
  const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
  const attention = d.failedAnalyses + d.stuckVideos + d.backupReports;
  const row = (label: string, value: string, note = "") =>
    `<tr><td style="padding:7px 0;color:#374151;">${label}</td><td align="right" style="padding:7px 0;font-weight:700;color:#111827;">${value}</td></tr>${
      note ? `<tr><td colspan="2" style="padding:0 0 7px 0;font-size:12px;color:#6b7280;">${note}</td></tr>` : ""
    }`;

  const subject = `${attention > 0 ? "⚠️ " : ""}RoutineX last 24h: ${plural(d.signups, "signup", "signups")} · ${plural(
    d.reports,
    "report",
    "reports"
  )} · ${money(d.revenueCents)}`;

  await sendEmail(
    subject,
    `
    <div style="font-family: sans-serif; max-width: 520px;">
      <h2 style="color: #7c3aed; margin-bottom: 2px;">RoutineX — last 24 hours</h2>
      <p style="margin: 0 0 14px 0; color: #6b7280; font-size: 13px;">${d.period}</p>

      ${
        attention > 0
          ? `<div style="background:#fef2f2;border:1px solid #fecaca;border-radius:8px;padding:10px 14px;margin-bottom:14px;color:#991b1b;">
               <strong>Needs a look:</strong>
               ${d.failedAnalyses > 0 ? `${plural(d.failedAnalyses, "analysis", "analyses")} failed. ` : ""}
               ${d.stuckVideos > 0 ? `${plural(d.stuckVideos, "routine is", "routines are")} stuck in processing. ` : ""}
               ${
                 d.backupReports > 0
                   ? `${plural(d.backupReports, "report was", "reports were")} scored by a backup model because ${escapeHtml(
                       d.firstChoiceModel
                     )} failed (the families still got their reports). `
                   : ""
               }
               Open routinex.org/admin.
             </div>`
          : `<p style="margin:0 0 14px 0;color:#15803d;font-size:13px;">Nothing failed and nothing is stuck.</p>`
      }

      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-top:1px solid #e5e7eb;border-bottom:1px solid #e5e7eb;">
        ${row("New signups", String(d.signups), d.signupSources.length ? `Where from: ${d.signupSources.join(" · ")}` : "")}
        ${row(
          "Reports delivered",
          String(d.reports),
          [
            d.sampleReports > 0 ? `${d.sampleReports} of them free sample reports` : "",
            d.scoredBy.length ? `Scored by ${d.scoredBy.join(" · ")}` : "",
          ]
            .filter(Boolean)
            .join(" · ")
        )}
        ${row("Sample reports unlocked (paid)", String(d.samplesUnlocked))}
        ${row("Payments", `${d.payments} · ${money(d.revenueCents)}`, d.paymentLines.join(" · "))}
        ${row("Bayda chats", String(d.baydaChats))}
      </table>

      ${
        d.samplesWaiting > 0
          ? `<p style="margin:14px 0 0 0;font-size:13px;color:#374151;"><strong>${plural(
              d.samplesWaiting,
              "free sample report",
              "free sample reports"
            )}</strong> from the last 7 days ${d.samplesWaiting === 1 ? "is" : "are"} still locked. Those families have seen the score and not paid yet.</p>`
          : ""
      }

      <p style="margin:14px 0 0 0;font-size:13px;color:#6b7280;">Last 7 days: ${plural(d.week.signups, "signup", "signups")} · ${plural(
        d.week.reports,
        "report",
        "reports"
      )} · ${plural(d.week.payments, "payment", "payments")} · ${money(d.week.revenueCents)}</p>
      <hr style="border: none; border-top: 1px solid #e5e7eb; margin-top: 16px;" />
      <p style="color: #6b7280; font-size: 12px;">RoutineX daily summary · sent every morning</p>
    </div>
    `
  );
}

export async function notifyAnalysisComplete(
  email: string,
  routineName: string,
  style: string,
  score: number,
  award: string
) {
  const now = ownerNow();
  await sendEmail(
    `✅ Analysis Complete — ${routineName} (${email})`,
    `
    <div style="font-family: sans-serif; max-width: 500px;">
      <h2 style="color: #16a34a;">Analysis Complete</h2>
      <p><strong>User:</strong> ${email}</p>
      <p><strong>Routine:</strong> ${routineName}</p>
      <p><strong>Style:</strong> ${style}</p>
      <p><strong>Score:</strong> ${score} — ${award}</p>
      <p><strong>Time:</strong> ${now}</p>
      <hr style="border: none; border-top: 1px solid #e5e7eb;" />
      <p style="color: #6b7280; font-size: 12px;">RoutineX Notification</p>
    </div>
    `
  );
}

/** A paid Spotlight report was delivered. */
export async function notifySpotlightDelivered(
  email: string,
  p: { routineName?: string | null; style?: string | null; hasPdf: boolean }
) {
  await sendEmail(
    `✅ Spotlight delivered — ${email}`,
    `
    <div style="font-family: sans-serif; max-width: 500px;">
      <h2 style="color: #16a34a;">Spotlight report delivered</h2>
      <p><strong>User:</strong> ${email}</p>
      ${p.routineName ? `<p><strong>Routine:</strong> ${escapeHtml(p.routineName)}</p>` : ""}
      ${p.style ? `<p><strong>Style:</strong> ${escapeHtml(p.style)}</p>` : ""}
      <p><strong>PDF:</strong> ${p.hasPdf ? "attached to the report" : "did not render — the web report is fine"}</p>
      <p><strong>Time:</strong> ${ownerNow()}</p>
      <hr style="border: none; border-top: 1px solid #e5e7eb;" />
      <p style="color: #6b7280; font-size: 12px;">RoutineX Notification</p>
    </div>
    `
  );
}

export async function notifyAnalysisError(
  email: string,
  error: string,
  context?: string
) {
  const now = ownerNow();
  await sendEmail(
    `❌ Analysis Error — ${email}`,
    `
    <div style="font-family: sans-serif; max-width: 500px;">
      <h2 style="color: #dc2626;">Analysis Failed</h2>
      <p><strong>User:</strong> ${email}</p>
      <p><strong>Error:</strong> ${error}</p>
      ${context ? `<p><strong>Context:</strong> ${context}</p>` : ""}
      <p><strong>Time:</strong> ${now}</p>
      <hr style="border: none; border-top: 1px solid #e5e7eb;" />
      <p style="color: #6b7280; font-size: 12px;">RoutineX Notification</p>
    </div>
    `
  );
}
/**
 * Rate-your-report prompt: a low rating or a written note from a customer.
 * Reply-to is the customer so Shaun can answer straight from his inbox.
 */
export async function notifyReportFeedback(p: {
  userEmail: string;
  rating: number | null;
  feedback: string;
  analysisId?: string;
  platform: string;
}) {
  const resend = getResend();
  if (!resend) return;
  const stars = p.rating ? "★".repeat(p.rating) + "☆".repeat(5 - p.rating) : "no rating";
  const subject = p.rating && p.rating <= 3
    ? `⚠️ ${stars} report rating from ${p.userEmail}`
    : `💬 Report feedback from ${p.userEmail} (${stars})`;
  const safeFeedback = p.feedback ? p.feedback.replace(/[<>]/g, "") : "(no written feedback)";
  const html = `
    <div style="font-family: sans-serif; max-width: 520px;">
      <h2 style="color: #7c3aed; margin: 0 0 12px 0;">Rate-your-report prompt</h2>
      <p><strong>Customer:</strong> ${p.userEmail}</p>
      <p><strong>Rating:</strong> ${stars}${p.rating ? ` (${p.rating}/5)` : ""} · <strong>Platform:</strong> ${p.platform}</p>
      ${p.analysisId ? `<p><strong>Report:</strong> <a href="https://routinex.org/analysis/${p.analysisId}">routinex.org/analysis/${p.analysisId}</a></p>` : ""}
      <p><strong>What they said:</strong></p>
      <blockquote style="border-left: 3px solid #7c3aed; padding-left: 12px; color: #374151; white-space: pre-wrap;">${safeFeedback}</blockquote>
      <p style="color:#6b7280;font-size:12px;">Reply to this email and it goes straight to them. If the report missed, credit the account.</p>
    </div>`;
  const result = await resend.emails.send({
    from: "RoutineX Alerts <notifications@routinex.org>",
    to: process.env.OWNER_EMAIL || "22tucker22@comcast.net",
    replyTo: p.userEmail,
    subject,
    html,
    text: htmlToPlainText(html),
  });
  if (result.error) console.error("notifyReportFeedback rejected:", JSON.stringify(result.error));
}

export async function notifyAdminReport(
  reporterEmail: string,
  targetKind: string,
  targetId: string,
  reason: string
) {
  const now = ownerNow();
  await sendEmail(
    `🚨 New Report: ${targetKind} — ${targetId.slice(0, 12)}`,
    `
    <div style="font-family: sans-serif; max-width: 500px;">
      <h2 style="color: #dc2626;">New Moderation Report</h2>
      <p><strong>Reporter:</strong> ${reporterEmail}</p>
      <p><strong>Target:</strong> ${targetKind} / ${targetId}</p>
      <p><strong>Reason:</strong></p>
      <blockquote style="border-left: 3px solid #dc2626; padding-left: 12px; color: #374151;">
        ${reason.replace(/[<>]/g, "")}
      </blockquote>
      <p><strong>Time:</strong> ${now}</p>
      <hr style="border: none; border-top: 1px solid #e5e7eb;" />
      <p style="color: #6b7280; font-size: 12px;">RoutineX Moderation</p>
    </div>
    `
  );
}
export async function notifySubscriptionCanceled(
  email: string,
  userId: string,
  reason: string = "user_canceled",
  periodEnd?: string
) {
  const now = ownerNow();
  await sendEmail(
    `⚠️ Subscription Canceled: ${email}`,
    `
    <div style="font-family: sans-serif; max-width: 500px;">
      <h2 style="color: #f97316;">Subscription Canceled</h2>
      <p><strong>Customer:</strong> ${email}</p>
      <p><strong>User ID:</strong> ${userId}</p>
      <p><strong>Reason:</strong> ${reason}</p>
      ${periodEnd ? `<p><strong>Access ends:</strong> ${periodEnd}</p>` : ""}
      <p><strong>Time:</strong> ${now}</p>
      <hr style="border: none; border-top: 1px solid #e5e7eb;" />
      <p style="color: #6b7280; font-size: 12px;">Consider a win-back email before access ends.</p>
    </div>
    `
  );
}

/**
 * A customer deleted their account. Nothing here is recoverable afterwards (the
 * rows cascade away with the account), so this email is the only record the
 * founder gets of who left and what they had bought.
 */
export async function notifyAccountDeleted(
  email: string,
  d: {
    memberSince?: string | null;
    reports: number;
    payments: number;
    paidCents: number;
    subscriptionCancelled: boolean;
    filesRemoved: number;
    fileErrors: number;
  }
) {
  const paid = `$${(d.paidCents / 100).toFixed(2)}`;
  await sendEmail(
    `Account deleted: ${email}`,
    `
    <div style="font-family: sans-serif; max-width: 500px;">
      <h2 style="color: #6b7280;">A customer deleted their account</h2>
      <p><strong>Customer:</strong> ${escapeHtml(email)}</p>
      ${d.memberSince ? `<p><strong>Signed up:</strong> ${escapeHtml(d.memberSince)}</p>` : ""}
      <p><strong>Reports they had:</strong> ${d.reports}</p>
      <p><strong>Payments:</strong> ${d.payments} (${paid} in total)</p>
      <p><strong>Web subscription:</strong> ${
        d.subscriptionCancelled ? "was active — cancelled in Stripe before the account was removed" : "none active"
      }</p>
      <p><strong>Stored files removed:</strong> ${d.filesRemoved}${
        d.fileErrors > 0
          ? ` — <span style="color:#dc2626;">${d.fileErrors} storage error(s), check the logs. Analysis frames left behind are swept within about a day; anything else (Spotlight frames, PDFs) has to be removed by hand.</span>`
          : ""
      }</p>
      <p><strong>Time:</strong> ${ownerNow()}</p>
      <hr style="border: none; border-top: 1px solid #e5e7eb;" />
      <p style="color: #6b7280; font-size: 12px;">The account and everything attached to it is gone. A subscription bought in the iPhone app is billed by Apple and is not cancelled by this.</p>
    </div>
    `
  );
}

/**
 * Bayda could not answer a visitor (every model failed, or came back empty).
 * The visitor saw an apology and the support address. At most one of these an
 * hour, so an outage does not bury the inbox.
 */
export async function notifyBaydaDown(p: { question: string; page?: string; error: string }) {
  const hour = new Date().toISOString().slice(0, 13);
  await sendEmail(
    "🚨 Bayda could not answer a visitor",
    `
    <div style="font-family: sans-serif; max-width: 520px;">
      <h2 style="color: #dc2626;">Bayda could not answer</h2>
      <p>A visitor asked Bayda a question and got an apology instead of an answer, with the support address.</p>
      <p><strong>Where:</strong> routinex.org${escapeHtml(String(p.page || "/").slice(0, 120))}</p>
      <div style="background: #f3f4f6; padding: 12px 16px; border-radius: 8px; margin: 12px 0;">
        <p style="margin: 0; color: #374151;"><strong>They asked:</strong></p>
        <p style="margin: 4px 0 0 0; color: #1f2937; font-style: italic;">"${escapeHtml(p.question.slice(0, 500))}"</p>
      </div>
      <p><strong>What went wrong:</strong> <code style="font-size:12px;color:#6b7280">${escapeHtml(p.error.slice(0, 400))}</code></p>
      <p><strong>Time:</strong> ${ownerNow()}</p>
      <hr style="border: none; border-top: 1px solid #e5e7eb;" />
      <p style="color: #6b7280; font-size: 12px;">Usual causes: the Anthropic account is out of credits, or the key or model was changed. You get at most one of these an hour while it lasts.</p>
    </div>
    `,
    `bayda-down/${hour}`
  );
}

export async function notifyWebhookError(
  eventType: string,
  error: string,
  context?: string
) {
  const now = ownerNow();
  await sendEmail(
    `🔴 Webhook Error: ${eventType}`,
    `
    <div style="font-family: sans-serif; max-width: 500px;">
      <h2 style="color: #dc2626;">Stripe Webhook Failed</h2>
      <p><strong>Event:</strong> ${eventType}</p>
      <p><strong>Error:</strong> ${error}</p>
      ${context ? `<p><strong>Context:</strong> ${context}</p>` : ""}
      <p><strong>Time:</strong> ${now}</p>
      <hr style="border: none; border-top: 1px solid #e5e7eb;" />
      <p style="color: #6b7280; font-size: 12px;">Check Stripe webhook logs and Vercel function logs.</p>
    </div>
    `
  );
}

export async function notifyCritical(
  subject: string,
  body: string,
  context?: Record<string, string | number | null | undefined>,
  /** Optional: repeats with the same key inside 24h are sent once. */
  dedupeKey?: string
) {
  const now = ownerNow();
  const contextHtml = context
    ? Object.entries(context)
        .map(([k, v]) => `<p><strong>${k}:</strong> ${String(v ?? "n/a")}</p>`)
        .join("")
    : "";
  await sendEmail(
    `🚨 ${subject}`,
    `
    <div style="font-family: sans-serif; max-width: 500px;">
      <h2 style="color: #dc2626;">${subject}</h2>
      <p>${body}</p>
      ${contextHtml}
      <p><strong>Time:</strong> ${now}</p>
    </div>
    `,
    dedupeKey
  );
}
// ---------------------------------------------------------------------------
// Customer-facing email infrastructure
// ---------------------------------------------------------------------------

// ALWAYS send customer mail from the verified routinex.org domain.
//
// This used to fall back to `onboarding@resend.dev` unless the env var
// RESEND_USE_FOUNDER_DOMAIN was set to "true" — and that var is not set in
// production. onboarding@resend.dev is Resend's shared SANDBOX sender: it is
// only permitted to deliver to the Resend account owner's own verified address,
// so every customer-facing email (welcome, report-ready, season recap) was
// either rejected outright or filed as spam. Customers reported never receiving
// mail we believed we had sent.
//
// routinex.org is a verified sending domain — /api/contact already sends from
// notifications@routinex.org and those reliably arrive. There is no scenario
// where the sandbox sender is the better choice, so the fallback is gone.
const TEAM_FROM = "The RoutineX Team <hello@routinex.org>";
const TEAM_REPLY_TO = process.env.OWNER_EMAIL || "22tucker22@comcast.net";

const FOUNDER_FROM = TEAM_FROM;
const FOUNDER_REPLY_TO = TEAM_REPLY_TO;

/**
 * Send an email to a customer (not the owner). Used for welcome flows,
 * receipts, and other user-facing comms. Reply-to is always the founder
 * so customer replies come directly to Shaun's inbox.
 */
async function sendCustomerEmail(
  to: string,
  subject: string,
  html: string,
  opts?: { fromName?: string; replyTo?: string; useFounderFrom?: boolean; from?: string }
): Promise<boolean> {
  const resend = getResend();
  if (!resend) {
    console.warn(
      "RESEND_API_KEY not configured — customer email skipped:",
      subject,
      to
    );
    return false;
  }

  // Every branch resolves to the verified routinex.org domain. A custom
  // fromName still gets a real, deliverable address behind it.
  const from = opts?.from
    ? opts.from // must be an address on the verified routinex.org domain
    : opts?.useFounderFrom
    ? FOUNDER_FROM
    : opts?.fromName
    ? `${opts.fromName} <hello@routinex.org>`
    : TEAM_FROM;

  try {
    const result = await resend.emails.send({
      from,
      // Resend SDK v6 expects camelCase `replyTo`. This was `reply_to` (the raw
      // REST field name), which the SDK does not map — so the reply-to was
      // being dropped on every customer email.
      replyTo: opts?.replyTo || FOUNDER_REPLY_TO,
      to,
      subject,
      html,
      // multipart/alternative. HTML-only is a heavy spam signal and is how a
      // fully authenticated message still lands in the junk folder.
      text: htmlToPlainText(html),
    });

    // Same silent-failure trap as the owner path: the SDK returns
    // { data, error } and never throws on an API rejection.
    if (result.error) {
      console.error(
        "CUSTOMER EMAIL REJECTED by Resend:",
        subject,
        "to:",
        to,
        JSON.stringify(result.error)
      );
      return false;
    }
    console.log("Customer email sent:", subject, "to:", to, "id:", result.data?.id);
    return true;
  } catch (err) {
    console.error("Failed to send customer email:", subject, "to:", to, err);
    return false;
  }
}

/**
 * Welcome email — sent on a customer's FIRST successful payment, web (Stripe)
 * or iPhone (App Store). Call it through sendWelcomeOnce() in lib/welcome.ts,
 * which makes sure each customer gets it exactly once.
 *
 * Copy last brought up to date Dec 8 2026: Season Member is 4 analyses a
 * month (it said 10), the Coda block is gone (Coda was removed Aug 24), the
 * Season Tracker and Spotlight are in, and a reply reaches us.
 *
 * Returns true when Resend accepted the message.
 */
export async function sendWelcomeEmail(
  customerEmail: string,
  firstName: string | null,
  paymentType: string
): Promise<boolean> {
  const firstNameClean = firstName && firstName.trim().length > 0
    ? firstName.split(" ")[0]
    : null;

  // payment_type values in use: intro (99¢, 1), single ($1.99, 1), bogo
  // ($2.99, 2), video_analysis ($9.99 Competition Pack, 5), subscription
  // ($4.99/mo Season Member, 4 a month). Keep these in step with
  // src/lib/iap-products.ts and src/app/api/checkout/route.ts.
  const planLine =
    paymentType === "subscription"
      ? "You're a <strong>Season Member</strong> — 4 full analyses every month, refreshed automatically, with Practice Plans included. Your membership is $4.99 a month and renews automatically until you cancel. To cancel, open your dashboard and tap Manage subscription (in the iPhone app: Settings, Apple Account, Subscriptions)."
      : paymentType === "video_analysis"
      ? "You grabbed the <strong>Competition Pack</strong> — 5 full analyses ready to use."
      : paymentType === "bogo"
      ? "You grabbed the <strong>BOGO</strong> — 2 analyses ready when you are."
      : paymentType === "intro" || paymentType === "single"
      ? "Your analysis credit is on your account and ready to use."
      : paymentType === "beta_access"
      ? "You're in as a <strong>Legacy Beta</strong> member. Thank you for being here early."
      : "Your credits are loaded and ready to use.";

  const safeFirstName = firstNameClean ? escapeHtml(firstNameClean) : null;

  const subject = firstNameClean
    ? `Welcome to RoutineX, ${firstNameClean} — you're ready to score a routine`
    : "Welcome to RoutineX — you're ready to score a routine";

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Welcome to RoutineX</title>
</head>
<body style="margin:0;padding:0;background:#09090B;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#f3f4f6;">
  <div style="display:none;max-height:0;overflow:hidden;">You're set up. Here's how to score a routine and what comes back.</div>

  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#09090B;padding:24px 0;">
    <tr>
      <td align="center">

        <!-- HERO CARD -->
        <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:linear-gradient(135deg,#1a0b2e 0%,#2d0b3e 50%,#0a0118 100%);border-radius:24px;overflow:hidden;box-shadow:0 30px 60px -20px rgba(0,0,0,0.6);border:1px solid rgba(255,255,255,0.06);">
          <tr>
            <td style="padding:48px 40px 32px 40px;text-align:center;background:linear-gradient(135deg,rgba(168,85,247,0.15),rgba(236,72,153,0.15),rgba(251,191,36,0.15));">
              <!-- Sunset X mark -->
              <img src="https://routinex.org/sunset-x-on-dark.png" width="72" height="72" alt="RoutineX" style="display:inline-block;width:72px;height:72px;border:0;" />
              <h1 style="margin:24px 0 8px 0;font-size:32px;font-weight:800;letter-spacing:-0.5px;background:linear-gradient(to right,#C084FC,#F472B6,#FBBF24);-webkit-background-clip:text;-webkit-text-fill-color:transparent;background-clip:text;color:#F472B6;">Welcome to RoutineX</h1>
              <p style="margin:0;font-size:16px;color:#d1d5db;">Competition-style scoring for dancers and cheerleaders.</p>
            </td>
          </tr>

          <!-- OPENER -->
          <tr>
            <td style="padding:32px 40px 8px 40px;">
              <p style="margin:0 0 16px 0;font-size:17px;line-height:1.6;color:#f3f4f6;">${safeFirstName ? `Thank you, ${safeFirstName}.` : "Thank you."} Your purchase keeps RoutineX going, and we do not take it for granted.</p>
              <p style="margin:0 0 16px 0;font-size:16px;line-height:1.7;color:#e5e7eb;">
                ${planLine}
              </p>
              <p style="margin:0 0 16px 0;font-size:16px;line-height:1.7;color:#e5e7eb;">
                RoutineX scores a routine the way a competition panel does, at practice, while a fix can still change the score. Below is exactly what you get and how to use it.
              </p>
            </td>
          </tr>

          <!-- FEATURES -->
          <tr>
            <td style="padding:24px 40px 8px 40px;">
              <h2 style="margin:0 0 16px 0;font-size:20px;font-weight:700;color:#ffffff;">What you can do with RoutineX</h2>
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                <tr>
                  <td style="padding:14px 0;border-bottom:1px solid rgba(255,255,255,0.08);vertical-align:top;">
                    <span style="display:inline-block;width:32px;height:32px;border-radius:10px;background:linear-gradient(135deg,#A855F7,#EC4899,#FF6B6B);line-height:32px;text-align:center;font-size:16px;">🎬</span>
                  </td>
                  <td style="padding:14px 0 14px 16px;border-bottom:1px solid rgba(255,255,255,0.08);vertical-align:top;">
                    <div style="font-weight:700;color:#ffffff;font-size:15px;margin-bottom:4px;">Upload any routine video</div>
                    <div style="color:#d1d5db;font-size:14px;line-height:1.5;">Solo, duet, group, cheer, lyrical, hip-hop, jazz. Phone video works fine, and the video itself never leaves your device — only still frames are analyzed.</div>
                  </td>
                </tr>
                <tr>
                  <td style="padding:14px 0;border-bottom:1px solid rgba(255,255,255,0.08);vertical-align:top;">
                    <span style="display:inline-block;width:32px;height:32px;border-radius:10px;background:linear-gradient(135deg,#7C3AED,#D63384,#FF6B6B);line-height:32px;text-align:center;font-size:16px;">⭐</span>
                  </td>
                  <td style="padding:14px 0 14px 16px;border-bottom:1px solid rgba(255,255,255,0.08);vertical-align:top;">
                    <div style="font-weight:700;color:#ffffff;font-size:15px;margin-bottom:4px;">Competition-style scoring</div>
                    <div style="color:#d1d5db;font-size:14px;line-height:1.5;">Three simulated judges score Technique, Performance, Choreography, and Overall Impression. You get a score out of 300 and an award level: High Gold, Platinum, or Diamond.</div>
                  </td>
                </tr>
                <tr>
                  <td style="padding:14px 0;border-bottom:1px solid rgba(255,255,255,0.08);vertical-align:top;">
                    <span style="display:inline-block;width:32px;height:32px;border-radius:10px;background:linear-gradient(135deg,#FCD34D,#F59E0B,#D97706);line-height:32px;text-align:center;font-size:16px;">⏱</span>
                  </td>
                  <td style="padding:14px 0 14px 16px;border-bottom:1px solid rgba(255,255,255,0.08);vertical-align:top;">
                    <div style="font-weight:700;color:#ffffff;font-size:15px;margin-bottom:4px;">Timestamped feedback</div>
                    <div style="color:#d1d5db;font-size:14px;line-height:1.5;">Specific notes tied to the exact moment in the video — toe point at 0:42, head snap at 1:17, formation drift at 2:05.</div>
                  </td>
                </tr>
                <tr>
                  <td style="padding:14px 0;border-bottom:1px solid rgba(255,255,255,0.08);vertical-align:top;">
                    <span style="display:inline-block;width:32px;height:32px;border-radius:10px;background:linear-gradient(135deg,#C4B5FD,#67E8F9,#F0ABFC);line-height:32px;text-align:center;font-size:16px;">📈</span>
                  </td>
                  <td style="padding:14px 0 14px 16px;border-bottom:1px solid rgba(255,255,255,0.08);vertical-align:top;">
                    <div style="font-weight:700;color:#ffffff;font-size:15px;margin-bottom:4px;">Improvement roadmap</div>
                    <div style="color:#d1d5db;font-size:14px;line-height:1.5;">The top three things to fix before your next competition — in priority order.</div>
                  </td>
                </tr>
                <tr>
                  <td style="padding:14px 0;border-bottom:1px solid rgba(255,255,255,0.08);vertical-align:top;">
                    <span style="display:inline-block;width:32px;height:32px;border-radius:10px;background:linear-gradient(135deg,#EC4899,#F97316,#FBBF24);line-height:32px;text-align:center;font-size:16px;">💬</span>
                  </td>
                  <td style="padding:14px 0 14px 16px;border-bottom:1px solid rgba(255,255,255,0.08);vertical-align:top;">
                    <div style="font-weight:700;color:#ffffff;font-size:15px;margin-bottom:4px;">Bayda — RoutineX&apos;s AI assistant</div>
                    <div style="color:#d1d5db;font-size:14px;line-height:1.5;">Ask anything about your score, about technique, or about competition prep. She's on every page.</div>
                  </td>
                </tr>
                <tr>
                  <td style="padding:14px 0;vertical-align:top;">
                    <span style="display:inline-block;width:32px;height:32px;border-radius:10px;background:linear-gradient(135deg,#9333EA,#DB2777,#F472B6);line-height:32px;text-align:center;font-size:16px;">🏆</span>
                  </td>
                  <td style="padding:14px 0 14px 16px;vertical-align:top;">
                    <div style="font-weight:700;color:#ffffff;font-size:15px;margin-bottom:4px;">Season Tracker</div>
                    <div style="color:#d1d5db;font-size:14px;line-height:1.5;">Work on the notes, film the routine again, and tap <strong style="color:#ffffff;">Submit Improved Routine</strong> on the report. The two runs line up side by side so you can see what moved.</div>
                  </td>
                </tr>
                <tr>
                  <td style="padding:14px 0;border-top:1px solid rgba(255,255,255,0.08);vertical-align:top;">
                    <span style="display:inline-block;width:32px;height:32px;border-radius:10px;background:linear-gradient(135deg,#FCD34D,#F59E0B,#D97706);line-height:32px;text-align:center;font-size:16px;">🔦</span>
                  </td>
                  <td style="padding:14px 0 14px 16px;border-top:1px solid rgba(255,255,255,0.08);vertical-align:top;">
                    <div style="font-weight:700;color:#ffffff;font-size:15px;margin-bottom:4px;">Spotlight — go deeper on one dancer</div>
                    <div style="color:#d1d5db;font-size:14px;line-height:1.5;">$14.99 for one dancer: lines and measured angles drawn on frames from the routine, the cause behind each priority, drills, and a four-week plan as a PDF to hand a teacher. <a href="https://routinex.org/spotlight" style="color:#F472B6;text-decoration:none;font-weight:600;">See a sample</a></div>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- HOW TO GET STARTED -->
          <tr>
            <td style="padding:32px 40px 8px 40px;">
              <h2 style="margin:0 0 16px 0;font-size:20px;font-weight:700;color:#ffffff;">How to score a routine</h2>
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                <tr>
                  <td style="padding:10px 0;vertical-align:top;width:40px;">
                    <span style="display:inline-block;width:28px;height:28px;border-radius:50%;background:linear-gradient(135deg,#EC4899,#F97316);line-height:28px;text-align:center;font-weight:800;color:#0a0118;font-size:14px;">1</span>
                  </td>
                  <td style="padding:10px 0;color:#e5e7eb;font-size:15px;line-height:1.6;">Grab a video of the routine you want scored — competition footage, practice run, anything.</td>
                </tr>
                <tr>
                  <td style="padding:10px 0;vertical-align:top;">
                    <span style="display:inline-block;width:28px;height:28px;border-radius:50%;background:linear-gradient(135deg,#F97316,#FBBF24);line-height:28px;text-align:center;font-weight:800;color:#0a0118;font-size:14px;">2</span>
                  </td>
                  <td style="padding:10px 0;color:#e5e7eb;font-size:15px;line-height:1.6;">In the iPhone app, tap <strong style="color:#ffffff;">Analyze</strong>. On the web, go to <a href="https://routinex.org/upload" style="color:#F472B6;text-decoration:none;font-weight:600;">routinex.org/upload</a>. Choose the video.</td>
                </tr>
                <tr>
                  <td style="padding:10px 0;vertical-align:top;">
                    <span style="display:inline-block;width:28px;height:28px;border-radius:50%;background:linear-gradient(135deg,#A855F7,#EC4899);line-height:28px;text-align:center;font-weight:800;color:#0a0118;font-size:14px;">3</span>
                  </td>
                  <td style="padding:10px 0;color:#e5e7eb;font-size:15px;line-height:1.6;">Pick your style (dance or cheer) and whether it's solo, duet, or group.</td>
                </tr>
                <tr>
                  <td style="padding:10px 0;vertical-align:top;">
                    <span style="display:inline-block;width:28px;height:28px;border-radius:50%;background:linear-gradient(135deg,#9333EA,#DB2777);line-height:28px;text-align:center;font-weight:800;color:#0a0118;font-size:14px;">4</span>
                  </td>
                  <td style="padding:10px 0;color:#e5e7eb;font-size:15px;line-height:1.6;">Let the judges run — usually 1–3 minutes. You'll get an email when it's done, and every report stays on your dashboard under Your Routines.</td>
                </tr>
                <tr>
                  <td style="padding:10px 0;vertical-align:top;">
                    <span style="display:inline-block;width:28px;height:28px;border-radius:50%;background:linear-gradient(135deg,#FBBF24,#F59E0B);line-height:28px;text-align:center;font-weight:800;color:#0a0118;font-size:14px;">5</span>
                  </td>
                  <td style="padding:10px 0;color:#e5e7eb;font-size:15px;line-height:1.6;">Read your score, scrub through the timestamped notes, then ask Bayda anything you want unpacked.</td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- CTA -->
          <tr>
            <td style="padding:32px 40px;text-align:center;">
              <a href="https://routinex.org/upload" style="display:inline-block;padding:16px 36px;border-radius:14px;background:linear-gradient(135deg,#EC4899,#F97316,#FBBF24);color:#0a0118;text-decoration:none;font-weight:800;font-size:16px;letter-spacing:0.2px;box-shadow:0 16px 40px -12px rgba(236,72,153,0.5);">Score a routine →</a>
            </td>
          </tr>

          <!-- SIGNOFF -->
          <tr>
            <td style="padding:8px 40px 40px 40px;">
              <p style="margin:0 0 12px 0;font-size:15px;line-height:1.7;color:#d1d5db;">
                Questions along the way? Tap <strong style="color:#F472B6;">Bayda</strong>, the assistant in the bottom-right of every page, any time. Or just reply to this email — it comes straight to us.
              </p>
              <p style="margin:16px 0 0 0;font-size:16px;line-height:1.7;color:#ffffff;font-weight:700;">— The RoutineX Team</p>
            </td>
          </tr>
        </table>

        <!-- FOOTER -->
        <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;margin-top:20px;">
          <tr>
            <td style="padding:16px 40px;text-align:center;color:#6b7280;font-size:12px;line-height:1.6;">
              RoutineX · AI practice feedback for dance and cheer<br />
              AI practice score, not an official competition score.<br />
              <a href="https://routinex.org" style="color:#9ca3af;text-decoration:none;">routinex.org</a>
              &nbsp;·&nbsp;
              <a href="https://routinex.org/dashboard" style="color:#9ca3af;text-decoration:none;">Your dashboard</a>
            </td>
          </tr>
        </table>

      </td>
    </tr>
  </table>
</body>
</html>`;

  return sendCustomerEmail(customerEmail, subject, html, {
    useFounderFrom: true,
  });
}

/**
 * Owner-side copy of the welcome flow — fires alongside sendWelcomeEmail so
 * Shaun has a record of exactly what the customer received and when.
 */
export async function notifyWelcomeSent(
  customerEmail: string,
  paymentType: string
) {
  const now = ownerNow();
  await sendEmail(
    `👋 Welcome email sent to ${customerEmail}`,
    `
    <div style="font-family: sans-serif; max-width: 500px;">
      <h2 style="color: #7c3aed;">VIP welcome email delivered</h2>
      <p><strong>Customer:</strong> ${customerEmail}</p>
      <p><strong>Plan:</strong> ${paymentType}</p>
      <p><strong>Time:</strong> ${now}</p>
      <hr style="border: none; border-top: 1px solid #e5e7eb;" />
      <p style="color: #6b7280; font-size: 12px;">First-purchase onboarding fired automatically.</p>
    </div>
    `
  );
}

// ---------------------------------------------------------------------------
// Coda + Studio launch announcement email
// ---------------------------------------------------------------------------

/**
 * Launch-announcement email — fires once per existing user when Coda and
 * the Studio Center go live. Frames the +1 free credit as a thank-you for
 * being an early member.
 *
 * Idempotency is handled by the caller (credit_bonus_grants audit table).
 * This function just sends — the caller has already decided this user
 * should receive it.
 */
export async function sendCodaLaunchEmail(
  customerEmail: string,
  firstName: string | null,
) {
  const firstNameClean =
    firstName && firstName.trim().length > 0 ? firstName.split(" ")[0] : null;
  const greeting = firstNameClean ? `${firstNameClean},` : "Hey,";

  const subject = firstNameClean
    ? `${firstNameClean}, Coda is live — and there's a free credit on your account`
    : "Coda is live — and there's a free credit on your account";

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Coda is live</title>
</head>
<body style="margin:0;padding:0;background:#09090B;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#f3f4f6;">
  <div style="display:none;max-height:0;overflow:hidden;">Coda and the Studio Center are now live on RoutineX. We added a free credit to your account so you can try them.</div>

  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#09090B;padding:24px 0;">
    <tr>
      <td align="center">

        <!-- HERO -->
        <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:linear-gradient(135deg,#1a0b2e 0%,#2d0b3e 50%,#0a0118 100%);border-radius:24px;overflow:hidden;box-shadow:0 30px 60px -20px rgba(0,0,0,0.6);border:1px solid rgba(255,255,255,0.06);">
          <tr>
            <td style="padding:48px 40px 24px 40px;text-align:center;background:linear-gradient(135deg,rgba(168,85,247,0.15),rgba(236,72,153,0.15),rgba(251,191,36,0.15));">
              <div style="display:inline-block;width:72px;height:72px;border-radius:20px;background:linear-gradient(135deg,#EC4899,#F97316,#FBBF24);box-shadow:0 12px 40px -8px rgba(236,72,153,0.6);line-height:72px;text-align:center;font-size:40px;font-weight:800;color:#0a0118;letter-spacing:-2px;">X</div>
              <h1 style="margin:24px 0 8px 0;font-size:30px;font-weight:800;letter-spacing:-0.5px;background:linear-gradient(to right,#C084FC,#F472B6,#FBBF24);-webkit-background-clip:text;-webkit-text-fill-color:transparent;background-clip:text;color:#F472B6;">Coda is live.</h1>
              <p style="margin:0;font-size:16px;color:#d1d5db;">The whole community just got bigger.</p>
            </td>
          </tr>

          <!-- INTRO -->
          <tr>
            <td style="padding:32px 40px 8px 40px;">
              <p style="margin:0 0 16px 0;font-size:17px;line-height:1.6;color:#f3f4f6;">${greeting}</p>
              <p style="margin:0 0 16px 0;font-size:16px;line-height:1.7;color:#e5e7eb;">
                From day one, we promised early members would get everything we build. Today we're making good on that promise.
              </p>
              <p style="margin:0 0 16px 0;font-size:16px;line-height:1.7;color:#e5e7eb;">
                <strong style="color:#ffffff;">Coda</strong> — the social home for dancers and cheerleaders — is officially live. Plus, the <strong style="color:#ffffff;">Studio Center</strong> for directors, coaches, and studio owners is open.
              </p>
              <p style="margin:0 0 0 0;font-size:16px;line-height:1.7;color:#e5e7eb;">
                And since we want every member to experience it on us, we added <strong style="color:#FBBF24;">a free credit to your account</strong> — good for one full analysis. Use it however you want.
              </p>
            </td>
          </tr>

          <!-- CODA FEATURES -->
          <tr>
            <td style="padding:28px 40px 8px 40px;">
              <h2 style="margin:0 0 14px 0;font-size:20px;font-weight:700;color:#ffffff;">What's new in Coda</h2>
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                <tr>
                  <td style="padding:12px 0;border-bottom:1px solid rgba(255,255,255,0.08);vertical-align:top;width:48px;">
                    <span style="display:inline-block;width:32px;height:32px;border-radius:10px;background:linear-gradient(135deg,#EC4899,#F97316,#FBBF24);line-height:32px;text-align:center;font-size:16px;">🏆</span>
                  </td>
                  <td style="padding:12px 0 12px 14px;border-bottom:1px solid rgba(255,255,255,0.08);vertical-align:top;">
                    <div style="font-weight:700;color:#ffffff;font-size:15px;margin-bottom:3px;">Trophy Wall</div>
                    <div style="color:#d1d5db;font-size:14px;line-height:1.5;">Every Gold, High Gold, Platinum, and Diamond you earn becomes a collectible trophy on your profile.</div>
                  </td>
                </tr>
                <tr>
                  <td style="padding:12px 0;border-bottom:1px solid rgba(255,255,255,0.08);vertical-align:top;">
                    <span style="display:inline-block;width:32px;height:32px;border-radius:10px;background:linear-gradient(135deg,#C4B5FD,#67E8F9,#F0ABFC);line-height:32px;text-align:center;font-size:16px;">✨</span>
                  </td>
                  <td style="padding:12px 0 12px 14px;border-bottom:1px solid rgba(255,255,255,0.08);vertical-align:top;">
                    <div style="font-weight:700;color:#ffffff;font-size:15px;margin-bottom:3px;">Auras — not photos</div>
                    <div style="color:#d1d5db;font-size:14px;line-height:1.5;">Every profile is represented by a gradient aura and glyph. No dancer photos anywhere. Identity is safer and the feed is gorgeous.</div>
                  </td>
                </tr>
                <tr>
                  <td style="padding:12px 0;border-bottom:1px solid rgba(255,255,255,0.08);vertical-align:top;">
                    <span style="display:inline-block;width:32px;height:32px;border-radius:10px;background:linear-gradient(135deg,#A855F7,#EC4899);line-height:32px;text-align:center;font-size:16px;">💬</span>
                  </td>
                  <td style="padding:12px 0 12px 14px;border-bottom:1px solid rgba(255,255,255,0.08);vertical-align:top;">
                    <div style="font-weight:700;color:#ffffff;font-size:15px;margin-bottom:3px;">Direct messages + Dance Bonds</div>
                    <div style="color:#d1d5db;font-size:14px;line-height:1.5;">Safe messaging with built-in safeguards, plus emoji bonds for studios, teammates, and rivals.</div>
                  </td>
                </tr>
                <tr>
                  <td style="padding:12px 0;border-bottom:1px solid rgba(255,255,255,0.08);vertical-align:top;">
                    <span style="display:inline-block;width:32px;height:32px;border-radius:10px;background:linear-gradient(135deg,#FCD34D,#F59E0B);line-height:32px;text-align:center;font-size:16px;">🎯</span>
                  </td>
                  <td style="padding:12px 0 12px 14px;border-bottom:1px solid rgba(255,255,255,0.08);vertical-align:top;">
                    <div style="font-weight:700;color:#ffffff;font-size:15px;margin-bottom:3px;">Fair feed</div>
                    <div style="color:#d1d5db;font-size:14px;line-height:1.5;">Everyone gets reach. No pay-to-win ranking — small studios show up next to the big ones.</div>
                  </td>
                </tr>
                <tr>
                  <td style="padding:12px 0;vertical-align:top;">
                    <span style="display:inline-block;width:32px;height:32px;border-radius:10px;background:linear-gradient(135deg,#9333EA,#DB2777,#F472B6);line-height:32px;text-align:center;font-size:16px;">🏢</span>
                  </td>
                  <td style="padding:12px 0 12px 14px;vertical-align:top;">
                    <div style="font-weight:700;color:#ffffff;font-size:15px;margin-bottom:3px;">Studio Center</div>
                    <div style="color:#d1d5db;font-size:14px;line-height:1.5;">Shared credit pool, music-collision protection, competition schedule builder, and team dashboards — built for directors and choreographers.</div>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- CREDIT CALLOUT -->
          <tr>
            <td style="padding:24px 40px 8px 40px;">
              <div style="padding:20px;border-radius:16px;background:linear-gradient(135deg,rgba(236,72,153,0.14),rgba(249,115,22,0.12),rgba(251,191,36,0.14));border:1px solid rgba(251,191,36,0.28);">
                <div style="font-size:12px;font-weight:800;letter-spacing:1.5px;text-transform:uppercase;color:#FBBF24;margin-bottom:6px;">Thanks for being early</div>
                <div style="font-size:17px;font-weight:700;color:#ffffff;line-height:1.5;">+1 free credit is on your account right now.</div>
                <div style="font-size:14px;color:#d1d5db;margin-top:6px;line-height:1.5;">No code, no catch. Use it on a new routine, or burn it just to see your first Coda trophy land on your wall.</div>
              </div>
            </td>
          </tr>

          <!-- CTAs -->
          <tr>
            <td style="padding:28px 40px 8px 40px;text-align:center;">
              <a href="https://routinex.org/coda" style="display:inline-block;padding:16px 32px;border-radius:14px;background:linear-gradient(135deg,#EC4899,#F97316,#FBBF24);color:#0a0118;text-decoration:none;font-weight:800;font-size:15px;letter-spacing:0.2px;box-shadow:0 16px 40px -12px rgba(236,72,153,0.5);margin:4px;">Open Coda →</a>
              <a href="https://routinex.org/upload" style="display:inline-block;padding:16px 28px;border-radius:14px;background:rgba(255,255,255,0.06);color:#ffffff;text-decoration:none;font-weight:700;font-size:15px;letter-spacing:0.2px;border:1px solid rgba(255,255,255,0.12);margin:4px;">Use my free credit</a>
            </td>
          </tr>

          <!-- SIGNOFF -->
          <tr>
            <td style="padding:24px 40px 40px 40px;">
              <p style="margin:0 0 12px 0;font-size:15px;line-height:1.7;color:#d1d5db;">
                Questions? <strong style="color:#F472B6;">Bayda</strong>, our AI assistant, lives in the bottom-right on every page and can walk you through Coda and the Studio Center.
              </p>
              <p style="margin:16px 0 0 0;font-size:16px;line-height:1.7;color:#ffffff;font-weight:700;">— The RoutineX Team</p>
            </td>
          </tr>
        </table>

        <!-- FOOTER -->
        <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;margin-top:20px;">
          <tr>
            <td style="padding:16px 40px;text-align:center;color:#6b7280;font-size:12px;line-height:1.6;">
              RoutineX · AI scoring + Coda for dancers and cheerleaders<br />
              <a href="https://routinex.org" style="color:#9ca3af;text-decoration:none;">routinex.org</a>
              &nbsp;·&nbsp;
              <a href="https://routinex.org/coda" style="color:#9ca3af;text-decoration:none;">Coda</a>
              &nbsp;·&nbsp;
              <a href="https://routinex.org/dashboard" style="color:#9ca3af;text-decoration:none;">Dashboard</a>
            </td>
          </tr>
        </table>

      </td>
    </tr>
  </table>
</body>
</html>`;

  await sendCustomerEmail(customerEmail, subject, html, {
    useFounderFrom: true,
  });
}

// ---------------------------------------------------------------------------
// Coda welcome email — fires ~1 hour after a new user signs up
// ---------------------------------------------------------------------------

/**
 * Coda welcome email — the dedicated second-touch email for brand-new accounts
 * created AFTER Coda launched. Different from sendWelcomeEmail (which fires on
 * first purchase).
 *
 * Intent: bring a fresh sign-up into the community side of the product ~1 hour
 * after signup, once the cold-email rush is past and they're in "what is this
 * actually for" mode. This is the moment to point at Coda specifically.
 *
 * Idempotency is the caller's job (a `welcome_grants`-style audit row works
 * well, or a scheduled cron that picks users whose created_at is ~1hr old and
 * whose welcome_sent flag is false).
 */
export async function sendCodaWelcomeEmail(
  customerEmail: string,
  firstName: string | null,
) {
  const firstNameClean =
    firstName && firstName.trim().length > 0 ? firstName.split(" ")[0] : null;
  const greeting = firstNameClean ? `Welcome in, ${firstNameClean}.` : "Welcome in.";

  const subject = firstNameClean
    ? `${firstNameClean}, your Coda profile is waiting`
    : "Your Coda profile is waiting";

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Welcome to Coda</title>
</head>
<body style="margin:0;padding:0;background:#09090B;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#f3f4f6;">
  <div style="display:none;max-height:0;overflow:hidden;">Your Coda profile is ready. Here's how to claim your aura, post your first routine, and find your community.</div>

  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#09090B;padding:24px 0;">
    <tr>
      <td align="center">

        <!-- HERO -->
        <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:linear-gradient(135deg,#1a0b2e 0%,#2d0b3e 50%,#0a0118 100%);border-radius:24px;overflow:hidden;box-shadow:0 30px 60px -20px rgba(0,0,0,0.6);border:1px solid rgba(255,255,255,0.06);">
          <tr>
            <td style="padding:48px 40px 24px 40px;text-align:center;background:linear-gradient(135deg,rgba(168,85,247,0.15),rgba(236,72,153,0.15),rgba(251,191,36,0.15));">
              <div style="display:inline-block;width:72px;height:72px;border-radius:20px;background:linear-gradient(135deg,#EC4899,#F97316,#FBBF24);box-shadow:0 12px 40px -8px rgba(236,72,153,0.6);line-height:72px;text-align:center;font-size:40px;font-weight:800;color:#0a0118;letter-spacing:-2px;">X</div>
              <h1 style="margin:24px 0 8px 0;font-size:30px;font-weight:800;letter-spacing:-0.5px;background:linear-gradient(to right,#C084FC,#F472B6,#FBBF24);-webkit-background-clip:text;-webkit-text-fill-color:transparent;background-clip:text;color:#F472B6;">${greeting}</h1>
              <p style="margin:0;font-size:16px;color:#d1d5db;">You're in Coda — the social home for dancers and cheerleaders.</p>
            </td>
          </tr>

          <!-- INTRO -->
          <tr>
            <td style="padding:32px 40px 8px 40px;">
              <p style="margin:0 0 16px 0;font-size:16px;line-height:1.7;color:#e5e7eb;">
                Coda is where routine scores become trophies, where studios build their community, and where dancers and cheerleaders follow each other through an entire season.
              </p>
              <p style="margin:0 0 16px 0;font-size:16px;line-height:1.7;color:#e5e7eb;">
                No photos of dancers — anywhere. Identity lives in auras, glyphs, and score iconography. It's safer, it's fair, and it's the prettiest feed in the space.
              </p>
            </td>
          </tr>

          <!-- 3-STEP KICKSTART -->
          <tr>
            <td style="padding:24px 40px 8px 40px;">
              <h2 style="margin:0 0 14px 0;font-size:20px;font-weight:700;color:#ffffff;">Three moves for your first day</h2>
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                <tr>
                  <td style="padding:14px 0;vertical-align:top;width:44px;">
                    <span style="display:inline-block;width:32px;height:32px;border-radius:50%;background:linear-gradient(135deg,#EC4899,#F97316);line-height:32px;text-align:center;font-weight:800;color:#0a0118;font-size:15px;">1</span>
                  </td>
                  <td style="padding:14px 0 14px 14px;vertical-align:top;">
                    <div style="font-weight:700;color:#ffffff;font-size:15px;margin-bottom:3px;">Pick your aura</div>
                    <div style="color:#d1d5db;font-size:14px;line-height:1.55;">Your gradient + glyph is your identity on Coda. Two taps and you're done.</div>
                  </td>
                </tr>
                <tr>
                  <td style="padding:14px 0;vertical-align:top;">
                    <span style="display:inline-block;width:32px;height:32px;border-radius:50%;background:linear-gradient(135deg,#A855F7,#EC4899);line-height:32px;text-align:center;font-weight:800;color:#0a0118;font-size:15px;">2</span>
                  </td>
                  <td style="padding:14px 0 14px 14px;vertical-align:top;">
                    <div style="font-weight:700;color:#ffffff;font-size:15px;margin-bottom:3px;">Run your first analysis</div>
                    <div style="color:#d1d5db;font-size:14px;line-height:1.55;">Upload any routine — comp footage, practice, doesn't matter. Your score becomes your first trophy and lands on your Trophy Wall.</div>
                  </td>
                </tr>
                <tr>
                  <td style="padding:14px 0;vertical-align:top;">
                    <span style="display:inline-block;width:32px;height:32px;border-radius:50%;background:linear-gradient(135deg,#FBBF24,#F59E0B);line-height:32px;text-align:center;font-weight:800;color:#0a0118;font-size:15px;">3</span>
                  </td>
                  <td style="padding:14px 0 14px 14px;vertical-align:top;">
                    <div style="font-weight:700;color:#ffffff;font-size:15px;margin-bottom:3px;">Follow a few people</div>
                    <div style="color:#d1d5db;font-size:14px;line-height:1.55;">Studios, teammates, dancers whose style you love. Coda's feed is fair — everyone gets reach, so even small accounts show up.</div>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- VALUE LOOP -->
          <tr>
            <td style="padding:24px 40px 8px 40px;">
              <div style="padding:20px;border-radius:16px;background:linear-gradient(135deg,rgba(168,85,247,0.12),rgba(236,72,153,0.10),rgba(251,191,36,0.12));border:1px solid rgba(255,255,255,0.08);">
                <div style="font-size:12px;font-weight:800;letter-spacing:1.5px;text-transform:uppercase;color:#C084FC;margin-bottom:6px;">How Coda feels different</div>
                <div style="font-size:15px;color:#e5e7eb;line-height:1.6;">
                  Every score you earn becomes a collectible trophy. Your followers see your wins. You can run a whole season on Coda — comp lineups, Dance Bonds with teammates, safe DMs, and a feed that actually celebrates you.
                </div>
              </div>
            </td>
          </tr>

          <!-- CTA -->
          <tr>
            <td style="padding:28px 40px 8px 40px;text-align:center;">
              <a href="https://routinex.org/coda" style="display:inline-block;padding:16px 34px;border-radius:14px;background:linear-gradient(135deg,#EC4899,#F97316,#FBBF24);color:#0a0118;text-decoration:none;font-weight:800;font-size:15px;letter-spacing:0.2px;box-shadow:0 16px 40px -12px rgba(236,72,153,0.5);margin:4px;">Open Coda →</a>
              <a href="https://routinex.org/upload" style="display:inline-block;padding:16px 28px;border-radius:14px;background:rgba(255,255,255,0.06);color:#ffffff;text-decoration:none;font-weight:700;font-size:15px;letter-spacing:0.2px;border:1px solid rgba(255,255,255,0.12);margin:4px;">Run first analysis</a>
            </td>
          </tr>

          <!-- SIGNOFF -->
          <tr>
            <td style="padding:24px 40px 40px 40px;">
              <p style="margin:0 0 12px 0;font-size:15px;line-height:1.7;color:#d1d5db;">
                Stuck anywhere? Tap <strong style="color:#F472B6;">Bayda</strong> — the AI assistant in the bottom-right corner. She can walk you through Coda.
              </p>
              <p style="margin:16px 0 0 0;font-size:16px;line-height:1.7;color:#ffffff;font-weight:700;">— The RoutineX Team</p>
            </td>
          </tr>
        </table>

        <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;margin-top:20px;">
          <tr>
            <td style="padding:16px 40px;text-align:center;color:#6b7280;font-size:12px;line-height:1.6;">
              RoutineX · AI scoring + Coda for dancers and cheerleaders<br />
              <a href="https://routinex.org" style="color:#9ca3af;text-decoration:none;">routinex.org</a>
              &nbsp;·&nbsp;
              <a href="https://routinex.org/coda" style="color:#9ca3af;text-decoration:none;">Coda</a>
            </td>
          </tr>
        </table>

      </td>
    </tr>
  </table>
</body>
</html>`;

  await sendCustomerEmail(customerEmail, subject, html, {
    useFounderFrom: true,
  });
}

// ---------------------------------------------------------------------------
// Profile-completion nudge — fires 24h in if user hasn't finished onboarding
// ---------------------------------------------------------------------------

/**
 * Profile-completion nudge — fires 24h after signup for users who haven't
 * completed the key profile moves (handle, bio, aura, first analysis).
 *
 * The caller should only call this if the user has at least one checklist
 * item OPEN. We don't want to nag completers.
 */
export async function sendProfileCompletionNudge(
  customerEmail: string,
  firstName: string | null,
  missing: {
    needsHandle: boolean;
    needsBio: boolean;
    needsAura: boolean;
    needsAnalysis: boolean;
  },
) {
  const firstNameClean =
    firstName && firstName.trim().length > 0 ? firstName.split(" ")[0] : null;

  const items: Array<{ label: string; detail: string; cta: string; href: string }> = [];
  if (missing.needsHandle) {
    items.push({
      label: "Claim your @handle",
      detail: "Your handle is how other dancers and studios tag you on Coda.",
      cta: "Set handle",
      href: "https://routinex.org/settings/profile",
    });
  }
  if (missing.needsAura) {
    items.push({
      label: "Pick your aura",
      detail: "Two taps. Your gradient + glyph = your identity on Coda.",
      cta: "Choose aura",
      href: "https://routinex.org/settings/profile",
    });
  }
  if (missing.needsBio) {
    items.push({
      label: "Add a short bio",
      detail: "One line — where you train, what style, who you root for. 280 chars max.",
      cta: "Write bio",
      href: "https://routinex.org/settings/profile",
    });
  }
  if (missing.needsAnalysis) {
    items.push({
      label: "Run your first analysis",
      detail: "Upload any routine and watch your first trophy land on your wall.",
      cta: "Upload",
      href: "https://routinex.org/upload",
    });
  }

  if (items.length === 0) return; // nothing to nudge

  const itemsHtml = items
    .map(
      (it, i) => `
    <tr>
      <td style="padding:14px 0;vertical-align:top;width:44px;">
        <span style="display:inline-block;width:32px;height:32px;border-radius:50%;background:linear-gradient(135deg,#EC4899,#F97316,#FBBF24);line-height:32px;text-align:center;font-weight:800;color:#0a0118;font-size:15px;">${i + 1}</span>
      </td>
      <td style="padding:14px 0 14px 14px;vertical-align:top;">
        <div style="font-weight:700;color:#ffffff;font-size:15px;margin-bottom:3px;">${it.label}</div>
        <div style="color:#d1d5db;font-size:14px;line-height:1.55;margin-bottom:8px;">${it.detail}</div>
        <a href="${it.href}" style="display:inline-block;padding:8px 14px;border-radius:10px;background:rgba(255,255,255,0.06);border:1px solid rgba(255,255,255,0.14);color:#F472B6;text-decoration:none;font-weight:700;font-size:13px;">${it.cta} →</a>
      </td>
    </tr>`,
    )
    .join("");

  const subject = firstNameClean
    ? `${firstNameClean}, finish setting up your Coda profile`
    : "Finish setting up your Coda profile";

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Finish your Coda profile</title>
</head>
<body style="margin:0;padding:0;background:#09090B;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#f3f4f6;">
  <div style="display:none;max-height:0;overflow:hidden;">A few steps left to finish your Coda profile.</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#09090B;padding:24px 0;">
    <tr>
      <td align="center">
        <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:linear-gradient(135deg,#1a0b2e 0%,#2d0b3e 50%,#0a0118 100%);border-radius:24px;overflow:hidden;box-shadow:0 30px 60px -20px rgba(0,0,0,0.6);border:1px solid rgba(255,255,255,0.06);">
          <tr>
            <td style="padding:44px 40px 20px 40px;text-align:center;background:linear-gradient(135deg,rgba(168,85,247,0.15),rgba(236,72,153,0.15),rgba(251,191,36,0.15));">
              <div style="display:inline-block;width:64px;height:64px;border-radius:18px;background:linear-gradient(135deg,#EC4899,#F97316,#FBBF24);box-shadow:0 10px 32px -8px rgba(236,72,153,0.6);line-height:64px;text-align:center;font-size:34px;font-weight:800;color:#0a0118;letter-spacing:-2px;">X</div>
              <h1 style="margin:20px 0 6px 0;font-size:26px;font-weight:800;letter-spacing:-0.5px;color:#ffffff;">${firstNameClean ? `${firstNameClean}, ` : ""}a few moves left</h1>
              <p style="margin:0;font-size:15px;color:#d1d5db;">Finish your profile so the community can find you.</p>
            </td>
          </tr>
          <tr>
            <td style="padding:28px 40px 8px 40px;">
              <p style="margin:0 0 12px 0;font-size:16px;line-height:1.7;color:#e5e7eb;">
                Your Coda profile is almost there. Finishing these moves gets you a searchable presence, a Trophy Wall, and a better feed.
              </p>
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0">${itemsHtml}</table>
            </td>
          </tr>
          <tr>
            <td style="padding:24px 40px;text-align:center;">
              <a href="https://routinex.org/coda" style="display:inline-block;padding:16px 32px;border-radius:14px;background:linear-gradient(135deg,#EC4899,#F97316,#FBBF24);color:#0a0118;text-decoration:none;font-weight:800;font-size:15px;letter-spacing:0.2px;box-shadow:0 16px 40px -12px rgba(236,72,153,0.5);">Finish on Coda →</a>
            </td>
          </tr>
          <tr>
            <td style="padding:8px 40px 40px 40px;">
              <p style="margin:16px 0 0 0;font-size:16px;line-height:1.7;color:#ffffff;font-weight:700;">— The RoutineX Team</p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  await sendCustomerEmail(customerEmail, subject, html, {
    useFounderFrom: true,
  });
}

// cache bust Sun Mar 22 14:29:05 PDT 2026

// ─────────────────────────────────────────────────────────────────────────
// Referral program — user-to-user
// ─────────────────────────────────────────────────────────────────────────
import type { SupabaseClient as _SB } from "@supabase/supabase-js";

/**
 * Send "Your friend joined RoutineX!" email to the referrer when a referred
 * user makes their first paid routine. Fire-and-forget — we never block the
 * webhook on email delivery.
 *
 * Looks up the referrer's email via auth.admin. Silently no-ops if email
 * cannot be resolved.
 */
export async function notifyReferralSuccess(
  service: _SB,
  referrerUserId: string
) {
  try {
    const { data, error } = await service.auth.admin.getUserById(referrerUserId);
    if (error || !data?.user?.email) {
      console.warn(
        "notifyReferralSuccess: could not resolve referrer email",
        referrerUserId,
        error?.message
      );
      return;
    }
    const email = data.user.email;

    const subject = "A friend joined RoutineX — you both earned a credit";
    const html = `<!DOCTYPE html>
<html>
<body style="margin:0;padding:0;background:#09090B;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#f3f4f6;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#09090B;padding:40px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background:rgba(255,255,255,0.03);border:1px solid rgba(255,255,255,0.08);border-radius:18px;overflow:hidden;">
          <tr>
            <td style="padding:32px 28px 8px 28px;">
              <div style="font-size:12px;letter-spacing:0.16em;text-transform:uppercase;color:#9ca3af;">Referral credited</div>
              <h1 style="margin:10px 0 0 0;font-size:28px;line-height:1.15;font-weight:900;letter-spacing:-0.01em;background:linear-gradient(135deg,#EC4899,#F97316,#FBBF24);-webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent;">
                A friend just joined RoutineX.
              </h1>
            </td>
          </tr>
          <tr>
            <td style="padding:16px 28px 0 28px;color:#d1d5db;font-size:15px;line-height:1.6;">
              Someone signed up with your link and grabbed their first routine.
              We dropped a <strong style="color:#fff;">free credit</strong> into both of your accounts — theirs to get started, yours as a thank-you for bringing them in.
            </td>
          </tr>
          <tr>
            <td style="padding:24px 28px;">
              <a href="https://routinex.org/referrals" style="display:inline-block;padding:14px 22px;border-radius:12px;background:linear-gradient(135deg,#EC4899,#F97316,#FBBF24);color:#0a0118;font-weight:800;text-decoration:none;font-size:15px;">
                See my invites
              </a>
            </td>
          </tr>
          <tr>
            <td style="padding:0 28px 28px 28px;color:#9ca3af;font-size:13px;line-height:1.55;">
              Share your link with more dance or cheer friends — up to 10 free credits a month. No photos of dancers, ever.
            </td>
          </tr>
        </table>
        <div style="margin-top:18px;color:#6b7280;font-size:12px;">RoutineX · routinex.org</div>
      </td>
    </tr>
  </table>
</body>
</html>`;

    await sendCustomerEmail(email, subject, html, { useFounderFrom: true });
  } catch (err) {
    console.error("notifyReferralSuccess failed:", err);
  }
}

// ---------------------------------------------------------------------------
// Retention emails — the come-back loop
// ---------------------------------------------------------------------------

interface ReportReadyPayload {
  analysisId: string;
  dancerName: string | null;
  routineName: string;
  style: string | null;
  totalScore: number;
  awardLevel: string;
  nextFocus?: string | null;
  /** Free sample report (first run on a new account, not yet unlocked). */
  isSample?: boolean;
  noteCount?: number;
  fixCount?: number;
  progression?: {
    totalDelta: number;
    baselineScore: number;
    submissionNumber: number;
    isPersonalBest: boolean;
  } | null;
}

const AWARD_COLORS: Record<string, string> = {
  Gold: "#ca8a04",
  "High Gold": "#eab308",
  Platinum: "#a855f7",
  Diamond: "#f59e0b",
};

/**
 * Sent to the CUSTOMER the moment their analysis is ready.
 * This is the single highest-leverage retention email in the product: it is
 * the payoff moment, and until Aug 2026 only the admin ever received it.
 */
export async function sendReportReadyEmail(
  customerEmail: string,
  p: ReportReadyPayload
) {
  const who = p.dancerName ? `${p.dancerName}'s` : "Your dancer's";
  const awardColor = AWARD_COLORS[p.awardLevel] || "#a855f7";
  const reportUrl = `https://routinex.org/analysis/${p.analysisId}`;

  const deltaChip = p.progression
    ? p.progression.totalDelta > 0
      ? `<span style="display:inline-block;background:rgba(16,185,129,0.15);border:1px solid rgba(16,185,129,0.4);color:#34d399;font-size:13px;font-weight:700;padding:4px 12px;border-radius:999px;">▲ +${p.progression.totalDelta} since last time</span>`
      : p.progression.totalDelta === 0
        ? `<span style="display:inline-block;background:rgba(161,161,170,0.12);border:1px solid rgba(161,161,170,0.35);color:#a1a1aa;font-size:13px;font-weight:700;padding:4px 12px;border-radius:999px;">Held steady vs last time</span>`
        : `<span style="display:inline-block;background:rgba(245,158,11,0.12);border:1px solid rgba(245,158,11,0.4);color:#fbbf24;font-size:13px;font-weight:700;padding:4px 12px;border-radius:999px;">${p.progression.totalDelta} vs last time — the report shows exactly why</span>`
    : "";

  const pbChip = p.progression?.isPersonalBest
    ? `<span style="display:inline-block;background:linear-gradient(90deg,#9333EA,#EC4899,#F59E0B);color:#ffffff;font-size:13px;font-weight:700;padding:4px 12px;border-radius:999px;margin-left:6px;">★ Personal Best</span>`
    : "";

  const subject = p.progression?.isPersonalBest
    ? `${who} new personal best: ${p.totalScore}/300 — ${p.awardLevel}`
    : `${who} score is in: ${p.totalScore}/300 — ${p.awardLevel}`;

  if (p.isSample) {
    await sendCustomerEmail(customerEmail, subject, sampleReportEmailHtml(p, who, awardColor, reportUrl), {
      useFounderFrom: true,
    });
    return;
  }

  const html = `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8" /><meta name="viewport" content="width=device-width, initial-scale=1" /><title>Your RoutineX report is ready</title></head>
<body style="margin:0;padding:0;background:#09090B;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#f3f4f6;">
  <div style="display:none;max-height:0;overflow:hidden;">${who} full judge sheet for "${p.routineName}" is ready to open.</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#09090B;padding:24px 12px;">
    <tr><td align="center">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#18181B;border-radius:20px;overflow:hidden;border:1px solid rgba(255,255,255,0.08);">
        <tr><td style="height:5px;background:linear-gradient(90deg,#9333EA,#EC4899,#F59E0B);line-height:5px;font-size:0;">&nbsp;</td></tr>
        <tr><td style="padding:34px 34px 6px 34px;">
          <div style="font-size:12px;font-weight:600;letter-spacing:1.5px;text-transform:uppercase;color:#C084FC;">RoutineX &middot; Report Ready</div>
          <h1 style="margin:12px 0 0 0;font-family:Georgia,'Times New Roman',serif;font-weight:800;font-size:28px;line-height:1.2;color:#FFFFFF;">The judges are done with &ldquo;${p.routineName}&rdquo;.</h1>
        </td></tr>
        <tr><td align="center" style="padding:26px 34px 4px 34px;">
          <div style="font-size:56px;font-weight:800;color:#FFFFFF;line-height:1;">${p.totalScore}<span style="font-size:22px;color:#71717A;font-weight:600;">/300</span></div>
          <div style="margin-top:8px;font-size:18px;font-weight:800;color:${awardColor};text-transform:uppercase;letter-spacing:2px;">${p.awardLevel}</div>
          <div style="margin-top:14px;">${deltaChip}${pbChip}</div>
        </td></tr>
        ${p.nextFocus ? `<tr><td style="padding:22px 34px 0 34px;">
          <div style="background:rgba(147,51,234,0.10);border:1px solid rgba(147,51,234,0.3);border-radius:12px;padding:16px 18px;">
            <div style="font-size:11px;font-weight:700;letter-spacing:1.5px;text-transform:uppercase;color:#C084FC;margin-bottom:6px;">The one thing to work on next</div>
            <div style="font-size:15px;line-height:1.55;color:#E4E4E7;">${p.nextFocus}</div>
          </div>
        </td></tr>` : ""}
        <tr><td align="center" style="padding:28px 34px 6px 34px;">
          <a href="${reportUrl}" style="display:inline-block;background:linear-gradient(135deg,#9333EA,#EC4899,#F59E0B);color:#FFFFFF;font-size:16px;font-weight:700;text-decoration:none;padding:15px 40px;border-radius:999px;">Open the Full Judge Sheet &rarr;</a>
        </td></tr>
        <tr><td style="padding:20px 34px 30px 34px;font-size:13px;line-height:1.6;color:#71717A;" align="center">
          Timestamped notes, all three judges, and${p.progression ? " what changed since last submission" : " a prioritized improvement plan"} are inside.
        </td></tr>
        <tr><td style="padding:0 34px 26px 34px;font-size:12px;color:#52525B;" align="center">RoutineX &middot; routinex.org &middot; AI practice feedback for dance and cheer<br />AI practice score, not an official competition score.</td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;

  await sendCustomerEmail(customerEmail, subject, html, { useFounderFrom: true });
}

/**
 * The product and price list — ONE copy, used by every welcome email so the
 * site, the app and the inbox always say the same thing. If a price changes,
 * change it here, in src/app/api/checkout/route.ts, in src/lib/iap-products.ts
 * and in the Bayda prompt.
 */
const PRICE_ROWS: Array<[string, string, string]> = [
  ["Your first routine", "Free", "A sample report: the score, all three judges, every circled moment, one note in full."],
  ["One full report", "$1.99", "Every note, the ranked fixes, a drill for each, the PDF. Also unlocks your sample."],
  ["Season Member", "$4.99 / month", "4 full reports every month, practice plans and the Season Tracker. Cancel any time."],
  ["Competition Pack", "$9.99", "5 full reports. No subscription. They never expire."],
  ["Spotlight", "$14.99", "One dancer, in depth: the correction drawn on her own frames, drills and a four-week plan."],
];
const PRICE_TABLE_HTML = `<table role="presentation" width="100%" cellpadding="0" cellspacing="0">${PRICE_ROWS.map(
  ([name, price, body]) => `<tr>
              <td valign="top" style="padding:11px 12px 11px 0;border-bottom:1px solid rgba(255,255,255,0.07);">
                <div style="font-size:15px;font-weight:700;color:#FFFFFF;">${name}</div>
                <div style="margin-top:3px;font-size:13px;line-height:1.5;color:#A1A1AA;">${body}</div>
              </td>
              <td valign="top" align="right" style="padding:11px 0;border-bottom:1px solid rgba(255,255,255,0.07);font-size:15px;font-weight:800;color:#FBBF24;white-space:nowrap;">${price}</td>
            </tr>`
).join("")}</table>`;

/**
 * The free sample report email. Same payoff as the paid one — the score is in
 * the subject line — and one job after that: get them back to the report
 * while the frames are still there (they are deleted within 24 hours).
 * It never reveals a fix; the fixes are what unlocking is for.
 */
function sampleReportEmailHtml(
  p: ReportReadyPayload,
  who: string,
  awardColor: string,
  reportUrl: string
): string {
  const routine = escapeHtml(p.routineName);
  const notes = p.noteCount && p.noteCount > 1 ? p.noteCount : null;
  const fixes = p.fixCount && p.fixCount > 0 ? p.fixCount : null;
  const row = (label: string, value: string, locked: boolean) => `<tr>
              <td style="padding:10px 0;border-bottom:1px solid rgba(255,255,255,0.06);font-size:14px;color:#E4E4E7;">${label}</td>
              <td align="right" style="padding:10px 0;border-bottom:1px solid rgba(255,255,255,0.06);font-size:13px;font-weight:700;color:${locked ? "#FBBF24" : "#34d399"};white-space:nowrap;">${value}</td>
            </tr>`;
  return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8" /><meta name="viewport" content="width=device-width, initial-scale=1" /><title>Your RoutineX sample report is ready</title></head>
<body style="margin:0;padding:0;background:#09090B;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#f3f4f6;">
  <div style="display:none;max-height:0;overflow:hidden;">${who} score for "${routine}" is in. Open the sample report to see the judge sheet.</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#09090B;padding:24px 12px;">
    <tr><td align="center">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#18181B;border-radius:20px;overflow:hidden;border:1px solid rgba(255,255,255,0.08);">
        <tr><td style="height:5px;background:linear-gradient(90deg,#9333EA,#EC4899,#F59E0B);line-height:5px;font-size:0;">&nbsp;</td></tr>
        <tr><td style="padding:34px 34px 6px 34px;">
          <div style="font-size:12px;font-weight:600;letter-spacing:1.5px;text-transform:uppercase;color:#C084FC;">RoutineX &middot; Free Sample Report</div>
          <h1 style="margin:12px 0 0 0;font-family:Georgia,'Times New Roman',serif;font-weight:800;font-size:28px;line-height:1.2;color:#FFFFFF;">The judges are done with &ldquo;${routine}&rdquo;.</h1>
        </td></tr>
        <tr><td align="center" style="padding:26px 34px 4px 34px;">
          <div style="font-size:56px;font-weight:800;color:#FFFFFF;line-height:1;">${p.totalScore}<span style="font-size:22px;color:#71717A;font-weight:600;">/300</span></div>
          <div style="margin-top:8px;font-size:18px;font-weight:800;color:${awardColor};text-transform:uppercase;letter-spacing:2px;">${p.awardLevel}</div>
        </td></tr>
        <tr><td style="padding:24px 34px 0 34px;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
            ${row("Score and award level", "In your sample", false)}
            ${row("All three judges, category by category", "In your sample", false)}
            ${row("Your first timestamped note, on the frame", "In your sample", false)}
            ${row(`${notes ? `${notes - 1} more timestamped notes` : "Every other timestamped note"}, circled on the frame`, "Unlock", true)}
            ${row(`${fixes ? `${fixes} fixes` : "The fixes"}, ranked by how many points they are worth`, "Unlock", true)}
            ${row("Written feedback for all four categories", "Unlock", true)}
          </table>
        </td></tr>
        <tr><td align="center" style="padding:28px 34px 6px 34px;">
          <a href="${reportUrl}" style="display:inline-block;background:linear-gradient(135deg,#9333EA,#EC4899,#F59E0B);color:#FFFFFF;font-size:16px;font-weight:700;text-decoration:none;padding:15px 40px;border-radius:999px;">Open Your Sample Report &rarr;</a>
        </td></tr>
        <tr><td style="padding:18px 34px 8px 34px;font-size:14px;line-height:1.65;color:#A1A1AA;" align="center">
          The full report unlocks from $1.99. Open it today &mdash; the frames from your video are deleted within 24 hours for privacy, and the circled moments go with them.
        </td></tr>
        <tr><td style="padding:8px 34px 28px 34px;font-size:13px;line-height:1.6;color:#71717A;" align="center">
          Questions? Reply to this email. It comes to me.<br />Shaun, Founder
        </td></tr>
        <tr><td style="padding:0 34px 26px 34px;font-size:12px;color:#52525B;" align="center">RoutineX &middot; routinex.org &middot; AI practice feedback for dance and cheer<br />AI practice score, not an official competition score.</td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

/**
 * Signup welcome — sent once, the moment a new account gets its free sample
 * credit. One job: get the first routine uploaded. Question, answer, three
 * exact steps, what comes back, what it costs after. No offer, no upsell —
 * the ask comes later, on the report itself.
 */
export async function sendSampleWelcomeEmail(
  customerEmail: string,
  firstName: string | null
): Promise<boolean> {
  const first = firstName && firstName.trim() ? firstName.trim().split(" ")[0] : null;
  const safeFirst = first ? escapeHtml(first) : null;
  const subject = first
    ? `${first}, your first routine is free — here's how`
    : "Your first routine is free — here's how";
  const step = (n: number, title: string, body: string) => `<tr>
            <td valign="top" style="padding:12px 14px 12px 0;width:36px;">
              <div style="width:34px;height:34px;border-radius:17px;background:linear-gradient(135deg,#9333EA,#EC4899,#F59E0B);color:#FFFFFF;font-size:15px;font-weight:800;line-height:34px;text-align:center;">${n}</div>
            </td>
            <td valign="top" style="padding:12px 0;">
              <div style="font-size:16px;font-weight:700;color:#FFFFFF;">${title}</div>
              <div style="margin-top:4px;font-size:14px;line-height:1.6;color:#A1A1AA;">${body}</div>
            </td>
          </tr>`;
  const qa = (q: string, a: string) => `<div style="margin:0 0 14px 0;">
            <div style="font-size:14px;font-weight:700;color:#FFFFFF;">${q}</div>
            <div style="margin-top:3px;font-size:14px;line-height:1.6;color:#A1A1AA;">${a}</div>
          </div>`;
  const html = `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8" /><meta name="viewport" content="width=device-width, initial-scale=1" /><title>Welcome to RoutineX</title></head>
<body style="margin:0;padding:0;background:#09090B;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#f3f4f6;">
  <div style="display:none;max-height:0;overflow:hidden;">Three steps, about two minutes, and you'll know what's costing your dancer points.</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#09090B;padding:24px 12px;">
    <tr><td align="center">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#18181B;border-radius:20px;overflow:hidden;border:1px solid rgba(255,255,255,0.08);">
        <tr><td style="height:5px;background:linear-gradient(90deg,#9333EA,#EC4899,#F59E0B);line-height:5px;font-size:0;">&nbsp;</td></tr>
        <tr><td style="padding:34px 34px 0 34px;">
          <div style="font-size:12px;font-weight:600;letter-spacing:1.5px;text-transform:uppercase;color:#C084FC;">Welcome to RoutineX</div>
          <h1 style="margin:12px 0 0 0;font-family:Georgia,'Times New Roman',serif;font-weight:800;font-size:28px;line-height:1.2;color:#FFFFFF;">Thank you${safeFirst ? `, ${safeFirst}` : ""}. Your first routine is on us.</h1>
          <p style="margin:16px 0 0 0;font-size:16px;line-height:1.65;color:#E4E4E7;">Thank you for trusting RoutineX with your dancer&rsquo;s routine. It means a lot, and we will make it worth it.</p>
          <p style="margin:12px 0 0 0;font-size:16px;line-height:1.65;color:#E4E4E7;">A score sheet gives you a number after the competition is over. RoutineX gives you the number <em>and the reasons</em> at practice, while there is still time to fix them.</p>
        </td></tr>
        <tr><td style="padding:22px 34px 0 34px;">
          <div style="font-size:11px;font-weight:700;letter-spacing:1.5px;text-transform:uppercase;color:#C084FC;margin-bottom:4px;">How to do it</div>
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
            ${step(1, "Film the routine on your phone", "One full run-through, whole body in the shot, phone held sideways. Studio, practice clothes and no costume are all fine.")}
            ${step(2, "Choose the video", "In the iPhone app tap Analyze. On routinex.org tap Upload a Routine. Then pick the style, age division and solo or group, and tap Analyze My Routine.")}
            ${step(3, "Read your sample report", "Stay on the screen for one to three minutes and it opens by itself: a score out of 300, the award level, all three judges, and the first moment circled on the frame. We email it to you too.")}
          </table>
        </td></tr>
        <tr><td align="center" style="padding:24px 34px 6px 34px;">
          <a href="https://routinex.org/upload?welcome=free" style="display:inline-block;background:linear-gradient(135deg,#9333EA,#EC4899,#F59E0B);color:#FFFFFF;font-size:16px;font-weight:700;text-decoration:none;padding:15px 40px;border-radius:999px;">Score My First Routine &mdash; Free &rarr;</a>
        </td></tr>
        <tr><td style="padding:28px 34px 0 34px;">
          <div style="font-size:11px;font-weight:700;letter-spacing:1.5px;text-transform:uppercase;color:#C084FC;margin-bottom:8px;">What RoutineX offers</div>
          ${PRICE_TABLE_HTML}
        </td></tr>
        <tr><td style="padding:24px 34px 0 34px;">
          <div style="font-size:11px;font-weight:700;letter-spacing:1.5px;text-transform:uppercase;color:#C084FC;margin-bottom:10px;">Questions people ask first</div>
          ${qa("Is it really free?", "Yes. Your first routine is scored free, no card. You see the score, the judge sheet, every circled moment and one full note. The rest of that report unlocks from $1.99.")}
          ${qa("Does my video get uploaded?", "No. The video stays on your phone. Only still frames are analyzed, and they are deleted within 24 hours.")}
          ${qa("Is the score the same as a competition score?", "No. It is an AI practice score on a competition-style rubric, so you know what to work on before the real one. It is not an official competition score.")}
        </td></tr>
        <tr><td style="padding:14px 34px 28px 34px;font-size:14px;line-height:1.6;color:#A1A1AA;">
          Stuck on anything? Reply to this email. It comes straight to me.<br /><br />
          Shaun Tucker<br />Founder, RoutineX
        </td></tr>
        <tr><td style="padding:0 34px 26px 34px;font-size:12px;color:#52525B;" align="center">RoutineX &middot; routinex.org &middot; AI practice feedback for dance and cheer<br />AI practice score, not an official competition score.</td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
  return sendCustomerEmail(customerEmail, subject, html, { useFounderFrom: true });
}

/**
 * September 2026 thank-you campaign — sent by /api/admin/thank-you-campaign.
 * From Shaun personally. One free analysis added to every account, plus the
 * App Store review ask and the app download nudge.
 */
export async function sendThankYouCreditEmail(
  customerEmail: string,
  p: { firstName?: string | null; creditsAvailable: number }
) {
  const first = (p.firstName || "").trim().split(" ")[0];
  const greeting = first ? `Hi ${first},` : "Hi there,";
  const creditLine =
    p.creditsAvailable > 1
      ? `you now have <strong style="color:#FBBF24;">${p.creditsAvailable} analyses</strong> ready to use`
      : `there&rsquo;s <strong style="color:#FBBF24;">a free analysis</strong> waiting on your account`;
  const subject = first
    ? `${first}, thank you — a free analysis is on your account`
    : "Thank you — a free analysis is on your account";

  const html = `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8" /><meta name="viewport" content="width=device-width, initial-scale=1" /><title>Thank you from RoutineX</title></head>
<body style="margin:0;padding:0;background:#09090B;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#f3f4f6;">
  <div style="display:none;max-height:0;overflow:hidden;">We added a free analysis to your RoutineX account as a thank-you. Here's what changed, and one small favor.</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#09090B;padding:24px 12px;">
    <tr><td align="center">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#18181B;border-radius:20px;overflow:hidden;border:1px solid rgba(255,255,255,0.08);">
        <tr><td style="height:5px;background:linear-gradient(90deg,#9333EA,#EC4899,#F59E0B);line-height:5px;font-size:0;">&nbsp;</td></tr>
        <tr><td style="padding:34px 34px 8px 34px;">
          <div style="font-size:12px;font-weight:600;letter-spacing:1.5px;text-transform:uppercase;color:#C084FC;">RoutineX &middot; A note from the founder</div>
          <h1 style="margin:12px 0 0 0;font-family:Georgia,'Times New Roman',serif;font-weight:800;font-size:27px;line-height:1.2;color:#FFFFFF;">Thank you. Seriously.</h1>
        </td></tr>
        <tr><td style="padding:18px 34px 0 34px;font-size:16px;line-height:1.65;color:#E4E4E7;">
          <p style="margin:0 0 14px 0;">${greeting}</p>
          <p style="margin:0 0 14px 0;">I&rsquo;m Shaun, the founder of RoutineX. The feedback you all have sent in these last few weeks &mdash; and the number of you who&rsquo;ve passed the app along to other dancers, cheer athletes, and studios &mdash; has been the best part of building this. So, thank you.</p>
          <p style="margin:0 0 14px 0;">As a small way of saying it back: <strong style="color:#ffffff;">I&rsquo;ve added a free analysis to your account.</strong> No card, no catch &mdash; ${creditLine}. Upload any routine, even a phone video from rehearsal, and you&rsquo;ll get the full three-judge sheet with timestamped notes in about two minutes.</p>
        </td></tr>
        <tr><td align="center" style="padding:22px 34px 6px 34px;">
          <a href="https://routinex.org/upload" style="display:inline-block;background:linear-gradient(135deg,#9333EA,#EC4899,#F59E0B);color:#FFFFFF;font-size:16px;font-weight:700;text-decoration:none;padding:15px 40px;border-radius:999px;">Use my free analysis &rarr;</a>
        </td></tr>
        <tr><td style="padding:24px 34px 0 34px;font-size:16px;line-height:1.65;color:#E4E4E7;">
          <p style="margin:0 0 14px 0;"><strong style="color:#ffffff;">Two things that changed based on your feedback:</strong></p>
          <p style="margin:0 0 10px 0;">&#10024; <strong style="color:#ffffff;">Every new account&rsquo;s first routine is scored free.</strong> Full reports are $1.99 each. If you&rsquo;ve been meaning to tell a teammate or your studio about RoutineX, this is the moment.</p>
          <p style="margin:0 0 14px 0;">&#128241; <strong style="color:#ffffff;">The RoutineX app is on the App Store.</strong> Uploading straight from your camera roll is the easiest way to use it &mdash; and your video never leaves your phone, only still frames are analyzed.</p>
        </td></tr>
        <tr><td align="center" style="padding:6px 34px 0 34px;">
          <a href="https://apps.apple.com/us/app/routinex-dance-cheer-ai/id6763345348" style="display:inline-block;padding:13px 26px;border-radius:999px;background:rgba(255,255,255,0.06);color:#ffffff;text-decoration:none;font-weight:700;font-size:14px;border:1px solid rgba(255,255,255,0.14);">Get the iOS app</a>
        </td></tr>
        <tr><td style="padding:26px 34px 0 34px;">
          <div style="background:rgba(147,51,234,0.10);border:1px solid rgba(147,51,234,0.3);border-radius:14px;padding:18px 20px;">
            <div style="font-size:11px;font-weight:700;letter-spacing:1.5px;text-transform:uppercase;color:#C084FC;margin-bottom:6px;">One small favor</div>
            <div style="font-size:15px;line-height:1.6;color:#E4E4E7;">If RoutineX has helped your dancer, a quick App Store review is the single biggest thing that helps other dance and cheer families find us. It takes about 30 seconds and I read every one.</div>
            <div style="margin-top:14px;"><a href="https://apps.apple.com/us/app/routinex-dance-cheer-ai/id6763345348?action=write-review" style="display:inline-block;padding:12px 22px;border-radius:999px;background:linear-gradient(90deg,#9333EA,#EC4899,#F59E0B);color:#ffffff;text-decoration:none;font-weight:700;font-size:14px;">Leave a review &#11088;</a></div>
          </div>
        </td></tr>
        <tr><td style="padding:24px 34px 0 34px;font-size:16px;line-height:1.65;color:#E4E4E7;">
          <p style="margin:0 0 14px 0;">And if a report ever misses the mark, just reply to this email. I answer these myself, and if it didn&rsquo;t give you something you can use, I credit your account.</p>
          <p style="margin:0 0 4px 0;">Good luck this season.</p>
          <p style="margin:0;color:#ffffff;font-weight:700;">Shaun Tucker</p>
          <p style="margin:2px 0 0 0;font-size:13px;color:#A1A1AA;">Founder, RoutineX &middot; <a href="mailto:shaun@routinex.org" style="color:#C084FC;text-decoration:none;">shaun@routinex.org</a></p>
        </td></tr>
        <tr><td style="padding:28px 34px 26px 34px;font-size:12px;color:#52525B;" align="center">RoutineX &middot; routinex.org &middot; AI practice feedback for dance and cheer<br />AI practice score, not an official competition score.<br/>You&rsquo;re receiving this because you have a RoutineX account.</td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;

  await sendCustomerEmail(customerEmail, subject, html, {
    from: "Shaun Tucker <shaun@routinex.org>",
    replyTo: "shaun@routinex.org",
  });
}

interface RecapDancerLine {
  dancerName: string;
  latestScore: number;
  latestAward: string;
  delta: number | null;
  routineName: string;
  openPriority: string | null;
}

/**
 * Weekly season recap — sent by /api/cron/season-recap to users with recent
 * activity. Pure value, one CTA, no discount begging.
 */
export async function sendSeasonRecapEmail(
  customerEmail: string,
  p: {
    weekCount: number;
    seasonCount: number;
    dancers: RecapDancerLine[];
    bestScore: number;
  }
) {
  const subject =
    p.weekCount > 0
      ? `Your dancer's week: ${p.weekCount} ${p.weekCount === 1 ? "routine" : "routines"} scored`
      : `Your season so far — and what to run next`;

  const rows = p.dancers
    .slice(0, 4)
    .map((d) => {
      const deltaHtml =
        d.delta === null
          ? ""
          : d.delta > 0
            ? `<span style="color:#34d399;font-weight:700;">&nbsp;+${d.delta}</span>`
            : d.delta < 0
              ? `<span style="color:#fbbf24;font-weight:700;">&nbsp;${d.delta}</span>`
              : `<span style="color:#a1a1aa;font-weight:700;">&nbsp;&plusmn;0</span>`;
      return `<tr>
        <td style="padding:12px 0;border-bottom:1px solid rgba(255,255,255,0.06);">
          <div style="font-size:15px;font-weight:700;color:#FFFFFF;">${d.dancerName}</div>
          <div style="font-size:13px;color:#71717A;margin-top:2px;">${d.routineName}</div>
          ${d.openPriority ? `<div style="font-size:12px;color:#C084FC;margin-top:4px;">Working on: ${d.openPriority}</div>` : ""}
        </td>
        <td align="right" style="padding:12px 0;border-bottom:1px solid rgba(255,255,255,0.06);white-space:nowrap;">
          <span style="font-size:18px;font-weight:800;color:#FFFFFF;">${d.latestScore}</span><span style="font-size:12px;color:#71717A;">/300</span>${deltaHtml}
          <div style="font-size:11px;color:${AWARD_COLORS[d.latestAward] || "#a855f7"};font-weight:700;text-transform:uppercase;letter-spacing:1px;margin-top:2px;">${d.latestAward}</div>
        </td>
      </tr>`;
    })
    .join("");

  const html = `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8" /><meta name="viewport" content="width=device-width, initial-scale=1" /><title>Your RoutineX season recap</title></head>
<body style="margin:0;padding:0;background:#09090B;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#f3f4f6;">
  <div style="display:none;max-height:0;overflow:hidden;">Where your dancer's season stands this week.</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#09090B;padding:24px 12px;">
    <tr><td align="center">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#18181B;border-radius:20px;overflow:hidden;border:1px solid rgba(255,255,255,0.08);">
        <tr><td style="height:5px;background:linear-gradient(90deg,#9333EA,#EC4899,#F59E0B);line-height:5px;font-size:0;">&nbsp;</td></tr>
        <tr><td style="padding:34px 34px 10px 34px;">
          <div style="font-size:12px;font-weight:600;letter-spacing:1.5px;text-transform:uppercase;color:#C084FC;">RoutineX &middot; Season Recap</div>
          <h1 style="margin:12px 0 0 0;font-family:Georgia,'Times New Roman',serif;font-weight:800;font-size:26px;line-height:1.25;color:#FFFFFF;">Where the season stands.</h1>
          <p style="margin:10px 0 0 0;font-size:14px;color:#A1A1AA;">${p.seasonCount} ${p.seasonCount === 1 ? "routine" : "routines"} scored this season &middot; personal best ${p.bestScore}/300</p>
        </td></tr>
        <tr><td style="padding:8px 34px 4px 34px;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0">${rows}</table>
        </td></tr>
        <tr><td align="center" style="padding:26px 34px 8px 34px;">
          <a href="https://routinex.org/dashboard" style="display:inline-block;background:linear-gradient(135deg,#9333EA,#EC4899,#F59E0B);color:#FFFFFF;font-size:15px;font-weight:700;text-decoration:none;padding:14px 36px;border-radius:999px;">See the Full Season &rarr;</a>
        </td></tr>
        <tr><td style="padding:18px 34px 30px 34px;font-size:13px;line-height:1.6;color:#71717A;" align="center">
          Run this week's practice through the judges before the next competition does.
        </td></tr>
        <tr><td style="padding:0 34px 26px 34px;font-size:12px;color:#52525B;" align="center">RoutineX &middot; routinex.org</td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;

  // true only when the email provider accepted it — the weekly job records a
  // recap as sent on that, not on the attempt.
  return sendCustomerEmail(customerEmail, subject, html, { useFounderFrom: true });
}


/**
 * Password reset — sent by /api/auth/forgot-password. The link carries a
 * one-time recovery token that /reset-password verifies in the browser.
 */
export async function sendPasswordResetEmail(customerEmail: string, resetUrl: string) {
  const subject = "Reset your RoutineX password";
  const html = `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8" /><meta name="viewport" content="width=device-width, initial-scale=1" /><title>${subject}</title></head>
<body style="margin:0;padding:0;background:#09090B;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#f3f4f6;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#09090B;padding:24px 12px;">
    <tr><td align="center">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#18181B;border-radius:20px;overflow:hidden;border:1px solid rgba(255,255,255,0.08);">
        <tr><td style="height:5px;background:linear-gradient(90deg,#9333EA,#EC4899,#F59E0B);line-height:5px;font-size:0;">&nbsp;</td></tr>
        <tr><td style="padding:34px 34px 8px 34px;">
          <div style="font-size:12px;font-weight:600;letter-spacing:1.5px;text-transform:uppercase;color:#C084FC;">RoutineX &middot; Account</div>
          <h1 style="margin:12px 0 0 0;font-family:Georgia,'Times New Roman',serif;font-weight:800;font-size:26px;line-height:1.25;color:#FFFFFF;">Reset your password</h1>
          <p style="margin:14px 0 0 0;font-size:15px;line-height:1.6;color:#A1A1AA;">Tap the button below to choose a new password. The link works once and expires in about an hour.</p>
        </td></tr>
        <tr><td align="center" style="padding:26px 34px 8px 34px;">
          <a href="${resetUrl}" style="display:inline-block;background:linear-gradient(135deg,#9333EA,#EC4899,#F59E0B);color:#FFFFFF;font-size:16px;font-weight:700;text-decoration:none;padding:15px 40px;border-radius:999px;">Choose a New Password &rarr;</a>
        </td></tr>
        <tr><td style="padding:18px 34px 30px 34px;font-size:13px;line-height:1.6;color:#71717A;" align="center">
          Didn&rsquo;t ask for this? You can ignore this email &mdash; your password won&rsquo;t change.<br />Questions? Just reply, or email danceroutinex@gmail.com.
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
  await sendCustomerEmail(customerEmail, subject, html);
}

/**
 * Any note a parent leaves through an engagement prompt — the pre-analysis
 * question, the star prompt, a milestone card. Reply-to is the customer, so
 * Shaun answers straight from his inbox.
 */
export async function notifyFeedbackNote(p: {
  userEmail: string;
  kind: string;
  promptKey: string | null;
  choice: string;
  body: string;
  rating: number | null;
  analysisId?: string;
  platform: string;
  creditGranted: boolean;
}) {
  const resend = getResend();
  if (!resend) return;

  const label =
    p.kind === "pre_analysis"
      ? "Pre-analysis question"
      : p.kind === "report_rating"
        ? "Report rating"
        : p.kind === "milestone"
          ? "Milestone card"
          : "Idea box";

  const stars = p.rating ? "★".repeat(p.rating) + "☆".repeat(5 - p.rating) : "";
  const isMiss = p.rating !== null && p.rating <= 3;
  const subject = isMiss
    ? `⚠️ ${stars} ${label} from ${p.userEmail}`
    : `💬 ${label} from ${p.userEmail}${stars ? ` (${stars})` : ""}`;

  const safeBody = p.body ? escapeHtml(p.body) : "(no written note)";
  const html = `
    <div style="font-family: sans-serif; max-width: 520px;">
      <h2 style="color: #7c3aed; margin: 0 0 12px 0;">${label}</h2>
      <p><strong>Customer:</strong> ${escapeHtml(p.userEmail)}</p>
      ${p.rating ? `<p><strong>Rating:</strong> ${stars} (${p.rating}/5)</p>` : ""}
      ${p.choice ? `<p><strong>They tapped:</strong> ${escapeHtml(p.choice)}</p>` : ""}
      ${p.promptKey ? `<p style="color:#6b7280;font-size:12px;"><strong>Prompt:</strong> ${escapeHtml(p.promptKey)} · ${escapeHtml(p.platform)}</p>` : ""}
      ${p.analysisId ? `<p><strong>Report:</strong> <a href="https://routinex.org/analysis/${encodeURIComponent(p.analysisId)}">routinex.org/analysis/${escapeHtml(p.analysisId)}</a></p>` : ""}
      <p><strong>What they said:</strong></p>
      <blockquote style="border-left: 3px solid #7c3aed; padding-left: 12px; color: #374151; white-space: pre-wrap;">${safeBody}</blockquote>
      <p style="color:#6b7280;font-size:12px;">
        ${p.creditGranted ? "A free analysis was credited to this account for the note." : "No credit issued (already claimed, or the note was too short)."}
        ${isMiss ? " This one missed — credit the account." : ""}
        Reply to this email and it goes straight to them.
      </p>
    </div>`;

  const result = await resend.emails.send({
    from: "RoutineX Alerts <notifications@routinex.org>",
    to: process.env.OWNER_EMAIL || "22tucker22@comcast.net",
    replyTo: p.userEmail,
    subject,
    html,
    text: htmlToPlainText(html),
  });
  if (result.error) console.error("notifyFeedbackNote rejected:", JSON.stringify(result.error));
}

/**
 * Spotlight — "your report is ready". Premium, quiet, founder-signed.
 */
export async function sendSpotlightReadyEmail(
  customerEmail: string,
  p: { dancerName: string; reportId: string; headline: string }
) {
  const url = `https://routinex.org/spotlight/${p.reportId}`;
  const pdf = `${url}/pdf`;
  const first = (p.dancerName || "your dancer").split(" ")[0];
  const subject = `${first}'s Spotlight report is ready`;
  const html = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8" /><meta name="viewport" content="width=device-width, initial-scale=1" /><title>${subject}</title></head>
<body style="margin:0;padding:0;background:#09090B;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#F4F4F5;">
  <div style="display:none;max-height:0;overflow:hidden;">${escapeHtml(p.headline)}</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#09090B;padding:32px 12px;"><tr><td align="center">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#111113;border:1px solid rgba(255,255,255,0.08);border-radius:18px;overflow:hidden;">
      <tr><td style="height:4px;background:linear-gradient(90deg,#EC4899,#F97316,#FBBF24);font-size:0;line-height:0;">&nbsp;</td></tr>
      <tr><td style="padding:36px 36px 8px;">
        <p style="margin:0 0 10px;font-size:11px;letter-spacing:2px;text-transform:uppercase;color:#C084FC;font-weight:700;">RoutineX Spotlight</p>
        <h1 style="margin:0 0 14px;font-family:Georgia,'Times New Roman',serif;font-size:28px;line-height:1.2;font-weight:700;color:#FFFFFF;">${escapeHtml(first)}'s breakdown is ready.</h1>
        <p style="margin:0 0 22px;font-size:16px;line-height:1.6;color:#A1A1AA;">${escapeHtml(p.headline)}</p>
        <p style="margin:0 0 26px;font-size:15px;line-height:1.6;color:#D4D4D8;">This is an AI breakdown from ${escapeHtml(first)}'s own frames — measured lines and angles, drawn on her, not a note from a human coach. Open it on your phone, or download the PDF and send it to her teacher.</p>
        <table role="presentation" cellpadding="0" cellspacing="0"><tr>
          <td style="border-radius:999px;background:linear-gradient(90deg,#9333EA,#EC4899,#F59E0B);"><a href="${url}" style="display:inline-block;padding:14px 26px;font-size:15px;font-weight:700;color:#FFFFFF;text-decoration:none;border-radius:999px;">Open the report</a></td>
          <td style="width:12px;"></td>
          <td style="border-radius:999px;border:1px solid rgba(255,255,255,0.18);"><a href="${pdf}" style="display:inline-block;padding:13px 22px;font-size:15px;font-weight:600;color:#FFFFFF;text-decoration:none;border-radius:999px;">Download PDF</a></td>
        </tr></table>
      </td></tr>
      <tr><td style="padding:22px 36px 34px;">
        <p style="margin:0;font-size:13px;line-height:1.6;color:#71717A;">Questions about anything in the report? Reply to this email — it comes straight to me.<br/>— Shaun, Founder, RoutineX</p>
      </td></tr>
    </table>
  </td></tr></table>
</body></html>`;
  await sendCustomerEmail(customerEmail, subject, html, { useFounderFrom: true });
}
