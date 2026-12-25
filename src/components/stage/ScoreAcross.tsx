"use client";

import Link from "next/link";
import { useEffect, useState, type CSSProperties } from "react";
import { SCORE_BANDS, awardAt, onScale, scoreText } from "@/data/score-bands";
import { useQuietCorner } from "@/lib/quiet-corner";
import { acrossSentence } from "@/lib/score-across";

const LOW = 250;
const clamp = (n: number) => Math.min(300, Math.max(LOW, n));

/**
 * One score, every competition. Set the number and each row says what that
 * company calls it, from its own published rules (src/data/score-bands.ts).
 * Rendered at 284 on the server so the answer is there before any script.
 */
export default function ScoreAcross({ start = 284, limit, more }: { start?: number; limit?: number; more?: boolean }) {
  const [score, setScore] = useState(start);
  // The chat bubble would sit on the award names.
  const card = useQuietCorner<HTMLDivElement>();

  useEffect(() => {
    // A report links here with its own score.
    const q = Number(new URLSearchParams(window.location.search).get("score"));
    if (q >= LOW && q <= 300) setScore(Math.round(q));
  }, []);

  const rows = limit ? SCORE_BANDS.slice(0, limit) : SCORE_BANDS;
  const at = { "--at": `${((score - LOW) / (300 - LOW)) * 100}%` } as CSSProperties;

  return (
    <div ref={card} className="st-card p-5 sm:p-8">
      <div className="flex items-center justify-between gap-4">
        <button type="button" onClick={() => setScore((s) => clamp(s - 1))} className="st-rail-btn shrink-0 text-xl" aria-label="One point lower">−</button>
        <p className="text-center">
          <span className="st-num block text-[5.25rem] text-white sm:text-[6.5rem]">{score}</span>
          <span className="text-sm text-zinc-400">out of 300</span>
        </p>
        <button type="button" onClick={() => setScore((s) => clamp(s + 1))} className="st-rail-btn shrink-0 text-xl" aria-label="One point higher">+</button>
      </div>
      <input type="range" min={LOW} max={300} step={1} value={score} onChange={(e) => setScore(Number(e.target.value))} className="st-range mt-3" style={at} aria-label="Score out of 300" />
      <p className="mt-3 text-pretty text-center text-[1.05rem] leading-relaxed text-zinc-200" aria-live="polite">{acrossSentence(score)}</p>

      <ul className="mt-7 grid gap-x-10 sm:grid-cols-2">
        {rows.map((c) => {
          const won = awardAt(score, c);
          const rung = won ? c.bands.indexOf(won) : c.bands.length;
          return (
            <li key={c.id} className="border-t border-white/10 py-3.5">
              <div className="flex items-baseline justify-between gap-4">
                <span className="min-w-0 text-[0.95rem] text-zinc-300">
                  {c.eventId ? <Link href={`/events/${c.eventId}`} className="font-semibold text-white underline-offset-4 hover:underline">{c.company}</Link> : <span className="font-semibold text-white">{c.company}</span>}
                  {c.outOf !== 300 && <span className="ml-1.5 text-xs text-zinc-500">{scoreText(onScale(score, c))} of {c.outOf}</span>}
                </span>
                <span className={`shrink-0 text-right font-semibold ${rung === 0 ? "text-amber-300" : won ? "text-white" : "text-zinc-500"}`}>{won ? won.name : "Below the chart"}</span>
              </div>
              <div className="st-rungs mt-2.5" aria-hidden>
                {c.bands.map((x, i) => <i key={x.name} data-on={i >= rung ? "" : undefined} />)}
              </div>
            </li>
          );
        })}
      </ul>
      {more && (
        <Link href={`/guides/scoring-by-company?score=${score}`} className="mt-4 flex min-h-11 items-center justify-center text-[0.95rem] font-semibold text-white underline decoration-white/30 underline-offset-4">
          See all {SCORE_BANDS.length} competitions and their full charts
        </Link>
      )}
    </div>
  );
}
