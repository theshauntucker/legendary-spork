import { escapeHtml } from "@/lib/internal-auth";
import { emailFooter } from "@/lib/notifications";
import type { FollowUp } from "@/lib/followups";

const SITE = "https://routinex.org";
const P = "margin:0 0 14px 0;font-size:16px;line-height:1.6;color:#E4E4E7;";
const button = (href: string, label: string) =>
  `<a href="${href}" style="display:inline-block;background:#EC4899;background-image:linear-gradient(100deg,#9333EA,#EC4899 55%,#F59E0B);color:#FFFFFF;font-size:16px;font-weight:700;text-decoration:none;padding:15px 34px;border-radius:999px;">${label}</a>`;

function shell(o: { preview: string; title: string; body: string; cta: string; after?: string; stopUrl: string | null }): string {
  return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8" /><meta name="viewport" content="width=device-width, initial-scale=1" /><title>${o.title}</title></head>
<body style="margin:0;padding:0;background:#09090B;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
  <div style="display:none;max-height:0;overflow:hidden;">${o.preview}</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#09090B;padding:28px 12px;"><tr><td align="center">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:540px;">
      <tr><td style="padding:0 6px 22px 6px;"><img src="${SITE}/sunset-x.png" width="34" height="34" alt="RoutineX" style="display:block;border:0;" /></td></tr>
      <tr><td style="background:#151318;border:1px solid #2A2630;border-radius:22px;padding:32px 30px 30px 30px;">
        <h1 style="margin:0 0 16px 0;font-family:Georgia,'Times New Roman',serif;font-weight:700;font-size:27px;line-height:1.2;color:#FFFFFF;">${o.title}</h1>
        ${o.body}
        <div style="padding-top:12px;">${o.cta}</div>
        ${o.after ?? ""}
      </td></tr>
      <tr><td style="padding:22px 8px 0 8px;font-size:14px;line-height:1.6;color:#A1A1AA;">Questions? Reply to this email. It comes to me.<br />Shaun, Founder</td></tr>
      <tr><td style="padding:18px 8px 0 8px;font-size:12px;line-height:1.6;color:#71717A;">RoutineX, AI practice feedback for dance and cheer. Not an official competition score.${emailFooter(o.stopUrl)}</td></tr>
    </table>
  </td></tr></table>
</body>
</html>`;
}

/** Subject and body for one reminder. Every number in it comes from that person's own report. */
export function followUpEmail(f: FollowUp, links: { parentUrl?: string | null; stopUrl: string | null }): { subject: string; html: string } {
  const routine = escapeHtml(f.routine ?? "Your routine");

  if (f.kind === "no_video") {
    return {
      subject: "Your free routine hasn't been scored yet",
      html: shell({
        preview: "Any run-through on your phone works. It takes about two minutes.",
        title: "Your first routine is still free.",
        body: `<p style="${P}">You made an account but haven't scored a routine yet. Any full run-through on your phone works: the studio, the living room, last weekend's competition.</p>
        <p style="${P}">Pick the video, choose the style and age division, and about two minutes later you have a score out of 300, all three judges, and the first moment circled on the frame. The video never leaves your phone.</p>`,
        cta: button(`${SITE}/upload`, "Pick the video"),
        after: `<p style="margin:22px 0 0 0;font-size:14px;line-height:1.6;color:#A1A1AA;">Want to see one first? <a href="${SITE}/sample-analysis" style="color:#FFFFFF;">Read a full sample report</a>.</p>`,
        stopUrl: links.stopUrl,
      }),
    };
  }

  if (f.kind === "sample") {
    const report = `${SITE}/analysis/${f.videoId}#unlock`;
    const waiting = [
      f.fixes ? `${f.fixes} fixes in order of points, with a drill for each` : "The fixes in order of points, with a drill for each",
      f.notes && f.notes > 1 ? `${f.notes - 1} more notes on the circled moments` : "Every note on the circled moments",
      "What each category lost points for, and the PDF for a teacher",
    ];
    return {
      subject: f.hoursLeft ? `${f.score} out of 300: the circled frames go in ${f.hoursLeft} hours` : `${f.score} out of 300: what's still locked`,
      html: shell({
        preview: `${routine}: ${f.distance}. Here is what the rest of the report has.`,
        title: `${routine} scored ${f.score}.`,
        body: `<p style="${P}">That's ${f.award}${/Diamond/.test(f.award ?? "") ? ", the top level" : `, ${f.distance}`}. The rest of the report is ready and still locked:</p>
        <ul style="margin:0 0 16px 0;padding-left:20px;font-size:16px;line-height:1.65;color:#E4E4E7;">${waiting.map((w) => `<li>${w}</li>`).join("")}</ul>
        ${f.hoursLeft ? `<p style="${P}">The frames from the video are deleted for privacy in about ${f.hoursLeft} hours, and the circles go with them. The scores and notes stay.</p>` : ""}`,
        cta: button(report, "Open the full report, from $1.99"),
        after: links.parentUrl
          ? `<p style="margin:24px 0 0 0;padding-top:20px;border-top:1px solid #2A2630;font-size:15px;line-height:1.6;color:#E4E4E7;"><strong style="color:#FFFFFF;">Not the one who pays?</strong> Forward this email. A parent can <a href="${links.parentUrl}" style="color:#FBBF24;">open the report here</a> without an account, and it opens for you too.</p>`
          : "",
        stopUrl: links.stopUrl,
      }),
    };
  }

  return {
    subject: `Time to run ${f.routine ?? "it"} again?`,
    html: shell({
      preview: `It scored ${f.score}. Film it again and see what moved.`,
      title: "See what the practice did.",
      body: `<p style="${P}">It's been ${f.daysAgo} days since ${routine} scored ${f.score}. That was ${f.award}, ${f.distance === "The top award level" ? "the top level" : f.distance}.</p>
      ${f.nextFix ? `<p style="${P}">First on the list was: <strong style="color:#FFFFFF;">${escapeHtml(f.nextFix)}</strong>. Film a new run and the report shows what went up, what slipped and what to do next.</p>` : `<p style="${P}">Film a new run and the report shows what went up, what slipped and what to do next.</p>`}`,
      cta: button(`${SITE}/routines/${f.videoId}`, "Score the next version"),
      stopUrl: links.stopUrl,
    }),
  };
}
