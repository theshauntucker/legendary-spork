"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Lock, Maximize2, X } from "lucide-react";
import Portal from "@/components/app/Portal";
import type { AnalysisFrame, TimelineNote } from "./types";

/** "0:05" or "0:10-0:15" → seconds (the start of a range). */
function seconds(time: string): number {
  const parts = time.split("-")[0].trim().split(":").map(Number);
  return parts.length === 2 ? parts[0] * 60 + parts[1] : parts[0] || 0;
}

/** Give each note its own nearest frame. No two notes share a picture. */
export function matchFrames(notes: TimelineNote[], frames: AnalysisFrame[] | undefined): Array<AnalysisFrame | undefined> {
  const used = new Set<number>();
  return notes.map((n) => {
    const at = seconds(n.time);
    const best = (frames ?? [])
      .map((frame) => ({ frame, off: Math.abs(frame.timestamp - at) }))
      .filter((c) => c.off <= 8 && !used.has(c.frame.timestamp))
      .sort((a, b) => a.off - b.off)[0];
    if (best) used.add(best.frame.timestamp);
    return best?.frame;
  });
}

/**
 * The frame with the judge's circle. The circle is placed by percent, so the
 * frame is never cropped to fit. `zoom` closes in on the circled spot: it stays
 * where it is and everything grows around it, so the circle is still right.
 */
function Marked({ frame, note, ratio, zoom = 1, className = "" }: { frame: AnalysisFrame; note: TimelineNote; ratio?: number; zoom?: number; className?: string }) {
  const circled = note.focus && Math.abs(frame.timestamp - seconds(note.time)) <= 1;
  return (
    // The space is held before the picture arrives, so the page never jumps.
    <span className={`rx-marked ${className}`} style={ratio ? { aspectRatio: ratio } : undefined}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={frame.url} alt={`The routine at ${note.time}${note.focus?.label ? `, ${note.focus.label} circled` : ""}`} loading="lazy" style={circled && zoom > 1 ? { transform: `scale(${zoom})`, transformOrigin: `${note.focus!.x}% ${note.focus!.y}%` } : undefined} />
      {circled && note.focus && (
        <span className="rx-circle" data-good={note.type === "positive" || undefined} style={{ left: `${note.focus.x}%`, top: `${note.focus.y}%`, ...(ratio && ratio >= 1 ? { width: "24%" } : {}) }} />
      )}
    </span>
  );
}

const Kind = ({ note }: { note: TimelineNote }) => (
  <span className={`rx-kind ${note.type === "positive" ? "rx-kind-good" : ""}`}>{note.type === "positive" ? "Working" : "Costing points"}</span>
);

/** Placeholder text under a blur. The real words are never sent for a locked report. */
export function Blurred({ children }: { children: React.ReactNode }) {
  return <span aria-hidden className="pointer-events-none select-none blur-[5px]">{children}</span>;
}

/** One note, large: the open one on a free sample. */
export function OpenMoment({ note, frame, ratio, zoom }: { note: TimelineNote; frame?: AnalysisFrame; ratio?: number; zoom?: number }) {
  const tall = !!ratio && ratio < 1;
  return (
    <article className={`rx-card ${tall && frame ? "flex" : ""}`}>
      {frame && <Marked frame={frame} note={note} ratio={ratio} zoom={tall ? 1 : zoom} className={tall ? "w-[44%] max-w-[15rem] shrink-0 self-start" : "w-full"} />}
      <div className="min-w-0 flex-1 p-4 sm:p-5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[0.95rem] font-bold tabular-nums text-white">{note.time}</span>
          <Kind note={note} />
        </div>
        {note.focus?.label && <p className="mt-2 text-[0.84rem] text-[#A9A7B2] first-letter:uppercase">{note.focus.label}</p>}
        <p className="mt-1.5 text-[1rem] leading-relaxed text-[#ECEAF1]">{note.note}</p>
      </div>
    </article>
  );
}

/**
 * Upright videos sit beside their note; wide ones sit above it, so neither the
 * picture nor the words end up squeezed on a phone.
 */
export default function Moments({ notes, frames, ratio, zoom, onLocked }: { notes: TimelineNote[]; frames?: AnalysisFrame[]; ratio?: number; zoom?: number; onLocked?: () => void }) {
  const tall = !!ratio && ratio < 1;
  const matched = useMemo(() => matchFrames(notes, frames), [notes, frames]);
  const [at, setAt] = useState<number | null>(null);
  const viewable = useMemo(() => notes.map((n, i) => (matched[i] && !n.locked ? i : -1)).filter((i) => i >= 0), [notes, matched]);

  const step = useCallback(
    (d: number) => setAt((cur) => (cur === null ? cur : viewable[(viewable.indexOf(cur) + d + viewable.length) % viewable.length])),
    [viewable],
  );
  useEffect(() => {
    if (at === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setAt(null);
      if (e.key === "ArrowRight") step(1);
      if (e.key === "ArrowLeft") step(-1);
    };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [at, step]);

  const open = at === null ? null : { note: notes[at], frame: matched[at]! };

  return (
    <>
      <ol className="space-y-3">
        {notes.map((n, i) => {
          const frame = matched[i];
          return (
            <li key={i} className={`rx-card ${frame ? (tall ? "flex" : "sm:flex") : ""}`}>
              {frame && (
                <button
                  type="button"
                  onClick={() => (n.locked ? onLocked?.() : setAt(i))}
                  aria-label={n.locked ? `Unlock the note at ${n.time}` : `See the frame at ${n.time} larger`}
                  className={`relative block shrink-0 self-start ${tall ? "w-[38%] max-w-[12rem]" : "w-full sm:w-[46%]"}`}
                >
                  <Marked frame={frame} note={n} ratio={ratio} zoom={tall ? 1 : zoom} className="w-full" />
                  {!n.locked && (
                    <span className="absolute bottom-1.5 right-1.5 flex h-7 w-7 items-center justify-center rounded-full bg-black/60 text-white"><Maximize2 className="h-3.5 w-3.5" aria-hidden /></span>
                  )}
                </button>
              )}
              <div className="min-w-0 flex-1 p-3.5 sm:p-5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[0.92rem] font-bold tabular-nums text-white">{n.time}</span>
                  <Kind note={n} />
                  {n.locked && <Lock className="ml-auto h-4 w-4 text-[#FCD34D]" aria-hidden />}
                </div>
                {n.focus?.label && <p className="mt-1.5 text-[0.8rem] leading-snug text-[#A9A7B2] first-letter:uppercase">{n.focus.label}</p>}
                {n.locked ? (
                  <button type="button" onClick={onLocked} className="mt-1.5 block max-h-[6.2rem] overflow-hidden text-left text-[0.92rem] leading-relaxed text-[#C9C6D2]" aria-label={`Unlock the note at ${n.time}`}>
                    <Blurred>{n.note}</Blurred>
                  </button>
                ) : (
                  <p className="mt-1.5 text-[0.95rem] leading-relaxed text-[#E3E1E9]">{n.note}</p>
                )}
              </div>
            </li>
          );
        })}
      </ol>

      {open && (
        <Portal>
        <div className="rx-viewer" role="dialog" aria-modal="true" aria-label={`The routine at ${open.note.time}`} onClick={() => setAt(null)} data-print-hide>
          <button type="button" className="rx-viewer-x" aria-label="Close" onClick={() => setAt(null)}><X className="h-6 w-6" /></button>
          <div className="rx-viewer-in" onClick={(e) => e.stopPropagation()}>
            <Marked frame={open.frame} note={open.note} className="rx-marked-fit" />
            <div className="mx-auto w-full max-w-xl px-5 pt-4">
              <div className="flex items-center gap-2">
                <span className="font-bold tabular-nums text-white">{open.note.time}</span>
                <Kind note={open.note} />
                {viewable.length > 1 && (
                  <span className="ml-auto flex gap-1">
                    <button type="button" className="app-icon-btn bg-white/10" aria-label="Previous moment" onClick={() => step(-1)}><ChevronLeft className="h-5 w-5" /></button>
                    <button type="button" className="app-icon-btn bg-white/10" aria-label="Next moment" onClick={() => step(1)}><ChevronRight className="h-5 w-5" /></button>
                  </span>
                )}
              </div>
              <p className="mt-2 text-[1rem] leading-relaxed text-[#ECEAF1]">{open.note.note}</p>
            </div>
          </div>
        </div>
        </Portal>
      )}
    </>
  );
}
