import { describe, expect, it } from "vitest";
import { ALL_EVENTS } from "@/data/competitions";
import { MENTIONS, competitionFacts } from "./competition-facts";

describe("what Bayda is told about a competition", () => {
  it("can find every event by its own name", () => {
    for (const e of ALL_EVENTS) expect(MENTIONS[e.id]?.test(e.name), e.id).toBe(true);
    expect(Object.keys(MENTIONS).sort()).toEqual(ALL_EVENTS.map((e) => e.id).sort());
  });

  it("answers dates and award levels for a named competition", () => {
    const t = competitionFacts(["when is starquest world finals and whats a 284 there"]);
    expect(t).toContain("Galveston, TX June 20 to 25, 2027");
    expect(t).toContain("Platinum Plus 276–289.49");
    expect(t).not.toContain("Every chart with a score slider");
    expect(competitionFacts(["Is The Dance Awards in Nashville?"])).toContain("Las Vegas, NV July 12 to 18, 2027");
  });

  it("gives the whole chart when nobody is named", () => {
    expect(competitionFacts(["we got a 281, is that platinum?"])).toContain("Encore DCS: Mic Drop 294–300");
  });

  it("stays quiet when the word is just a dance word", () => {
    for (const s of ["her jump lands heavy", "how do I fix a leap", "more energy in the groove section", "what is Spotlight", "how much is it"]) expect(competitionFacts([s]), s).toBe("");
  });
});
