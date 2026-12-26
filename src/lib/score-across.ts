import { SCORE_BANDS, awardAt, type ScoreBands } from "@/data/score-bands";

/** The names people know, best first. */
const KNOWN = ["Diamond", "Platinum", "High Gold", "Gold", "High Silver", "Silver"];

const a = (name: string) => `${/^[AEIOU]/i.test(name) ? "an" : "a"} ${name}`;

/** Up to four different awards the same score earns, the familiar names first. */
export function acrossPicks(score: number): { award: string; company: string }[] {
  const won = SCORE_BANDS.map((c) => ({ company: c.company, award: awardAt(score, c)?.name })).filter((x): x is { company: string; award: string } => !!x.award);
  const picks: { award: string; company: string }[] = [];
  const add = (x?: { company: string; award: string }) => {
    if (x && picks.length < 4 && !picks.some((p) => p.award === x.award || p.company === x.company)) picks.push(x);
  };
  KNOWN.forEach((name) => add(won.find((x) => x.award === name)));
  won.forEach(add);
  return picks;
}

/** "A 284 is a Diamond at Encore DCS, a Platinum at EnerGy, ... and a Gold at NYCDA." */
export function acrossSentence(score: number): string {
  const p = acrossPicks(score).map((x) => `${a(x.award)} at ${x.company}`);
  if (!p.length) return `A ${score} is below the published charts.`;
  return `${/^(8|11|18)/.test(String(score)) ? "An" : "A"} ${score} is ${p.length === 1 ? p[0] : `${p.slice(0, -1).join(", ")} and ${p[p.length - 1]}`}.`;
}

/** How many differently named awards one score earns across every company. */
export const differentAwards = (score: number): number => new Set(SCORE_BANDS.map((c) => awardAt(score, c)?.name).filter(Boolean)).size;

/** Where Platinum starts, lowest first. Only companies that score out of 300 and have an award with exactly that name. */
export function platinumStarts(): { company: string; id: string; min: number; eventId?: string }[] {
  return SCORE_BANDS.filter((c) => c.outOf === 300)
    .flatMap((c) => {
      const p = c.bands.find((x) => x.name === "Platinum");
      return p ? [{ company: c.company, id: c.id, min: p.min, eventId: c.eventId }] : [];
    })
    .sort((x, y) => x.min - y.min);
}

/** How people write the names when they type them on the upload form. */
const WRITTEN: Record<string, RegExp> = {
  starquest: /star\s*quest/i,
  "encore-dcs": /encore\s*(dcs|dance)/i,
  "turn-it-up": /turn\s*it\s*up/i,
  energy: /\benergy\b/i,
  "hall-of-fame": /hall\s*of\s*fame|\bhof\b/i,
  showbiz: /show\s*biz/i,
  nycda: /\bnycda\b|new york city dance/i,
  "24seven": /24\s*[-/]?\s*(seven|7)\b/i,
  radix: /\bradix\b/i,
  velocity: /\bvelocity\b/i,
  adrenaline: /adrenaline/i,
  leap: /\bleap\b/i,
  inferno: /\binferno\b/i,
  monsters: /\bmonsters?\b/i,
  "on-stage-america": /on\s*stage america|\bosa\b/i,
  headliners: /headliners/i,
};

export const companyNamed = (typed?: string | null): ScoreBands | undefined => (typed ? SCORE_BANDS.find((c) => WRITTEN[c.id]?.test(typed)) : undefined);

/** For a report: their own competition if we have its chart, otherwise a spread of them. */
export function elsewhere(score: number, competition?: string | null): string {
  const c = companyNamed(competition);
  const won = c && awardAt(score, c);
  return c && won ? `On ${c.company}'s chart, a ${score} is ${a(won.name)} (${won.range}).` : acrossSentence(score);
}
