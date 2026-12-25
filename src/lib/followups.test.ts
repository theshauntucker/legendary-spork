import { describe, expect, it } from "vitest";
import { dueFollowUps, sendingHours, type FollowUpData } from "./followups";
import { followUpEmail } from "./followup-emails";

const now = new Date("2027-01-08T20:00:00Z");
const ago = (h: number) => new Date(now.getTime() - h * 3_600_000).toISOString();
const base = (): FollowUpData => ({
  users: [
    { id: "a", email: "a@x.co", createdAt: ago(30) },
    { id: "b", email: "b@x.co", createdAt: ago(20) },
    { id: "c", email: "c@x.co", createdAt: ago(900) },
    { id: "d", email: "d@x.co", createdAt: ago(3) },
  ],
  videos: [
    { id: "vb", userId: "b", status: "analyzed", createdAt: ago(19), routineName: "Glass House", style: "Jazz", entryType: "Solo" },
    { id: "vc", userId: "c", status: "analyzed", createdAt: ago(24 * 11), routineName: null, style: "Tap", entryType: "Solo" },
  ],
  analyses: [
    { videoId: "vb", userId: "b", score: 279, isSample: true, unlockedAt: null, createdAt: ago(19), notes: 10, fixes: 5, nextFix: "secret" },
    { videoId: "vc", userId: "c", score: 283, isSample: false, unlockedAt: null, createdAt: ago(24 * 11), notes: 9, fixes: 4, nextFix: "Point the feet" },
  ],
  sampleReady: new Set(["a", "d"]),
  paid: new Set(["c"]),
  sent: new Set(),
  skip: new Set(),
});

describe("reminders", () => {
  it("picks the locked sample first, while its frames are still there", () => {
    const due = dueFollowUps(base(), now);
    expect(due.map((f) => `${f.kind}:${f.userId}`)).toEqual(["sample:b", "no_video:a", "rerun:c"]);
    expect(due[0]).toMatchObject({ score: 279, award: "High Gold", distance: "1 point from Platinum", hoursLeft: 5 });
  });
  it("sends each kind once, and never to someone who said stop or already paid", () => {
    const d = base();
    d.sent.add("b:followup_sample");
    d.skip.add("a");
    expect(dueFollowUps(d, now).map((f) => f.userId)).toEqual(["c"]);
    const e = base();
    e.paid.add("b");
    expect(dueFollowUps(e, now).some((f) => f.userId === "b")).toBe(false);
  });
  it("leaves brand-new signups alone and stays quiet at night", () => {
    expect(dueFollowUps(base(), now).some((f) => f.userId === "d")).toBe(false);
    expect(sendingHours(now)).toBe(true);
    expect(sendingHours(new Date("2027-01-08T08:00:00Z"))).toBe(false);
  });
  it("never puts a locked fix in the email", () => {
    const [sample] = dueFollowUps(base(), now);
    const { subject, html } = followUpEmail(sample, { parentUrl: "https://routinex.org/for/t", stopUrl: "https://routinex.org/unsubscribe/t" });
    expect(subject).toBe("279 out of 300: the circled frames go in 5 hours");
    expect(html).not.toContain("secret");
    expect(html).toContain("9 more notes");
    expect(html).toContain("/for/t");
    expect(html).toContain("Stop these emails");
  });
});
