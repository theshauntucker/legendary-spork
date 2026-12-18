/**
 * Scoring model order. One definition, used by the scoring route and by the
 * daily summary (which reports when a backup model had to step in).
 *
 * OUTAGE Aug 27 2026: hardcoding "claude-opus-5" broke every analysis — that
 * model was not available on this account. So the model is never a single
 * hardcoded name: it is a list tried in order, and a model the account rejects
 * falls through to the next one instead of failing the customer's report.
 *
 *   1. SCORING_MODEL (Vercel env) — set it to trial a model with no deploy
 *   2. claude-fable-5-2 — Fable vision, the strongest eye available (Dec 13 2026).
 *      If this account cannot use it the API rejects the model and the chain
 *      drops to Opus in the same request — no report is lost to the upgrade.
 *   3. claude-opus-5-5 — current Opus; Spotlight has run on it since Oct 9 2026
 *   4. claude-opus-4-8 — the long-standing known-good scorer
 *
 * The model that actually answered is saved on every analysis in
 * score_integrity.model, so "which model scored this?" always has an answer.
 */
export const SCORING_MODELS: string[] = Array.from(
  new Set([process.env.SCORING_MODEL, "claude-fable-5-2", "claude-opus-5-5", "claude-opus-4-8"].filter(Boolean) as string[])
);
