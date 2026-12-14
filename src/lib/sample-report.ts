/**
 * FREE SAMPLE REPORT — what a new family sees before they pay (Dec 13 2026).
 *
 * A new account's first routine is scored in full and saved in full. Until it
 * is unlocked, every page that shows it goes through redactForSample() ON THE
 * SERVER, so the locked words never reach the browser — the blur on screen is
 * laid over placeholder letters, not over the real note.
 *
 * What the sample shows, on purpose:
 *   - the score, the award level and the whole judge sheet (the hook)
 *   - every timestamp, every frame and every circle (proof it is their dancer)
 *   - ONE note in full — a positive one when there is one (proof of detail)
 *   - how many notes and fixes are waiting, and how big each fix is
 *
 * What unlocks: the wording of every other note, the fixes and their drills,
 * and the written feedback for all four categories.
 */

export interface SampleFlags {
  is_sample?: boolean | null;
  unlocked_at?: string | null;
}

/** True while a sample report has not been unlocked. */
export function isLockedSample(row: SampleFlags | null | undefined): boolean {
  return !!row?.is_sample && !row?.unlocked_at;
}

const FILL = "routinexscoresthewholeroutinelikeapanelofjudges";

/**
 * Same shape, none of the meaning: every letter and digit is swapped for a
 * filler letter, spaces and punctuation stay. Blurred, it looks like the real
 * paragraph; un-blurred in dev tools, it says nothing.
 */
export function maskText(text: unknown): string {
  const s = typeof text === "string" ? text : "";
  let i = 0;
  return s.replace(/[A-Za-z0-9]/g, (c) => {
    const f = FILL[i++ % FILL.length];
    return c >= "A" && c <= "Z" ? f.toUpperCase() : f;
  });
}

function firstSentence(text: string): string {
  const m = text.match(/^[\s\S]*?[.!?](?=\s|$)/);
  return (m ? m[0] : text).trim();
}

type Obj = Record<string, unknown>;

/**
 * The numbers of a judge sheet and nothing else. Any page other than the report
 * itself that shows a locked sample (routine history, dancer season) must pass
 * the scores through this, or the written feedback rides along in the payload.
 */
export function scoresOnly(judgeScores: unknown): Obj[] {
  const cats = Array.isArray(judgeScores) ? (judgeScores as Obj[]) : [];
  return cats.map((c) => ({ category: c.category, avg: c.avg, max: c.max, judges: c.judges }));
}

export interface SampleSummary {
  noteCount: number;
  lockedNoteCount: number;
  fixCount: number;
  highImpactFixes: number;
}

/**
 * Redact the three written parts of a report for a locked sample.
 * Returns new arrays — never mutates what was read from the database.
 */
export function redactForSample(input: {
  judgeScores: unknown;
  timelineNotes: unknown;
  improvementPriorities: unknown;
}): {
  judgeScores: Obj[];
  timelineNotes: Obj[];
  improvementPriorities: Obj[];
  summary: SampleSummary;
} {
  const cats = Array.isArray(input.judgeScores) ? (input.judgeScores as Obj[]) : [];
  const notes = Array.isArray(input.timelineNotes) ? (input.timelineNotes as Obj[]) : [];
  const fixes = Array.isArray(input.improvementPriorities) ? (input.improvementPriorities as Obj[]) : [];

  // The numbers stay. The first category keeps its opening sentence so the
  // parent can hear the judge's voice; everything after it is locked.
  const judgeScores = cats.map((c, i) => {
    const feedback = typeof c.feedback === "string" ? c.feedback : "";
    const open = i === 0 ? firstSentence(feedback) : "";
    const rest = i === 0 ? feedback.slice(open.length).trim() : feedback;
    return {
      ...c,
      feedback: open,
      feedbackMasked: maskText(rest),
      styleNotes: undefined,
      locked: true,
    };
  });

  // One full note: the first positive one, else the first note.
  let freeIdx = notes.findIndex((n) => n && n.type === "positive");
  if (freeIdx < 0) freeIdx = 0;
  const timelineNotes = notes.map((n, i) =>
    i === freeIdx ? { ...n, locked: false } : { ...n, note: maskText(n?.note), locked: true }
  );

  // Fixes keep their rank, size and time — the words and the drill are locked.
  const improvementPriorities = fixes.map((f) => ({
    ...f,
    item: maskText(f?.item),
    trainingTip: f?.trainingTip ? maskText(f.trainingTip) : undefined,
    locked: true,
  }));

  return {
    judgeScores,
    timelineNotes,
    improvementPriorities,
    summary: {
      noteCount: notes.length,
      lockedNoteCount: Math.max(0, notes.length - (notes.length ? 1 : 0)),
      fixCount: fixes.length,
      highImpactFixes: fixes.filter((f) => /high/i.test(String(f?.impact ?? ""))).length,
    },
  };
}
