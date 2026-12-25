import { beforeEach, describe, expect, it } from "vitest";
import { readLink, signLink } from "./signed-link";
import { awardFor, distanceLine, nextAward } from "./award";

const ID = "0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d";

describe("signed links", () => {
  beforeEach(() => {
    process.env.LINK_SECRET = "test-secret";
  });

  it("reads back the routine it was made for", () => {
    const t = signLink("parent", ID)!;
    expect(readLink("parent", t)).toBe(ID);
    expect(t).toMatch(/^[A-Za-z0-9_-]{38}$/);
  });

  it("does not let one kind of link stand in for the other", () => {
    expect(readLink("parent", signLink("score", ID)!)).toBeNull();
    expect(readLink("score", signLink("parent", ID)!)).toBeNull();
  });

  it("rejects anything edited, cut short or made up", () => {
    const t = signLink("score", ID)!;
    const flip = (i: number) => t.slice(0, i) + (t[i] === "A" ? "B" : "A") + t.slice(i + 1);
    for (const bad of [flip(0), flip(10), flip(30), t.slice(0, -1), `${t}A`, "", "x", ID]) {
      expect(readLink("score", bad)).toBeNull();
    }
  });

  it("stops working when the secret changes", () => {
    const t = signLink("score", ID)!;
    process.env.LINK_SECRET = "another";
    expect(readLink("score", t)).toBeNull();
  });

  it("only signs real ids", () => {
    expect(signLink("score", "not-an-id")).toBeNull();
  });
});

describe("award levels", () => {
  it("uses the published cut-offs", () => {
    expect([260, 269, 270, 279, 280, 289, 290, 300].map(awardFor)).toEqual([
      "Gold", "Gold", "High Gold", "High Gold", "Platinum", "Platinum", "Diamond", "Diamond",
    ]);
  });

  it("counts the points to the next one honestly", () => {
    expect(nextAward(279)).toEqual({ label: "Platinum", points: 1 });
    expect(distanceLine(279)).toBe("1 point from Platinum");
    expect(distanceLine(283)).toBe("7 points from Diamond");
    expect(distanceLine(290)).toBe("The top award level");
  });
});
