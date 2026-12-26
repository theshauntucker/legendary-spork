import { ArrowRight, Star } from "lucide-react";
import { awardFor } from "@/lib/award";
import type { ProgressionData } from "./types";

/**
 * What changed since last time. Every number is measured against this dancer's
 * own previous judge sheet. A flat or lower score is shown as plainly as a
 * gain, because a family that can trust the down weeks believes the up weeks.
 */
export default function SeasonProgress({ p }: { p: ProgressionData }) {
  const up = p.totalDelta > 0;
  const flat = p.totalDelta === 0;
  const sr = p.seasonReport;
  const history = Array.isArray(p.scoreHistory) ? p.scoreHistory : [];
  const hi = history.length ? Math.max(...history.map((h) => h.score)) : p.currentScore;
  const lo = history.length ? Math.min(...history.map((h) => h.score)) : p.currentScore;
  const tone = up ? "text-[#FCD34D]" : flat ? "text-white" : "text-rose-200";

  return (
    <section className="rx-card rx-card-lit rx-pad" aria-label="Since last time">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="rx-h2">{up ? "It moved" : flat ? "Holding steady" : "A step back this time"}</h2>
          <p className="mt-0.5 text-[0.84rem] text-[#A9A7B2]">{p.baselineIsSameRoutine ? "Against the last run of this routine" : "Against the last routine"}, {p.baselineDate}</p>
        </div>
        {p.isPersonalBest && <span className="rx-tag flex shrink-0 items-center gap-1"><Star className="h-3 w-3 fill-current" aria-hidden /> Personal best</span>}
      </div>

      <div className="mt-4 flex items-end gap-3 font-[family-name:var(--font-display)] tabular-nums">
        <span className="text-3xl font-semibold text-[#85838F]">{p.baselineScore}</span>
        <ArrowRight className="mb-1.5 h-5 w-5 text-[#85838F]" aria-hidden />
        <span className="text-3xl font-semibold text-white">{p.currentScore}</span>
        <span className={`ml-auto text-5xl font-semibold leading-none ${tone}`}>{up ? "+" : ""}{p.totalDelta}</span>
      </div>
      {sr?.headline && <p className="mt-4 text-[1rem] leading-relaxed text-[#ECEAF1]">{sr.headline}</p>}
      {p.awardLevelChanged && <p className="mt-2 text-[0.95rem] font-semibold text-white">{p.baselineAwardLevel} to {awardFor(p.currentScore)}</p>}

      {p.categoryDeltas?.length > 0 && (
        <ul className="mt-5 grid gap-x-6 gap-y-2.5 sm:grid-cols-2">
          {p.categoryDeltas.map((d) => (
            <li key={d.category} className="flex items-baseline justify-between gap-3 text-[0.94rem]">
              <span className="text-[#C9C6D2]">{d.category}</span>
              <span className="tabular-nums">
                <span className="text-[0.82rem] text-[#85838F]">{d.previous} to {d.current}</span>{" "}
                <span className={`font-bold ${d.direction === "up" ? "text-[#FCD34D]" : d.direction === "down" ? "text-rose-200" : "text-[#A9A7B2]"}`}>
                  {d.delta > 0 ? "+" : ""}{d.delta.toFixed(1)}
                </span>
              </span>
            </li>
          ))}
        </ul>
      )}

      {[
        { title: "What improved", list: sr?.whatImproved },
        { title: "Watch this", list: sr?.whatSlipped },
        { title: "The notes from last time", list: sr?.prioritiesLanded },
      ].map(({ title, list }) =>
        list && list.length > 0 ? (
          <div key={title} className="mt-5">
            <h3 className="text-[0.95rem] font-semibold text-white">{title}</h3>
            <ul className="mt-1.5 space-y-1.5 text-[0.95rem] leading-relaxed text-[#C9C6D2]">{list.map((t, i) => <li key={i}>{t}</li>)}</ul>
          </div>
        ) : null,
      )}

      {history.length > 1 && (
        <div className="mt-6">
          <div className="flex h-24 items-end gap-1.5" role="img" aria-label={`Scores so far: ${history.map((h) => h.score).join(", ")}`}>
            {history.map((h, i) => (
              <div key={i} className="flex min-w-0 flex-1 flex-col items-center justify-end gap-1.5 self-stretch">
                <span className={`text-[0.72rem] font-semibold tabular-nums ${i === history.length - 1 ? "text-white" : "text-[#85838F]"}`}>{h.score}</span>
                <div className={`w-full rounded-t-md ${i === history.length - 1 ? "bg-gradient-to-t from-[#EC4899] to-[#FBBF24]" : "bg-white/15"}`} style={{ height: `${18 + ((h.score - lo) / Math.max(1, hi - lo)) * 82}%` }} />
              </div>
            ))}
          </div>
          <p className="mt-2 text-[0.8rem] text-[#85838F]">First {p.firstScore}, season average {p.seasonAverage}, best {p.bestScore}</p>
        </div>
      )}

      {(sr?.nextFocus || sr?.coachNote) && (
        <div className="mt-5 border-t border-white/10 pt-4">
          {sr?.nextFocus && <p className="text-[1rem] leading-relaxed text-white"><span className="font-semibold text-[#FCD34D]">Next: </span>{sr.nextFocus}</p>}
          {sr?.coachNote && <p className="mt-2 text-[0.95rem] leading-relaxed text-[#C9C6D2]">{sr.coachNote}</p>}
        </div>
      )}
      <p className="rx-note mt-4">Scored on the same standard as every routine. No bonus for returning.</p>
    </section>
  );
}
