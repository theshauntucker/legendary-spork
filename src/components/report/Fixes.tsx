import { Lock } from "lucide-react";
import { Blurred } from "./Moments";
import type { ImprovementItem } from "./types";

const worth = (impact: string) => (/high/i.test(impact) ? "Worth the most" : /med/i.test(impact) ? "Worth fixing" : "Polish");

/** The fixes in order of what they are worth, each with its drill. */
export default function Fixes({ items, onLocked }: { items: ImprovementItem[]; onLocked?: () => void }) {
  return (
    <ol className="rx-list">
      {items.map((f, i) => {
        const body = (
          <>
            <span className="rx-num">{i + 1}</span>
            <span className="min-w-0 flex-1">
              <span className="block text-[1.02rem] font-semibold leading-snug text-white">{f.locked ? <Blurred>{f.item}</Blurred> : f.item}</span>
              <span className="mt-1.5 flex flex-wrap items-center gap-2 text-[0.82rem] text-[#A9A7B2]">
                <span className={`rx-kind ${/high/i.test(f.impact) ? "" : "rx-kind-soft"}`}>{worth(f.impact)}</span>
                {f.timeToFix && <span>{f.timeToFix}</span>}
              </span>
              {f.trainingTip && (
                <span className="mt-2.5 block text-[0.94rem] leading-relaxed text-[#C9C6D2]">
                  {f.locked ? <Blurred>{f.trainingTip}</Blurred> : <><span className="font-semibold text-white">Drill: </span>{f.trainingTip}</>}
                </span>
              )}
            </span>
            {f.locked && <Lock className="h-4 w-4 shrink-0 text-[#FCD34D]" aria-hidden />}
          </>
        );
        return (
          <li key={f.priority ?? i} className={i ? "border-t border-white/[0.06]" : ""}>
            {f.locked ? (
              <button type="button" onClick={onLocked} aria-label={`Unlock fix ${i + 1}`} className="flex max-h-[9.5rem] w-full items-start gap-3.5 overflow-hidden p-4 text-left">{body}</button>
            ) : (
              <div className="flex items-start gap-3.5 p-4 sm:p-5">{body}</div>
            )}
          </li>
        );
      })}
    </ol>
  );
}
