import { describe, expect, it } from "vitest";
import { mergeThreads, type ChatMsg } from "./bayda-threads";

const u = (content: string): ChatMsg => ({ role: "user", content });
const a = (content: string): ChatMsg => ({ role: "assistant", content });

describe("mergeThreads", () => {
  it("saves the first exchange as it is", () => {
    expect(mergeThreads([], [u("how much is it")], a("$1.99"))).toEqual([u("how much is it"), a("$1.99")]);
  });

  it("adds only the new turn when the thread continues", () => {
    const saved = [u("how much is it"), a("$1.99")];
    expect(mergeThreads(saved, [u("how much is it"), a("$1.99"), u("and for cheer?")], a("Same price."))).toEqual([
      ...saved,
      u("and for cheer?"),
      a("Same price."),
    ]);
  });

  it("keeps the earlier chat when the visitor starts a new thread", () => {
    const saved = [u("how much is it"), a("$1.99")];
    expect(mergeThreads(saved, [u("is my video private")], a("It never leaves your phone."))).toEqual([
      ...saved,
      u("is my video private"),
      a("It never leaves your phone."),
    ]);
  });

  it("still lines up when the server only received the tail of a long thread", () => {
    const saved = [u("q1"), a("a1"), u("q2"), a("a2"), u("q3"), a("a3")];
    expect(mergeThreads(saved, [u("q3"), a("a3"), u("q4")], a("a4"))).toEqual([...saved, u("q4"), a("a4")]);
  });

  it("keeps the newest question when two turns in a row end in the same apology", () => {
    const sorry = a("Sorry — I lost that one.");
    const saved = [u("q1"), sorry];
    expect(mergeThreads(saved, [u("q1"), sorry, u("q2")], sorry)).toEqual([u("q1"), sorry, u("q2"), sorry]);
  });

  it("matches a long reply the route cut to 4000 characters on the way back in", () => {
    const long = a("x".repeat(5000));
    const saved = [u("q1"), long];
    const sentBack = [u("q1"), a("x".repeat(4000)), u("q2")];
    expect(mergeThreads(saved, sentBack, a("a2"))).toEqual([u("q1"), long, u("q2"), a("a2")]);
  });
});
