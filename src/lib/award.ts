/** Award levels on the 300 scale, and how far a score is from the next one. */
export const AWARDS = [
  { label: "Gold", min: 260 },
  { label: "High Gold", min: 270 },
  { label: "Platinum", min: 280 },
  { label: "Diamond", min: 290 },
] as const;

export type AwardLabel = (typeof AWARDS)[number]["label"];

export function awardFor(score: number): AwardLabel {
  for (let i = AWARDS.length - 1; i > 0; i--) if (score >= AWARDS[i].min) return AWARDS[i].label;
  return "Gold";
}

/** The next level up and the points to it. Null at Diamond. */
export function nextAward(score: number): { label: AwardLabel; points: number } | null {
  const next = AWARDS.find((a) => a.min > score);
  return next ? { label: next.label, points: next.min - score } : null;
}

/** "1 point from Platinum", "Top award level". Always simple arithmetic on the score. */
export function distanceLine(score: number): string {
  const next = nextAward(score);
  if (!next) return "The top award level";
  return `${next.points} ${next.points === 1 ? "point" : "points"} from ${next.label}`;
}
