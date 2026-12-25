import { describe, expect, it } from "vitest";
import { ALL_EVENTS, RETIRED_EVENT_IDS, finalsDates, finalsShort, monthsRange, getEvent } from "./competitions";
import { NAMES_ONLY, SCORE_BANDS, awardAt, getBands, getNames } from "./score-bands";
import { acrossPicks, acrossSentence, companyNamed, differentAwards, elsewhere, platinumStarts } from "@/lib/score-across";

describe("the competition calendar", () => {
  it("has one entry per id and no retired ids", () => {
    const ids = ALL_EVENTS.map((e) => e.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.filter((id) => RETIRED_EVENT_IDS.includes(id))).toEqual([]);
  });

  it("has real dates, in order, inside the season it claims", () => {
    for (const e of ALL_EVENTS) {
      expect(e.website, e.id).toMatch(/^https:\/\//);
      for (const x of e.finals ?? []) {
        const s = new Date(`${x.start}T12:00:00Z`);
        const t = new Date(`${x.end}T12:00:00Z`);
        expect(s.toISOString().slice(0, 10), e.id).toBe(x.start);
        expect(t.toISOString().slice(0, 10), e.id).toBe(x.end);
        const days = (t.getTime() - s.getTime()) / 86_400_000;
        expect(days, `${e.id} ${x.start}`).toBeGreaterThanOrEqual(1);
        expect(days, `${e.id} ${x.start}`).toBeLessThanOrEqual(8);
        expect(e.months, e.id).toContain(s.getUTCMonth() + 1);
        expect(s.getUTCFullYear()).toBe(2027);
      }
    }
  });

  it("writes dates the way people say them", () => {
    expect(finalsDates({ start: "2027-06-28", end: "2027-07-03", city: "" })).toBe("June 28 to July 3, 2027");
    expect(finalsDates({ start: "2027-01-15", end: "2027-01-17", city: "" })).toBe("January 15 to 17, 2027");
    expect(finalsShort({ start: "2027-06-28", end: "2027-07-03", city: "" })).toBe("Jun 28 – Jul 3");
    expect(monthsRange(getEvent("radix")!)).toBe("November to June");
  });

  it("points at score charts that exist, and back", () => {
    for (const e of ALL_EVENTS) if (e.bands) expect(getBands(e.bands) ?? getNames(e.bands), e.id).toBeTruthy();
    for (const c of [...SCORE_BANDS, ...NAMES_ONLY]) if (c.eventId) expect(getEvent(c.eventId)?.bands, c.id).toBe(c.id);
  });
});

describe("what a score is called", () => {
  const at = (id: string, s: number) => awardAt(s, getBands(id)!)?.name ?? null;

  it("goes best to worst with no gaps in the order", () => {
    for (const c of SCORE_BANDS) {
      const mins = c.bands.map((b) => b.min);
      expect([...mins].sort((x, y) => y - x), c.id).toEqual(mins);
      // The printed range has to start at the number the lookup uses.
      for (const b of c.bands) if (b.min > 0) expect(Number.parseFloat(b.range), `${c.id} ${b.name}`).toBe(b.min);
      expect(c.source).toMatch(/^https:\/\//);
    }
  });

  it("matches the published charts", () => {
    expect(at("encore-dcs", 284)).toBe("Diamond");
    expect(at("encore-dcs", 283.9)).toBe("Platinum");
    expect(at("starquest", 289.5)).toBe("Ultimate Platinum");
    expect(at("starquest", 289)).toBe("Platinum Plus");
    expect(at("hall-of-fame", 284)).toBe("High Gold");
    expect(at("nycda", 284)).toBe("Gold");
    expect(at("nycda", 289.5)).toBe("High Gold");
    expect(at("velocity", 279)).toBe(null);
    expect(at("turn-it-up", 255)).toBe("Gold");
    // Other scales: 284 of 300 is 94.7 of 100 and 568 of 600.
    expect(at("on-stage-america", 284)).toBe("Hi-Platinum");
    expect(at("headliners", 284)).toBe("High Gold");
    expect(at("headliners", 285)).toBe("Elite Gold");
  });

  it("says it in a sentence", () => {
    expect(acrossSentence(284)).toBe("A 284 is a Diamond at Encore DCS, a Platinum at EnerGy, a High Gold at Hall of Fame and a Gold at NYCDA.");
    expect(acrossPicks(298)).toHaveLength(4);
    expect(acrossSentence(298)).toContain("an Ultimate Platinum at StarQuest");
  });

  it("uses the competition they typed when we have its chart", () => {
    expect(companyNamed("Star Quest Chicago")?.id).toBe("starquest");
    expect(companyNamed("24-Seven Dallas")?.id).toBe("24seven");
    expect(companyNamed("HOF regionals")?.id).toBe("hall-of-fame");
    expect(companyNamed("Showstopper")).toBeUndefined();
    expect(companyNamed("")).toBeUndefined();
    // Every chart can be found by its own name.
    for (const c of SCORE_BANDS) expect(companyNamed(c.company)?.id, c.company).toBe(c.id);
    expect(elsewhere(284, "StarQuest Orlando")).toBe("On StarQuest's chart, a 284 is a Platinum Plus (276–289.49).");
    expect(elsewhere(284, "Spring recital")).toBe(acrossSentence(284));
    // Under the lowest published band there is nothing to name, so fall back.
    expect(elsewhere(275, "Velocity")).toBe(acrossSentence(275));
  });

  it("backs the claims made in copy", () => {
    // "A 284 earns ten different awards at sixteen competitions."
    expect(SCORE_BANDS).toHaveLength(16);
    expect(differentAwards(284)).toBe(10);
    const p = platinumStarts();
    expect(p[0]).toMatchObject({ company: "StarQuest", min: 265.5 });
    expect(p.filter((x) => x.min === 290).map((x) => x.company).sort()).toEqual(["NYCDA", "Velocity"]);
    expect(p[p.length - 1].min).toBe(290);
  });
});
