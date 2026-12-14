"use client";

import { Children, useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

/**
 * The horizontal rail of annotated frames, with a way to move through it.
 * Swipe works as before; the dots show where you are and the arrows step one
 * frame at a time for anyone on a mouse. Smooth scrolling is skipped when
 * the visitor prefers reduced motion.
 */
export default function MoveRail({ children }: { children: ReactNode }) {
  const rail = useRef<HTMLDivElement>(null);
  const count = Children.count(children);
  const [active, setActive] = useState(0);

  useEffect(() => {
    const el = rail.current;
    if (!el) return;
    let raf = 0;
    const measure = () => {
      raf = 0;
      const items = Array.from(el.children) as HTMLElement[];
      if (!items.length) return;
      if (el.scrollLeft >= el.scrollWidth - el.clientWidth - 4) { setActive(items.length - 1); return; }
      let best = 0;
      let bestDist = Infinity;
      items.forEach((it, i) => {
        const d = Math.abs(it.offsetLeft - el.scrollLeft);
        if (d < bestDist) { bestDist = d; best = i; }
      });
      setActive(best);
    };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(measure); };
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => { el.removeEventListener("scroll", onScroll); if (raf) cancelAnimationFrame(raf); };
  }, []);

  const go = useCallback((i: number) => {
    const el = rail.current;
    if (!el) return;
    const item = el.children[Math.max(0, Math.min(el.children.length - 1, i))] as HTMLElement | undefined;
    if (!item) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollTo({ left: item.offsetLeft, behavior: still ? "auto" : "smooth" });
  }, []);

  return (
    <div>
      <div ref={rail} className="st-rail -mr-5 pr-5 sm:-mr-8 sm:pr-8">{children}</div>
      {count > 1 && (
        <div className="mt-5 flex items-center justify-between gap-6">
          <div className="flex items-center gap-1.5">
            {Array.from({ length: count }, (_, i) => (
              <button key={i} type="button" onClick={() => go(i)} aria-label={`Go to frame ${i + 1} of ${count}`} aria-current={i === active ? "true" : undefined} className="st-rail-dot">
                <span />
              </button>
            ))}
          </div>
          <div className="hidden gap-2 sm:flex">
            <button type="button" onClick={() => go(active - 1)} disabled={active === 0} aria-label="Previous frame" className="st-rail-btn"><ChevronLeft className="h-5 w-5" aria-hidden /></button>
            <button type="button" onClick={() => go(active + 1)} disabled={active === count - 1} aria-label="Next frame" className="st-rail-btn"><ChevronRight className="h-5 w-5" aria-hidden /></button>
          </div>
        </div>
      )}
    </div>
  );
}
