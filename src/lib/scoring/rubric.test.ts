import { describe, it, expect } from "vitest";
import { buildCriteria, applyRubricScores, criterionStrength, strengthToPercent, readRatings } from "./rubric";

const FB = "Specific written feedback about what the frames show at each timestamp.";

function sheet(style: string, entry: string, rate: (id: string, i: number) => { level: number; clean: number; faults: number }) {
  const criteria = buildCriteria(style, entry);
  const analysis: any = {
    judgeScores: [
      { category: "Technique", feedback: FB },
      { category: "Performance", feedback: FB },
      { category: "Choreography", feedback: FB },
      { category: "Overall", feedback: FB },
    ],
    rubric: criteria.map((c, i) => ({ id: c.id, ...rate(c.id, i) })),
  };
  const res = applyRubricScores(analysis, criteria);
  return { analysis, res, criteria };
}

describe("rubric scoring (v3 scale)", () => {
  it("builds style-specific criteria covering every category", () => {
    const jazz = buildCriteria("Jazz", "Solo");
    const cheer = buildCriteria("Cheer", "Large Group");
    for (const list of [jazz, cheer]) {
      for (const cat of ["Technique", "Performance", "Choreography", "Overall Impression"]) {
        expect(list.filter((c) => c.category === cat).length).toBeGreaterThanOrEqual(3);
      }
      expect(new Set(list.map((c) => c.id)).size).toBe(list.length);
    }
    expect(jazz.map((c) => c.label)).not.toEqual(cheer.map((c) => c.label));
    expect(cheer.some((c) => c.id === "TG")).toBe(true);
    expect(jazz.some((c) => c.id === "TG")).toBe(false);
  });

  it("keeps every sheet above 270 and uses the whole window up to Diamond", () => {
    const at = (level: number) => sheet("Jazz", "Solo", () => ({ level, clean: 5, faults: 5 })).analysis.totalScore;
    // Worst possible sheet: every criterion level 1 with a fault in every frame.
    const worst = sheet("Jazz", "Solo", () => ({ level: 1, clean: 0, faults: 12 })).analysis.totalScore;
    expect(worst).toBeGreaterThan(270);
    expect(at(1)).toBeGreaterThan(270);
    expect(at(2)).toBeGreaterThan(270);
    expect(at(2)).toBeLessThan(280); // developing → High Gold
    expect(at(3)).toBeGreaterThanOrEqual(280);
    expect(at(3)).toBeLessThan(286); // solid → low Platinum
    expect(at(4)).toBeGreaterThanOrEqual(286);
    expect(at(4)).toBeLessThan(293); // strong → top of Platinum
    expect(at(5)).toBeGreaterThanOrEqual(294); // exceptional → Diamond
    expect(at(5)).toBeLessThanOrEqual(300);
    // A mostly-strong routine with a couple of exceptional elements reaches the 290s.
    const strong = sheet("Jazz", "Solo", (_id, i) => ({ level: i % 3 === 0 ? 5 : 4, clean: 9, faults: 1 })).analysis.totalScore;
    expect(strong).toBeGreaterThanOrEqual(290);
  });

  it("is monotonic: better observations never lower the score", () => {
    let prev = 0;
    for (const level of [1, 2, 3, 4, 5]) {
      for (const clean of [0, 3, 6, 9, 12]) {
        const t = sheet("Contemporary", "Solo", () => ({ level, clean, faults: 12 - clean })).analysis.totalScore;
        expect(t).toBeGreaterThanOrEqual(prev);
        prev = t;
      }
    }
  });

  it("gives different routines different sheets", () => {
    const totals = new Set<number>();
    const sheets = new Set<string>();
    for (let seed = 0; seed < 40; seed++) {
      const { analysis } = sheet("Lyrical", "Duo/Trio", (_id, i) => {
        const level = 2 + ((seed * 7 + i * 3) % 3) + ((seed + i) % 5 === 0 ? 1 : 0);
        const clean = (seed * 3 + i * 5) % 13;
        return { level: Math.min(5, level), clean, faults: 12 - clean };
      });
      totals.add(analysis.totalScore);
      sheets.add(JSON.stringify(analysis.judgeScores.map((c: any) => c.judges)));
    }
    expect(totals.size).toBeGreaterThanOrEqual(6); // the v3 window is 271-300, narrower than v2 by design
    expect(sheets.size).toBeGreaterThanOrEqual(30);
  });

  it("judges agree on an even routine and split on an uneven one", () => {
    const even = sheet("Jazz", "Solo", () => ({ level: 3, clean: 6, faults: 4 })).analysis;
    for (const c of even.judgeScores) expect(new Set(c.judges).size).toBe(1);
    const uneven = sheet("Jazz", "Solo", (_id, i) => ({ level: i % 2 ? 4 : 2, clean: 6, faults: 4 })).analysis;
    const tech = uneven.judgeScores.find((c: any) => c.category === "Technique");
    expect(tech.judges[0]).toBeLessThan(tech.judges[2]);
  });

  it("total always equals the judge sheet, and stays inside each category max", () => {
    const { analysis } = sheet("Tap", "Solo", (_id, i) => ({ level: 1 + (i % 5), clean: i, faults: 3 }));
    const perJudge = analysis.judgeScores.reduce((s: number, c: any) => s + c.avg, 0);
    expect(analysis.totalScore).toBe(Math.round(perJudge * 3));
    for (const c of analysis.judgeScores) for (const j of c.judges) expect(j).toBeLessThanOrEqual(c.max);
  });

  it("refuses to score an incomplete sheet instead of guessing", () => {
    const criteria = buildCriteria("Jazz", "Solo");
    const analysis: any = { judgeScores: [], rubric: criteria.slice(0, 5).map((c) => ({ id: c.id, level: 3, clean: 1, faults: 1 })) };
    expect(applyRubricScores(analysis, criteria).ok).toBe(false);
    expect(applyRubricScores({ judgeScores: [] }, criteria).ok).toBe(false);
    const noWords: any = {
      judgeScores: [{ category: "Technique", feedback: FB }, { category: "Performance", feedback: FB }, { category: "Choreography", feedback: FB }],
      rubric: criteria.map((c) => ({ id: c.id, level: 3, clean: 1, faults: 1 })),
    };
    expect(applyRubricScores(noWords, criteria).reason).toMatch(/Overall Impression/);
  });

  it("reads ratings returned as an object map and ignores junk", () => {
    const criteria = buildCriteria("Jazz", "Solo");
    const { ratings, missing } = readRatings({ T1: { level: 4, clean: 3, faults: 0 }, t2: { level: 9 }, P1: 3 }, criteria);
    expect(ratings.map((r) => r.id).sort()).toEqual(["P1", "T1"]);
    expect(missing).toContain("T2");
  });

  it("uses frame counts inside a level", () => {
    expect(criterionStrength({ level: 3, clean: 9, faults: 1 })).toBeGreaterThan(criterionStrength({ level: 3, clean: 2, faults: 8 }));
    expect(strengthToPercent(5.4)).toBe(100);
    expect(strengthToPercent(1)).toBe(90.3);
  });
});
