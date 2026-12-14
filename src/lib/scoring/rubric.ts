/**
 * EVIDENCE RUBRIC — scoring engine "rubric-v2" (Dec 2026).
 *
 * WHY THIS EXISTS
 * ---------------
 * Until now the model picked the judge numbers itself. From Sep 10 to Dec 11
 * 2026 that collapsed into a default: 35 of 47 reports landed 270-275, twelve
 * reports from ten different customers carried the SAME judge sheet
 * (32/31/32 · 31.2/32.2/31.2 · 18/18/18 · 9/9/9 → 271), and one mom got 271
 * for three different dancers. The written feedback was specific to each
 * routine; the number was not. Telling the model "typical = High Gold" and
 * "pick the tier first" gave it a safe place to park, and it parked there.
 *
 * WHAT CHANGED
 * ------------
 * The model no longer picks a score, a tier, or a judge number. It rates a
 * list of specific, style-appropriate criteria from what is visible in the
 * frames — an anchored level plus a count of clean frames vs frames with a
 * visible fault — and THIS FILE turns those observations into the judge
 * sheet. Two routines only get the same number if a judge saw the same
 * things in both.
 *
 * Nothing here adds points for effort, loyalty or re-submitting. Same
 * observations in, same score out.
 */

import { STYLE_CRITERIA, ENTRY_TYPE_CRITERIA } from "@/lib/dance-criteria";

export const SCORING_ENGINE = "rubric-v3";

export type RubricCategory = "Technique" | "Performance" | "Choreography" | "Overall Impression";

export const RUBRIC_CATEGORIES: RubricCategory[] = [
  "Technique",
  "Performance",
  "Choreography",
  "Overall Impression",
];

const CATEGORY_MAX: Record<RubricCategory, number> = {
  Technique: 35,
  Performance: 35,
  Choreography: 20,
  "Overall Impression": 10,
};

export interface RubricCriterion {
  id: string;
  category: RubricCategory;
  label: string;
}

export interface RubricRating {
  id: string;
  level: number;
  clean: number;
  faults: number;
  evidence?: string;
}

function trimLabel(s: string): string {
  const t = s.trim().replace(/\s+/g, " ");
  return t.length > 110 ? `${t.slice(0, 107)}...` : t;
}

/**
 * The criteria a routine is rated on. Built from the style rubric so a tap
 * solo and a cheer team are judged on different things.
 */
export function buildCriteria(style: string, entryType: string): RubricCriterion[] {
  const sc = STYLE_CRITERIA[style] || STYLE_CRITERIA["Jazz"];
  const et = ENTRY_TYPE_CRITERIA[entryType] || ENTRY_TYPE_CRITERIA["Solo"];
  const out: RubricCriterion[] = [];

  sc.techniqueEmphasis.slice(0, 4).forEach((label, i) =>
    out.push({ id: `T${i + 1}`, category: "Technique", label: trimLabel(label) })
  );
  out.push({
    id: "TD",
    category: "Technique",
    label: "Difficulty of the skills attempted, measured against this age division",
  });

  sc.performanceEmphasis.slice(0, 4).forEach((label, i) =>
    out.push({ id: `P${i + 1}`, category: "Performance", label: trimLabel(label) })
  );

  sc.choreographyEmphasis.slice(0, 4).forEach((label, i) =>
    out.push({ id: `C${i + 1}`, category: "Choreography", label: trimLabel(label) })
  );

  out.push({ id: "O1", category: "Overall Impression", label: "Polish — how finished and rehearsed the routine looks" });
  out.push({ id: "O2", category: "Overall Impression", label: "Memorability — moments a judge would still remember after the session" });
  out.push({ id: "O3", category: "Overall Impression", label: "Competition readiness for this age division" });

  // Group entries: timing/unison is judged under Technique and the group's
  // spatial design under Choreography, as the entry-type notes already say.
  if (et.additionalMetrics[0]) out.push({ id: "TG", category: "Technique", label: trimLabel(et.additionalMetrics[0]) });
  if (et.additionalMetrics[1]) out.push({ id: "CG", category: "Choreography", label: trimLabel(et.additionalMetrics[1]) });

  return out;
}

/** The instruction block that replaces every "pick a number / pick a tier" instruction. */
export function rubricPromptBlock(criteria: RubricCriterion[], frameCount: number, ageGroup: string): string {
  const lines = RUBRIC_CATEGORIES.map((cat) => {
    const rows = criteria
      .filter((c) => c.category === cat)
      .map((c) => `  ${c.id}  ${c.label}`)
      .join("\n");
    return `${cat}:\n${rows}`;
  }).join("\n");

  return `
━━ HOW THIS ROUTINE IS SCORED — READ BEFORE YOU WRITE ANYTHING ━━
You do NOT choose a score, an award level, or any judge numbers. Those are
computed from your ratings below. Your job is to report what the frames show,
criterion by criterion, as precisely as a judge marking a sheet.

Rate EVERY criterion in this list:

${lines}

THE STANDARD: rate against a well-trained competitive dancer in the ${ageGroup}
division at a regional competition — the standard a real judge at that table
uses. A "fault" is something a judge would mark for a dancer of THIS age and
level, not the distance between this dancer and a professional or an older
division. A ${ageGroup} dancer is not faulted for lacking a Senior's extension,
power or maturity. Do not fault the setting either: a studio rehearsal, practice
clothes, no costume, no audience and no stage lighting are not faults, and they
are not evidence of a weak performance. Judge the dancing.

For each criterion return:
  "level"  — a whole number 1-5 from this ladder:
       1 = breaks down or is not shown: the element is missing, or falls apart
           when attempted
       2 = developing: below what this division's judges expect — a fault they
           would mark shows in most frames where the element appears (bent
           knees, sickled feet, dropped chest, blank face, broken unison,
           unfinished shapes)
       3 = solid: what a trained dancer in this division normally shows —
           correct in most frames, with a fault that comes back more than once
       4 = strong: above the division norm — clean in nearly every frame where
           it appears; at most one small, isolated fault
       5 = exceptional: clean in every frame AND clearly beyond what this age
           division normally shows — the thing a judge would circle on the sheet
  "clean"  — how many of the ${frameCount} frames show this criterion done cleanly
  "faults" — how many of the ${frameCount} frames show a visible fault in it
       (frames where the criterion is not visible count toward neither)
  "evidence" — under 25 words: the timestamps and what you saw there

RULES FOR RATING
- Rate each criterion on its own. A routine is never the same level across the
  board: real routines mix 2s, 3s and 4s, and the strongest and weakest
  criterion in a category are usually at least one level apart. If you are about
  to give every criterion in a category the same level, look at the frames
  again and find which one is actually best and which is actually worst.
- 3 is not a safe default. Use it only when you can name the recurring fault.
  If you cannot name a fault that repeats, the criterion is a 4. If the fault is
  in most frames, it is a 2.
- 5 is real and must be used when earned, and so is 1. Do not hold back a 5 to
  seem rigorous, and do not avoid a 1 or 2 to be kind. Kindness goes in the
  words of your feedback, never in a level.
- "Difficulty" (TD) is about what is attempted, not how cleanly: 2 = below what
  the division normally shows, 3 = typical for the division, 4 = above it,
  5 = skills normally seen one division up or at nationals.
- The counts must come from the frames. Count them; do not estimate from the
  level.
- If a criterion cannot be judged from still frames at all (for example the
  sound of taps), rate what IS visible of it and say so in the evidence.

In your written feedback, timeline notes and priorities: do NOT state a point
total, a score, or an award level (Gold, High Gold, Platinum, Diamond), and do
not predict one. The report adds the numbers from your ratings. Describe what
you see and what to work on.
`;
}

/** The JSON the model must return for the rubric, as a schema hint. */
export function rubricSchemaHint(criteria: RubricCriterion[]): string {
  const rows = criteria
    .map((c) => `    { "id": "${c.id}", "level": <1-5>, "clean": <frames>, "faults": <frames>, "evidence": "<timestamps + what you saw>" }`)
    .join(",\n");
  return `"rubric": [\n${rows}\n  ]`;
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

function clamp(n: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, n));
}

/**
 * One criterion's strength on a continuous 1-5.4 scale: the level, moved up or
 * down inside that level by the share of frames that were clean.
 */
export function criterionStrength(r: { level: number; clean: number; faults: number }): number {
  const level = clamp(Math.round(Number(r.level) || 0), 1, 5);
  const clean = Math.max(0, Number(r.clean) || 0);
  const faults = Math.max(0, Number(r.faults) || 0);
  const seen = clean + faults;
  const cleanShare = seen >= 2 ? clean / seen : 0.5;
  return clamp(level - 0.4 + 0.8 * cleanShare, 1, 5.4);
}

/**
 * Strength (1-5.4) → percent of the category's points.
 *
 * SCALE "rubric-v3" (Dec 13 2026, Shaun's call): every RoutineX report lands
 * above 270. The reportable window is 271-300, and the whole window is used:
 *
 *   1.0 "breaks down"  → 90.3%  → 271  (High Gold, bottom)
 *   2.0 "developing"   → 91.8%  → 275  (High Gold)
 *   3.0 "solid"        → 93.8%  → 281  (Platinum, low)
 *   4.0 "strong"       → 96.4%  → 289  (Platinum, top)
 *   5.0 "exceptional"  → 98.9%  → 297  (Diamond)
 *
 * The NUMBER a routine gets is still computed only from what the judge saw:
 * same observations in, same score out, no bonus for anything. What changed
 * is the ruler, not the measuring. A routine that is strong across the sheet
 * reaches the 290s; a routine with faults in most frames sits in the low 270s.
 *
 * This table is the ONE place the scale lives. To move the floor or the
 * spread, change these rows and bump SCORING_ENGINE so old and new sheets are
 * never compared as if they were on the same ruler.
 */
const STRENGTH_TO_PERCENT: Array<[number, number]> = [
  [1.0, 90.3],
  [2.0, 91.8],
  [3.0, 93.8],
  [4.0, 96.4],
  [5.0, 98.9],
  [5.4, 100.0],
];

export function strengthToPercent(strength: number): number {
  const s = clamp(strength, 1, 5.4);
  for (let i = 1; i < STRENGTH_TO_PERCENT.length; i++) {
    const [x0, y0] = STRENGTH_TO_PERCENT[i - 1];
    const [x1, y1] = STRENGTH_TO_PERCENT[i];
    if (s <= x1) return y0 + ((s - x0) / (x1 - x0)) * (y1 - y0);
  }
  return 100;
}

/**
 * The three judges read the same sheet with a different eye, the way a real
 * panel does: one weighs the weakest elements most, one weighs them evenly, one
 * weighs the strongest most. When every criterion is rated alike the three
 * agree exactly — the spread only exists where the routine is uneven.
 */
const JUDGE_LEAN = [-1, 0, 1] as const;
const LEAN_WEIGHT = 0.5;

function judgeStrength(strengths: number[], lean: number): number {
  if (strengths.length === 0) return 3;
  const mean = strengths.reduce((s, x) => s + x, 0) / strengths.length;
  if (lean === 0) return mean;
  let wSum = 0;
  let total = 0;
  for (const s of strengths) {
    const side = s > mean ? 1 : s < mean ? -1 : 0;
    const w = 1 + LEAN_WEIGHT * (side === lean ? 1 : 0);
    wSum += w;
    total += w * s;
  }
  return total / wSum;
}

export interface RubricResult {
  ok: boolean;
  reason?: string;
  engine: typeof SCORING_ENGINE;
  ratings: RubricRating[];
  categoryStrength: Record<string, number>;
  levelCounts: Record<string, number>;
  missing: string[];
}

/** Pull a usable rating list out of whatever the model returned. */
export function readRatings(raw: unknown, criteria: RubricCriterion[]): { ratings: RubricRating[]; missing: string[] } {
  const byId = new Map<string, RubricRating>();
  const list: unknown[] = Array.isArray(raw)
    ? raw
    : raw && typeof raw === "object"
      ? Object.entries(raw as Record<string, unknown>).map(([id, v]) =>
          v && typeof v === "object" ? { id, ...(v as object) } : { id, level: v }
        )
      : [];
  for (const item of list) {
    if (!item || typeof item !== "object") continue;
    const o = item as Record<string, unknown>;
    const id = String(o.id ?? "").trim().toUpperCase();
    const level = Number(o.level);
    if (!id || !Number.isFinite(level) || level < 1 || level > 5) continue;
    byId.set(id, {
      id,
      level: Math.round(level),
      clean: Math.max(0, Math.round(Number(o.clean) || 0)),
      faults: Math.max(0, Math.round(Number(o.faults) || 0)),
      evidence: typeof o.evidence === "string" ? o.evidence.slice(0, 300) : undefined,
    });
  }
  const ratings: RubricRating[] = [];
  const missing: string[] = [];
  for (const c of criteria) {
    const r = byId.get(c.id.toUpperCase());
    if (r) ratings.push(r);
    else missing.push(c.id);
  }
  return { ratings, missing };
}

/**
 * Turn the model's ratings into the judge sheet. Mutates analysis.judgeScores
 * (judges, avg, max) and leaves the written feedback untouched.
 *
 * Fails (ok:false) rather than guessing when the ratings are unusable — a
 * report with invented numbers is exactly what this engine exists to prevent.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function applyRubricScores(analysis: any, criteria: RubricCriterion[]): RubricResult {
  const { ratings, missing } = readRatings(analysis?.rubric, criteria);
  const base: RubricResult = {
    ok: false,
    engine: SCORING_ENGINE,
    ratings,
    categoryStrength: {},
    levelCounts: {},
    missing,
  };

  // Every category needs at least two rated criteria, and no more than a
  // quarter of the sheet may be missing.
  if (missing.length > Math.floor(criteria.length / 4)) {
    return { ...base, reason: `rubric incomplete: missing ${missing.join(", ")}` };
  }
  const byId = new Map(ratings.map((r) => [r.id, r]));
  for (const cat of RUBRIC_CATEGORIES) {
    const n = criteria.filter((c) => c.category === cat && byId.has(c.id.toUpperCase())).length;
    if (n < 2) return { ...base, reason: `rubric incomplete: ${cat} has ${n} rated criteria` };
  }

  if (!Array.isArray(analysis.judgeScores)) analysis.judgeScores = [];
  // The model sometimes shortens a category name ("Overall"). Map it back so
  // its written feedback stays attached to the right row of the sheet.
  for (const c of analysis.judgeScores) {
    if (!c || typeof c.category !== "string") continue;
    const k = c.category.trim().toLowerCase();
    const match = RUBRIC_CATEGORIES.find((cat) => cat.toLowerCase() === k || cat.toLowerCase().split(" ")[0] === k.split(" ")[0]);
    if (match) c.category = match;
  }
  // Every category must come with written feedback — a number with no words
  // under it is not a report.
  for (const cat of RUBRIC_CATEGORIES) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const entry = analysis.judgeScores.find((c: any) => c && c.category === cat);
    if (!entry || String(entry.feedback ?? "").trim().length < 40) {
      return { ...base, reason: `no written feedback for ${cat}` };
    }
  }
  const levelCounts: Record<string, number> = {};
  for (const r of ratings) levelCounts[String(r.level)] = (levelCounts[String(r.level)] ?? 0) + 1;

  const categoryStrength: Record<string, number> = {};
  for (const cat of RUBRIC_CATEGORIES) {
    const strengths = criteria
      .filter((c) => c.category === cat)
      .map((c) => byId.get(c.id.toUpperCase()))
      .filter((r): r is RubricRating => !!r)
      .map(criterionStrength);

    const max = CATEGORY_MAX[cat];
    const judges = JUDGE_LEAN.map((lean) =>
      round1(clamp((strengthToPercent(judgeStrength(strengths, lean)) / 100) * max, 0, max))
    );
    const avg = round1(judges.reduce((s, j) => s + j, 0) / judges.length);
    categoryStrength[cat] = Math.round((strengths.reduce((s, x) => s + x, 0) / strengths.length) * 100) / 100;

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let entry = analysis.judgeScores.find((c: any) => c && c.category === cat);
    if (!entry) continue; // unreachable — feedback check above guarantees it
    entry.max = max;
    entry.judges = judges;
    entry.avg = avg;
  }

  // Keep the sheet in the published category order.
  analysis.judgeScores.sort(
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (a: any, b: any) => RUBRIC_CATEGORIES.indexOf(a.category) - RUBRIC_CATEGORIES.indexOf(b.category)
  );

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const perJudge = analysis.judgeScores.reduce((s: number, c: any) => s + (Number(c.avg) || 0), 0);
  analysis.totalScore = Math.round(perJudge * 3);

  return { ...base, ok: true, categoryStrength, levelCounts };
}
