import { describe, it, expect } from "vitest";
import {
  cleanTag,
  decodeFirstTouch,
  encodeFirstTouch,
  firstTouchFromUrl,
  referrerHostOf,
  rollUpSources,
  sourceLabel,
} from "./attribution";

const NOW = 1_797_000_000_000;

describe("first-touch attribution", () => {
  it("reads the Instagram bio link", () => {
    const t = firstTouchFromUrl(new URLSearchParams("utm_source=instagram&utm_medium=bio"), {
      path: "/",
      referer: "https://l.instagram.com/?u=https%3A%2F%2Froutinex.org",
      now: NOW,
    });
    expect(t).toEqual({
      source: "instagram",
      medium: "bio",
      campaign: null,
      content: null,
      term: null,
      landingPath: "/",
      referrerHost: "l.instagram.com",
      at: NOW,
    });
  });

  it("reads the TikTok bio link with a campaign per reel", () => {
    const t = firstTouchFromUrl(
      new URLSearchParams("utm_source=TikTok&utm_medium=Bio&utm_campaign=Free-Report_Reel&utm_content=v2"),
      { path: "/spotlight", now: NOW }
    );
    expect(t?.source).toBe("tiktok");
    expect(t?.medium).toBe("bio");
    expect(t?.campaign).toBe("free-report_reel");
    expect(t?.content).toBe("v2");
    expect(t?.landingPath).toBe("/spotlight");
    expect(t?.referrerHost).toBeNull();
  });

  it("ignores links with no campaign tags", () => {
    expect(firstTouchFromUrl(new URLSearchParams(""))).toBeNull();
    expect(firstTouchFromUrl(new URLSearchParams("ref=DANCERJEN&welcome=free"))).toBeNull();
    expect(firstTouchFromUrl(new URLSearchParams("utm_source=%20%20"))).toBeNull();
    // content or term alone is not a source
    expect(firstTouchFromUrl(new URLSearchParams("utm_content=abc"))).toBeNull();
  });

  it("strips markup and caps length on every tag", () => {
    expect(cleanTag("<script>alert(1)</script>")).toBe("scriptalert1script");
    expect(cleanTag("a".repeat(500))).toHaveLength(80);
    expect(cleanTag("  Insta  Gram ")).toBe("insta gram");
    expect(cleanTag(42)).toBeNull();
    expect(cleanTag("'; drop table users; --")).toBe("drop table users --");
  });

  it("never reports our own site as the referrer", () => {
    expect(referrerHostOf("https://routinex.org/pricing")).toBeNull();
    expect(referrerHostOf("https://www.routinex.org/")).toBeNull();
    expect(referrerHostOf("https://www.tiktok.com/@routinex_dance")).toBe("www.tiktok.com");
    expect(referrerHostOf("not a url")).toBeNull();
    expect(referrerHostOf(null)).toBeNull();
  });

  it("survives the cookie round trip", () => {
    const t = firstTouchFromUrl(
      new URLSearchParams("utm_source=instagram&utm_medium=bio&utm_campaign=dec relaunch&utm_term=x"),
      { path: "/guides/award-levels", referer: "https://l.instagram.com/", now: Date.now() - 5000 }
    )!;
    const cookie = encodeFirstTouch(t);
    expect(decodeFirstTouch(cookie)).toEqual(t);
    // and through a cookie encoder
    expect(decodeFirstTouch(decodeURIComponent(encodeURIComponent(cookie)))).toEqual(t);
  });

  it("cleans a tampered cookie instead of trusting it", () => {
    expect(decodeFirstTouch(null)).toBeNull();
    expect(decodeFirstTouch("")).toBeNull();
    expect(decodeFirstTouch("x".repeat(5000))).toBeNull();
    expect(decodeFirstTouch("p=/&t=123")).toBeNull();
    const t = decodeFirstTouch("s=%3Cimg%20onerror%3Dx%3E&p=javascript:alert(1)&r=routinex.org&t=99999999999999999");
    expect(t?.source).toBe("img onerrorx");
    expect(t?.landingPath).toBeNull();
    expect(t?.referrerHost).toBeNull();
    expect(t?.at).toBeNull();
  });

  it("labels a source for the signup email", () => {
    expect(sourceLabel(null)).toBe("");
    expect(sourceLabel({ source: "instagram", medium: "bio", campaign: null })).toBe("instagram / bio");
    expect(sourceLabel({ source: "tiktok", medium: "bio", campaign: "reel-12" })).toBe("tiktok / bio / reel-12");
    expect(sourceLabel({ source: null, medium: "bio", campaign: null })).toBe("(no source) / bio");
  });

  it("rolls signups up by source with reports and payers", () => {
    const rows = [
      { user_id: "a", utm_source: "instagram", utm_medium: "bio", utm_campaign: null },
      { user_id: "b", utm_source: "instagram", utm_medium: "bio", utm_campaign: null },
      { user_id: "c", utm_source: "tiktok", utm_medium: "bio", utm_campaign: "reel-12" },
      { user_id: "d", utm_source: "instagram", utm_medium: "bio", utm_campaign: null },
    ];
    const accounts = new Map([
      ["a", { ranReport: true, paid: true }],
      ["b", { ranReport: true, paid: false }],
      ["c", { ranReport: false, paid: false }],
      // "d" has a row but the account is gone: still a signup, nothing else
    ]);
    expect(rollUpSources(rows, accounts)).toEqual([
      { source: "instagram", medium: "bio", campaign: "", signups: 3, ranReport: 2, paid: 1 },
      { source: "tiktok", medium: "bio", campaign: "reel-12", signups: 1, ranReport: 0, paid: 0 },
    ]);
    expect(rollUpSources([], accounts)).toEqual([]);
  });
});
