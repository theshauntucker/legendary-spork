/**
 * How a Spotlight report is laid out, shared by the web page and the PDF so
 * the two always show the same picture.
 */
import { dancerCrops, frameAspect, type Crop } from "./landmarks";
import type { SpotlightFrame, SpotlightMoment, SpotlightReport } from "./types";

/**
 * The picture on the cover: her best moment, not simply the first. The report
 * lists strengths in order, so the first strength that has a frame with
 * coaching lines on it is the one she will want to see.
 */
export function heroMoment(report: SpotlightReport, has: (frame: number) => boolean): SpotlightMoment | undefined {
  for (const s of report.strengths) {
    if (s.frame == null || !has(s.frame)) continue;
    const m = report.moments.find((x) => x.frame === s.frame);
    if (m) return m;
  }
  return report.moments.find((m) => has(m.frame)) ?? report.moments[0];
}

/** One crop per frame the report shows, all the same size. */
export function reportCrops(report: SpotlightReport, frames: SpotlightFrame[]): Record<number, Crop> {
  const used = new Set<number>(report.moments.map((m) => m.frame));
  report.strengths.forEach((s) => s.frame != null && used.add(s.frame));
  return dancerCrops(
    [...used].flatMap((i) => (frames[i] ? [{ i, pose: frames[i].pose, aspect: frameAspect(frames[i].w, frames[i].h) }] : [])),
  );
}

/**
 * Report text quotes frame numbers ("frame 17"), so every moment says which
 * frame it is. Without that the reader cannot find the picture being discussed.
 */
export function momentLabel(idx: number, frame: number, time: string): string {
  return `Moment ${idx + 1} · frame ${frame} · ${time}`;
}
