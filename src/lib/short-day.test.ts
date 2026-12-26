import { describe, expect, it } from "vitest";
import { shortDay } from "./short-day";

describe("shortDay", () => {
  it("puts an evening upload on the reader's day, not the server's", () => {
    const uploaded = "2026-12-24T04:44:00.000Z"; // 8:44 PM on the 23rd in California
    expect(shortDay(uploaded, "America/Los_Angeles")).toBe("Dec 23");
    expect(shortDay(uploaded, "UTC")).toBe("Dec 24");
  });
  it("never moves a plain competition date", () => {
    for (const zone of ["America/Los_Angeles", "UTC", "Pacific/Auckland", undefined]) expect(shortDay("2027-01-09", zone)).toBe("Jan 9");
  });
});
