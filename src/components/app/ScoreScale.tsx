import { AWARDS, awardFor } from "@/lib/award";

/** Where a score sits between the award levels. Reports start in the 270s; an older 260s one widens the scale. */
export default function ScoreScale({ score }: { score: number }) {
  const lo = score < 270 ? 260 : 270;
  const levels = AWARDS.filter((a) => a.min >= lo);
  const at = Math.max(1.5, Math.min(98.5, ((score - lo) / (300 - lo)) * 100));
  const here = awardFor(score);
  return (
    <div role="img" aria-label={`${score} out of 300, ${here}`}>
      <div className="rx-scale">
        <span className="rx-scale-fill" style={{ width: `${at}%` }} />
        {levels.slice(1).map((l) => (
          <span key={l.label} className="rx-scale-tick" style={{ left: `${((l.min - lo) / (300 - lo)) * 100}%` }} />
        ))}
        <span className="rx-scale-dot" style={{ left: `${at}%` }} />
      </div>
      <div className="mt-2.5 grid text-[0.76rem] text-[#85838F]" style={{ gridTemplateColumns: `repeat(${levels.length}, 1fr)` }}>
        {levels.map((l) => (
          <span key={l.label} className={l.label === here ? "font-semibold text-[#FCD34D]" : ""}>
            {l.label} <span className="tabular-nums opacity-70">{l.min}+</span>
          </span>
        ))}
      </div>
    </div>
  );
}
