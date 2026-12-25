import { describe, expect, it } from "vitest";
import { awardFor } from "./award";
import { SAMPLE_CHEER, SAMPLE_ROUTINE as s } from "./sample-routine";

describe("the public sample reports", () => {
  it.each([s, SAMPLE_CHEER])("$style adds up to the score it shows", (r) => {
    const total = r.judgeScores.flatMap((c) => c.judges).reduce((a, b) => a + b, 0);
    expect(Math.round(total * 10) / 10).toBe(r.totalScore);
    for (const c of r.judgeScores) {
      expect(c.avg).toBeCloseTo(c.judges.reduce((a, b) => a + b, 0) / 3, 1);
      expect(Math.max(...c.judges)).toBeLessThanOrEqual(c.max);
    }
    expect(awardFor(r.totalScore)).toBe(r.awardLevel);
  });
  it("moved by what the categories moved", () => {
    const p = s.progression!;
    expect(p.currentScore - p.baselineScore).toBe(p.totalDelta);
    expect(Math.round(p.categoryDeltas.reduce((a, d) => a + d.delta, 0) * 3)).toBe(p.totalDelta);
    expect(Math.round(p.scoreHistory.reduce((a, h) => a + h.score, 0) / 3)).toBe(p.seasonAverage);
  });
  it("has a note for every frame, and in dance a frame for every note", () => {
    expect(s.frames!.map((f) => f.label)).toEqual(s.timelineNotes.map((n) => n.time));
    for (const f of SAMPLE_CHEER.frames!) expect(SAMPLE_CHEER.timelineNotes.some((n) => n.time === f.label && n.focus)).toBe(true);
  });
});
