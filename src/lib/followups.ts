import { awardFor, distanceLine } from "@/lib/award";

/**
 * Who gets which reminder, and when. Three emails, each sent at most once per
 * account, one email per run of the job (every 10 minutes), so nothing ever
 * goes out as a blast:
 *
 *   sample   the free sample is still locked and its frames are about to go
 *   no_video signed up a day ago and never picked a video
 *   rerun    an open report is ten days old and the routine hasn't been re-run
 *
 * Built Dec 24 2026 and OFF until FOLLOWUP_EMAILS=1 is set in Vercel.
 */
export type FollowUpKind = "sample" | "no_video" | "rerun";
export const FOLLOWUP_LOG: Record<FollowUpKind, string> = { sample: "followup_sample", no_video: "followup_no_video", rerun: "followup_rerun" };

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
/** Scoring frames are deleted a day after the report. */
export const FRAMES_KEPT_MS = DAY;

export interface FollowUpData {
  users: Array<{ id: string; email: string | null; createdAt: string }>;
  videos: Array<{ id: string; userId: string; status: string; createdAt: string; routineName: string | null; style: string | null; entryType: string | null }>;
  analyses: Array<{ videoId: string; userId: string; score: number; isSample: boolean; unlockedAt: string | null; createdAt: string; notes: number; fixes: number; nextFix: string | null }>;
  /** Accounts holding the free sample credit, unused. */
  sampleReady: Set<string>;
  /** Accounts that have ever paid. */
  paid: Set<string>;
  /** "userId:log kind" for every reminder already sent. */
  sent: Set<string>;
  /** Asked us to stop, studio members, the owner, test accounts. */
  skip: Set<string>;
}

export interface FollowUp {
  kind: FollowUpKind;
  userId: string;
  email: string;
  videoId?: string;
  routine?: string;
  score?: number;
  award?: string;
  distance?: string;
  notes?: number;
  fixes?: number;
  nextFix?: string | null;
  /** Whole days since the report. */
  daysAgo?: number;
  /** Hours until the frames are deleted, when that is still ahead. */
  hoursLeft?: number | null;
}

/** 8am to 6pm in California is 11am to 9pm in New York. Nobody gets one at night. */
export function sendingHours(now: Date): boolean {
  const h = Number(new Intl.DateTimeFormat("en-US", { hour: "numeric", hourCycle: "h23", timeZone: "America/Los_Angeles" }).format(now));
  return h >= 8 && h < 18;
}

const name = (v: { routineName: string | null; style: string | null; entryType: string | null }) =>
  v.routineName?.trim() || [v.style, v.entryType?.toLowerCase()].filter(Boolean).join(" ") || "Your routine";

/** Everyone due a reminder now, most time-critical first. */
export function dueFollowUps(d: FollowUpData, now = new Date()): FollowUp[] {
  const t = now.getTime();
  const age = (iso: string) => t - new Date(iso).getTime();
  const email = new Map(d.users.filter((u) => u.email?.includes("@")).map((u) => [u.id, u.email!]));
  const can = (id: string, kind: FollowUpKind) => email.has(id) && !d.skip.has(id) && !d.sent.has(`${id}:${FOLLOWUP_LOG[kind]}`);
  const videoOf = new Map(d.videos.map((v) => [v.id, v]));
  const out: FollowUp[] = [];

  const samples = d.analyses
    .filter((a) => a.isSample && !a.unlockedAt && age(a.createdAt) >= 17 * HOUR && age(a.createdAt) <= 44 * HOUR && !d.paid.has(a.userId) && can(a.userId, "sample"))
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  for (const a of samples) {
    const v = videoOf.get(a.videoId);
    if (!v || out.some((o) => o.userId === a.userId)) continue;
    const left = Math.floor((FRAMES_KEPT_MS - age(a.createdAt)) / HOUR);
    out.push({
      kind: "sample", userId: a.userId, email: email.get(a.userId)!, videoId: a.videoId, routine: name(v), score: a.score,
      award: awardFor(a.score), distance: distanceLine(a.score), notes: a.notes, fixes: a.fixes, hoursLeft: left >= 1 ? left : null,
    });
  }

  const hasVideo = new Set(d.videos.map((v) => v.userId));
  for (const u of d.users) {
    if (hasVideo.has(u.id) || !d.sampleReady.has(u.id) || !can(u.id, "no_video")) continue;
    if (age(u.createdAt) >= 20 * HOUR && age(u.createdAt) <= 4 * DAY) out.push({ kind: "no_video", userId: u.id, email: email.get(u.id)! });
  }

  const newest = new Map<string, FollowUpData["videos"][number]>();
  for (const v of d.videos) if (!newest.has(v.userId) || v.createdAt > newest.get(v.userId)!.createdAt) newest.set(v.userId, v);
  for (const [userId, v] of newest) {
    if (v.status !== "analyzed" || age(v.createdAt) < 10 * DAY || age(v.createdAt) > 21 * DAY || !can(userId, "rerun")) continue;
    const a = d.analyses.filter((x) => x.videoId === v.id).sort((p, q) => q.createdAt.localeCompare(p.createdAt))[0];
    if (!a || (a.isSample && !a.unlockedAt)) continue;
    out.push({ kind: "rerun", userId, email: email.get(userId)!, videoId: v.id, routine: name(v), score: a.score, award: awardFor(a.score), distance: distanceLine(a.score), nextFix: a.nextFix, daysAgo: Math.floor(age(a.createdAt) / DAY) });
  }
  return out;
}
