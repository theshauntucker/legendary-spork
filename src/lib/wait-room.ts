/**
 * The one question asked while a routine is being scored, and where its answer
 * lives in the report. Shared by the waiting screen (which asks it) and the
 * locked sample report (which points at the part that answers it).
 *
 * Wording is about the routine, never "her" or "your child": the person
 * holding the phone is as often the dancer as the parent.
 */
export type WaitRoomKey = "gap" | "technique" | "performance" | "choreo" | "ready";

export const WAIT_ROOM_CHOICES: Array<{ key: WaitRoomKey; label: string; answer: string }> = [
  { key: "gap", label: "What's costing points?", answer: "The ranked fixes answer that, biggest one first." },
  { key: "technique", label: "Is the technique clean?", answer: "The panel's Technique notes answer that, with the moments marked." },
  { key: "performance", label: "Does it read from the judges' table?", answer: "The panel's Performance notes answer that." },
  { key: "choreo", label: "Is the choreography scoring?", answer: "The panel's Choreography notes answer that." },
  { key: "ready", label: "Is it ready to compete?", answer: "The ranked fixes show what to clean up before the next competition." },
];

/** Labels used before Dec 24 2026, so earlier answers still resolve. */
const EARLIER: Record<string, WaitRoomKey> = {
  "Is her technique clean?": "technique",
  "Does she sell it on stage?": "performance",
  "Is the choreography scoring well?": "choreo",
  "Are we competition-ready?": "ready",
  "What's costing us points?": "gap",
};

export function waitRoomChoice(saved: string | null | undefined): { label: string; answer: string } | null {
  if (!saved) return null;
  const hit =
    WAIT_ROOM_CHOICES.find((c) => c.label === saved) ??
    WAIT_ROOM_CHOICES.find((c) => c.key === EARLIER[saved]);
  return hit ? { label: hit.label, answer: hit.answer } : null;
}
