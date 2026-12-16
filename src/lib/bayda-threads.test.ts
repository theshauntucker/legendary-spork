import { describe, expect, it } from "vitest";
import { mergeThreads, type ChatMsg } from "./bayda-threads";

const u = (content: string): ChatMsg => ({ role: "user", content });
const a = (content: string): ChatMsg => ({ role: "assistant", content });

describe("mergeThreads", () => {
  it("saves the first exchange as it is", () => {
    expect(mergeThreads([], [u("how much is it"), a("$1.99")])).toEqual([u("how much is it"), a("$1.99")]);
  });

  it("adds only the new turn when the thread continues", () => {
    const saved = [u("how much is it"), a("$1.99")];
    const incoming = [u("how much is it"), a("$1.99"), u("and for cheer?"), a("Same price.")];
    expect(mergeThreads(saved, incoming)).toEqual(incoming);
  });

  it("keeps the earlier chat when the visitor starts a new thread", () => {
    const saved = [u("how much is it"), a("$1.99")];
    const incoming = [u("is my video private"), a("The video never leaves your phone.")];
    expect(mergeThreads(saved, incoming)).toEqual([...saved, ...incoming]);
  });

  it("still lines up when the server only received the tail of a long thread", () => {
    const saved = [u("q1"), a("a1"), u("q2"), a("a2"), u("q3"), a("a3")];
    // The route trims what it sends on; the saved row has the full history.
    const incoming = [u("q3"), a("a3"), u("q4"), a("a4")];
    expect(mergeThreads(saved, incoming)).toEqual([...saved, u("q4"), a("a4")]);
  });

  it("does not duplicate anything when the same call is saved twice", () => {
    const saved = [u("q1"), a("a1")];
    expect(mergeThreads(saved, [u("q1"), a("a1")])).toEqual(saved);
  });
});
