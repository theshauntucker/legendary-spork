import { describe, expect, it } from "vitest";
import { awardFor } from "./award";
import { SAMPLE_ROUTINE as s } from "./sample-routine";

describe("the public sample report", () => {
  it("adds up to the score it shows", () => {
    const total = s.judgeScores.flatMap((c) => c.judges).reduce((a, b) => a + b, 0);
    expect(Math.round(total * 10) / 10).toBe(s.totalScore);
    for (const c of s.judgeScores) {
      expect(c.avg).toBeCloseTo(c.judges.reduce((a, b) => a + b, 0) / 3, 1);
      expect(Math.max(...c.judges)).toBeLessThanOrEqual(c.max);
    }
    expect(awardFor(s.totalScore)).toBe(s.awardLevel);
  });
  it("moved by what the categories moved", () => {
    const p = s.progression!;
    expect(p.currentScore - p.baselineScore).toBe(p.totalDelta);
    expect(Math.round(p.categoryDeltas.reduce((a, d) => a + d.delta, 0) * 3)).toBe(p.totalDelta);
    expect(Math.round(p.scoreHistory.reduce((a, h) => a + h.score, 0) / 3)).toBe(p.seasonAverage);
  });
  it("has a frame for every note", () => {
    expect(s.frames!.map((f) => f.label)).toEqual(s.timelineNotes.map((n) => n.time));
  });
});
