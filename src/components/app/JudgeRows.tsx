/** The judge sheet as four lines: category, average out of its maximum, and each judge when known. */
export default function JudgeRows({ rows }: { rows: Array<{ category: string; avg: number; max: number; judges?: number[] }> }) {
  return (
    <div className="space-y-4">
      {rows.map((r) => (
        <div key={r.category}>
          <div className="flex items-baseline justify-between gap-3">
            <span className="text-[1rem] font-medium text-white">{r.category}</span>
            <span className="tabular-nums text-white">
              <span className="text-[1.06rem] font-bold">{r.avg.toFixed(1)}</span>
              <span className="text-[0.84rem] text-[#85838F]"> / {r.max}</span>
            </span>
          </div>
          <div className="rx-bar mt-2"><span style={{ width: `${Math.min(100, (r.avg / r.max) * 100)}%` }} /></div>
          {r.judges && r.judges.length > 0 && (
            <div className="mt-1.5 flex gap-4 text-[0.78rem] tabular-nums text-[#85838F]">
              {r.judges.map((j, i) => (
                <span key={i}>Judge {i + 1} <span className="text-[#C9C6D2]">{j.toFixed(1)}</span></span>
              ))}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
