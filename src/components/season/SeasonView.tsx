import Link from "next/link";
import { ChevronRight, Lock, Plus, Star } from "lucide-react";
import Fixes from "@/components/report/Fixes";
import { AWARDS, awardFor, distanceLine } from "@/lib/award";

/**
 * A run of scores, oldest first: one dancer's season, or one routine's history.
 *
 * Every level here is the real 300-point scale (High Gold 270, Platinum 280,
 * Diamond 290). The page this replaced used a scale of its own, with levels
 * RoutineX does not award, so a 279 was told it needed 6 points to reach
 * "Platinum Star". It needs 1 to reach Platinum.
 */
export interface SeasonEntry {
  videoId: string;
  routineName: string;
  kind: string;
  competition: string | null;
  date: string;
  score: number;
  locked: boolean;
  judgeScores: Array<{ category: string; avg: number; max: number }>;
  fixes: Array<{ priority: number; item: string; impact?: string; timeToFix?: string; trainingTip?: string }>;
  nextFocus: string | null;
}

const day = (iso: string) => {
  // A plain date ("2027-01-09") is that day everywhere; do not shift it by time zone.
  const d = /^\d{4}-\d{2}-\d{2}$/.test(iso) ? new Date(`${iso}T12:00:00`) : new Date(iso);
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
};

function Chart({ entries }: { entries: SeasonEntry[] }) {
  // Drawn close to its size on a phone, so the labels stay readable there.
  const W = 360, H = 190, L = 16, GUTTER = 66, T = 26, B = 24;
  const scores = entries.map((e) => e.score);
  const lo = Math.min(270, Math.floor((Math.min(...scores) - 3) / 10) * 10);
  const right = W - GUTTER;
  const x = (i: number) => (entries.length === 1 ? (L + right) / 2 : L + (i * (right - L - 10)) / (entries.length - 1));
  const y = (s: number) => T + (1 - (s - lo) / (300 - lo)) * (H - T - B);
  const pts = entries.map((e, i) => `${x(i).toFixed(1)},${y(e.score).toFixed(1)}`);
  const best = Math.max(...scores);
  const last = entries.length - 1;
  const every = Math.max(1, Math.ceil(entries.length / 4));
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="block w-full" role="img" aria-label={`Scores over time: ${entries.map((e) => `${e.score} on ${day(e.date)}`).join(", ")}`}>
      <defs>
        <linearGradient id="sv-line" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#9333EA" /><stop offset=".5" stopColor="#EC4899" /><stop offset="1" stopColor="#FBBF24" /></linearGradient>
        <linearGradient id="sv-fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#EC4899" stopOpacity=".26" /><stop offset="1" stopColor="#EC4899" stopOpacity="0" /></linearGradient>
      </defs>
      {AWARDS.filter((a) => a.min >= lo).map((a) => (
        <g key={a.label}>
          <line x1={0} x2={right} y1={y(a.min)} y2={y(a.min)} stroke="rgba(255,255,255,.14)" strokeDasharray="2 5" />
          <text x={right + 7} y={y(a.min) + 4} fontSize="11.5" fill="#A9A7B2">{a.label}</text>
        </g>
      ))}
      {entries.length > 1 && (
        <>
          <path d={`M${pts.join(" L")} L${x(last)},${H - B} L${x(0)},${H - B} Z`} fill="url(#sv-fill)" />
          {/* A gradient cannot paint a perfectly flat line, so equal scores get a plain one. */}
          <polyline points={pts.join(" ")} fill="none" stroke={new Set(scores).size > 1 ? "url(#sv-line)" : "#EC4899"} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
        </>
      )}
      {entries.map((e, i) => (
        <g key={e.videoId}>
          <circle cx={x(i)} cy={y(e.score)} r={e.score === best ? 5 : 3.6} fill={e.score === best ? "#FBBF24" : "#fff"} stroke="#120F14" strokeWidth="2" />
          {(entries.length <= 6 || i === last || i === 0 || e.score === best) && <text x={x(i)} y={y(e.score) - 10} textAnchor={i === 0 && entries.length > 1 ? "start" : "middle"} dx={i === 0 && entries.length > 1 ? -8 : 0} fontSize="13.5" fontWeight="700" fill="#fff">{e.score}</text>}
          {((i % every === 0 && last - i >= every) || i === last) && <text x={x(i)} y={H - 5} textAnchor={i === 0 && entries.length > 1 ? "start" : "middle"} dx={i === 0 && entries.length > 1 ? -8 : 0} fontSize="11.5" fill="#A9A7B2">{day(e.date)}</text>}
        </g>
      ))}
    </svg>
  );
}

export default function SeasonView({ title, sub, entries, addHref }: { title: string; sub: string; entries: SeasonEntry[]; addHref: string }) {
  const scores = entries.map((e) => e.score);
  const best = Math.max(...scores);
  const latest = entries[entries.length - 1];
  const change = entries.length > 1 ? latest.score - entries[0].score : null;
  const average = Math.round(scores.reduce((a, b) => a + b, 0) / scores.length);

  const cats = new Map<string, { sum: number; max: number; n: number }>();
  for (const e of entries)
    for (const c of e.judgeScores) {
      const m = cats.get(c.category) ?? { sum: 0, max: c.max, n: 0 };
      m.sum += c.avg;
      m.n += 1;
      cats.set(c.category, m);
    }
  const averages = [...cats].map(([category, m]) => ({ category, avg: m.sum / m.n, max: m.max })).sort((a, b) => b.avg / b.max - a.avg / a.max);
  const fixes = [...entries].reverse().find((e) => e.fixes.length)?.fixes.slice(0, 3) ?? [];

  return (
    <div className="rx-screen">
      <h1 className="rx-h1">{title}</h1>
      <p className="rx-sub mt-1.5">{sub}</p>

      <section className="rx-card rx-card-lit rx-pad mt-5">
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="text-[0.88rem] text-[#C9C6D2]">Best score</p>
            <p className="font-[family-name:var(--font-display)] text-[4.4rem] font-semibold leading-[0.98] tracking-[-0.04em] tabular-nums">{best}</p>
          </div>
          <div className="pb-1.5 text-right">
            <p className="font-[family-name:var(--font-display)] text-[1.35rem] font-semibold leading-tight text-[#FCD34D]">{awardFor(best)}</p>
            <p className="mt-0.5 text-[0.86rem] text-[#C9C6D2]">{distanceLine(best)}</p>
          </div>
        </div>
        <div className="mt-4"><Chart entries={entries} /></div>
        <dl className="mt-3 grid grid-cols-3 gap-3 border-t border-white/10 pt-4 text-[0.84rem] text-[#A9A7B2]">
          <div><dt>Runs scored</dt><dd className="mt-0.5 text-[1.15rem] font-bold tabular-nums text-white">{entries.length}</dd></div>
          <div><dt>Average</dt><dd className="mt-0.5 text-[1.15rem] font-bold tabular-nums text-white">{average}</dd></div>
          <div><dt>Since the first</dt><dd className={`mt-0.5 text-[1.15rem] font-bold tabular-nums ${change && change > 0 ? "text-[#FCD34D]" : "text-white"}`}>{change === null ? "One run so far" : change > 0 ? `+${change}` : change}</dd></div>
        </dl>
      </section>

      <Link href={addHref} className="rx-btn rx-btn-main rx-block mt-4"><Plus className="h-5 w-5" aria-hidden /> Score the next run</Link>

      {(latest.nextFocus || fixes.length > 0) && (
        <section className="mt-9">
          <h2 className="rx-h2">Work on this next</h2>
          {latest.nextFocus && <p className="rx-sub mt-1.5 !text-[#E3E1E9]">{latest.nextFocus}</p>}
          {fixes.length > 0 && <div className="mt-3.5"><Fixes items={fixes.map((f) => ({ priority: f.priority, item: f.item, impact: f.impact ?? "", timeToFix: f.timeToFix ?? "", trainingTip: f.trainingTip }))} /></div>}
        </section>
      )}

      {averages.length > 0 && (
        <section className="mt-9">
          <h2 className="rx-h2">Where the points are</h2>
          <p className="rx-sub mt-1 !text-[0.92rem]">Season averages, strongest first.</p>
          <div className="rx-card rx-pad mt-3.5 space-y-4">
            {averages.map((c) => (
              <div key={c.category}>
                <div className="flex items-baseline justify-between gap-3">
                  <span className="font-medium">{c.category}</span>
                  <span className="tabular-nums"><span className="font-bold">{c.avg.toFixed(1)}</span><span className="text-[0.84rem] text-[#85838F]"> / {c.max}</span></span>
                </div>
                <div className="rx-bar mt-2"><span style={{ width: `${Math.min(100, (c.avg / c.max) * 100)}%` }} /></div>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="mt-9">
        <h2 className="rx-h2">Every run</h2>
        <div className="rx-list mt-3.5">
          {[...entries].reverse().map((e) => (
            <Link key={e.videoId} href={`/analysis/${e.videoId}`} className="rx-row">
              <span className="w-[3.4rem] shrink-0 font-[family-name:var(--font-display)] text-[1.55rem] font-semibold leading-none tabular-nums">{e.score}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold">{e.competition || e.routineName}</span>
                <span className="block truncate text-[0.84rem] text-[#A9A7B2]">{[awardFor(e.score), day(e.date), e.competition ? e.routineName : e.kind].filter(Boolean).join(" · ")}</span>
              </span>
              {e.score === best && entries.length > 1 && <Star className="h-4 w-4 shrink-0 fill-[#FBBF24] text-[#FBBF24]" aria-label="Best score" />}
              {e.locked && <Lock className="h-4 w-4 shrink-0 text-[#FCD34D]" aria-label="Free sample" />}
              <ChevronRight className="h-5 w-5 shrink-0 text-[#85838F]" aria-hidden />
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
