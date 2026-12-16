import { describe, expect, it } from "vitest";
import { stripToolMarkup } from "./bayda-reply";

describe("stripToolMarkup", () => {
  it("removes stray closing tags left at the end of a reply", () => {
    const raw = "What's the email on your RoutineX account?\n\n</invoke>\n</function_calls>";
    expect(stripToolMarkup(raw).trim()).toBe("What's the email on your RoutineX account?");
  });

  it("removes a whole tool-call block and keeps the text around it", () => {
    const raw =
      'Let me check.\n<function_calls>\n<invoke name="web_search">\n<parameter name="query">starpower 2027</parameter>\n</invoke>\n</function_calls>\nStarPower posts dates in the fall.';
    const out = stripToolMarkup(raw);
    expect(out).toContain("Let me check.");
    expect(out).toContain("StarPower posts dates in the fall.");
    expect(out).not.toMatch(/invoke|function_calls|parameter|web_search/);
  });

  it("leaves a normal reply exactly as it is", () => {
    const raw = "Three steps:\n\n1. Film one full run-through.\n2. Pick the video.\n3. Read the report — **about two minutes**.\n<<cta: signup>>";
    expect(stripToolMarkup(raw)).toBe(raw);
  });
});
