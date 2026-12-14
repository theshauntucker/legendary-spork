import { describe, it, expect } from "vitest";
import { isLockedSample, maskText, redactForSample, scoresOnly } from "./sample-report";

const REPORT = {
  judgeScores: [
    { category: "Technique", max: 35, judges: [32.1, 32.6, 33], avg: 32.6, feedback: "Turns are centered at 0:42. The supporting knee softens in the pirouette prep at 1:23 and the heel drops.", styleNotes: "Jazz lines read clean." },
    { category: "Performance", max: 35, judges: [33, 33.2, 33.4], avg: 33.2, feedback: "Energy dips through the floor section at 1:50 before the final eight." },
  ],
  timelineNotes: [
    { time: "0:12", note: "Shoulders creep up on the first reach.", type: "improvement", focus: { x: 48, y: 22, label: "shoulders" } },
    { time: "0:42", note: "Double pirouette lands square and controlled.", type: "positive", focus: { x: 51, y: 70, label: "supporting leg" } },
    { time: "1:23", note: "Arm drops behind the shoulder line in the turn.", type: "improvement" },
  ],
  improvementPriorities: [
    { priority: 1, item: "Keep the supporting knee pulled up in pirouette prep", impact: "High", timeToFix: "1-2 weeks", trainingTip: "Relevé holds at the barre, 3 x 30 seconds" },
    { priority: 2, item: "Hold energy through the floor section", impact: "Medium", timeToFix: "1 week" },
  ],
};

describe("free sample report redaction", () => {
  it("knows when a sample is locked", () => {
    expect(isLockedSample(null)).toBe(false);
    expect(isLockedSample({ is_sample: false, unlocked_at: null })).toBe(false);
    expect(isLockedSample({ is_sample: true, unlocked_at: null })).toBe(true);
    expect(isLockedSample({ is_sample: true, unlocked_at: "2026-12-13T00:00:00Z" })).toBe(false);
  });

  it("masks text without changing its shape", () => {
    const src = "Arm drops at 1:23, fix it!";
    const out = maskText(src);
    expect(out).toHaveLength(src.length);
    expect(out.replace(/[A-Za-z]/g, "x")).toBe(src.replace(/[A-Za-z0-9]/g, "x"));
    expect(out).not.toContain("Arm");
    expect(out).not.toContain("1:23");
  });

  it("never sends a locked word to the browser", () => {
    const r = redactForSample(REPORT);
    const sent = JSON.stringify(r);

    // The fixes, the drills and every locked note are gone.
    for (const secret of [
      "supporting knee pulled up",
      "Relevé holds",
      "Hold energy through",
      "Shoulders creep up",
      "Arm drops behind",
      "softens in the pirouette prep",
      "Energy dips",
      "Jazz lines read clean",
    ]) {
      expect(sent).not.toContain(secret);
    }

    // What the sample is supposed to show is all still there.
    expect(r.judgeScores[0].judges).toEqual([32.1, 32.6, 33]);
    expect(r.judgeScores[0].feedback).toBe("Turns are centered at 0:42.");
    expect(r.timelineNotes.map((n) => n.time)).toEqual(["0:12", "0:42", "1:23"]);
    expect(r.timelineNotes[0].focus).toEqual({ x: 48, y: 22, label: "shoulders" });
    expect(r.improvementPriorities.map((f) => f.impact)).toEqual(["High", "Medium"]);
    expect(r.improvementPriorities.map((f) => f.timeToFix)).toEqual(["1-2 weeks", "1 week"]);
  });

  it("opens exactly one note — the first positive one", () => {
    const r = redactForSample(REPORT);
    const open = r.timelineNotes.filter((n) => !n.locked);
    expect(open).toHaveLength(1);
    expect(open[0].note).toBe("Double pirouette lands square and controlled.");
    expect(r.summary).toEqual({ noteCount: 3, lockedNoteCount: 2, fixCount: 2, highImpactFixes: 1 });
  });

  it("falls back to the first note when nothing is positive, and survives empty input", () => {
    const r = redactForSample({ ...REPORT, timelineNotes: REPORT.timelineNotes.filter((n) => n.type !== "positive") });
    expect(r.timelineNotes[0].locked).toBe(false);
    expect(r.timelineNotes[1].locked).toBe(true);
    const empty = redactForSample({ judgeScores: null, timelineNotes: undefined, improvementPriorities: "x" });
    expect(empty.summary).toEqual({ noteCount: 0, lockedNoteCount: 0, fixCount: 0, highImpactFixes: 0 });
  });

  it("does not change the report that was read from the database", () => {
    const before = JSON.stringify(REPORT);
    redactForSample(REPORT);
    expect(JSON.stringify(REPORT)).toBe(before);
  });
});

describe("scoresOnly", () => {
  it("keeps the numbers and drops every written field", () => {
    const out = scoresOnly([
      { category: "Technique", avg: 32.5, max: 35, judges: [32.5, 32.5, 32.6], feedback: "secret words", styleNotes: "more secret words" },
    ]);
    expect(out).toEqual([{ category: "Technique", avg: 32.5, max: 35, judges: [32.5, 32.5, 32.6] }]);
    expect(JSON.stringify(out)).not.toContain("secret");
  });
  it("returns an empty list for anything that is not a list", () => {
    expect(scoresOnly(null)).toEqual([]);
  });
});
