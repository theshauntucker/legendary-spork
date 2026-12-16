import { describe, expect, it } from "vitest";
import { suggestEmailFix } from "./email-typos";

describe("suggestEmailFix", () => {
  it("fixes an ending that is not a real domain ending", () => {
    expect(suggestEmailFix("parent28@gmail.con")).toEqual({
      suggestion: "parent28@gmail.com",
      undeliverable: true,
    });
    expect(suggestEmailFix("coach@studio.cmo")?.suggestion).toBe("coach@studio.com");
    expect(suggestEmailFix("mom@comcast.nte")?.suggestion).toBe("mom@comcast.net");
  });

  it("fixes a misspelled big provider and marks it as only probable", () => {
    expect(suggestEmailFix("a.b@gmial.com")).toEqual({ suggestion: "a.b@gmail.com", undeliverable: false });
    expect(suggestEmailFix("x@icloud.co")?.suggestion).toBe("x@icloud.com");
    expect(suggestEmailFix("x@hotmial.com")?.suggestion).toBe("x@hotmail.com");
  });

  it("keeps the part before the @ exactly as typed", () => {
    expect(suggestEmailFix("Dance.Mom+rx@GMAIL.CON")?.suggestion).toBe("Dance.Mom+rx@gmail.com");
  });

  it("leaves good addresses alone", () => {
    for (const ok of [
      "parent@gmail.com",
      "parent@icloud.com",
      "coach@d155.org",
      "someone@yahoo.co.uk",
      "owner@studio.co",
      "a@b.net",
      "name@comcast.net",
      "x@outlook.com",
    ]) {
      expect(suggestEmailFix(ok)).toBeNull();
    }
  });

  it("does not guess at things that are not email addresses yet", () => {
    for (const partial of ["", "parent", "parent@", "@gmail.com", "parent@gmail", "a b@gmail.con x"]) {
      expect(suggestEmailFix(partial)).toBeNull();
    }
  });
});
