import { describe, expect, it } from "vitest";
import { entryOptions, routineKind } from "./routine-kind";

describe("what a routine is called", () => {
  it("says dance entries the way dance does", () => {
    expect(routineKind("Lyrical", "Solo")).toBe("Lyrical solo");
    expect(routineKind("Jazz", "Large Group")).toBe("Jazz large group");
    expect(entryOptions("Jazz").map((o) => o.label)).toContain("Super Line");
  });
  it("says cheer entries the way cheer does, and saves the same value", () => {
    expect(routineKind("Cheer", "Large Group")).toBe("Cheer team");
    expect(routineKind("Cheer", "Small Group")).toBe("Cheer stunt group");
    expect(entryOptions("Cheer")).toEqual([
      { value: "Solo", label: "Individual" },
      { value: "Duo/Trio", label: "Duo or trio" },
      { value: "Small Group", label: "Stunt group" },
      { value: "Large Group", label: "Full team" },
    ]);
  });
  it("leaves out what isn't known", () => {
    expect(routineKind("Cheer", "")).toBe("Cheer");
    expect(routineKind("—", "—")).toBe("");
    expect(routineKind(null, "Production")).toBe("production");
  });
});
