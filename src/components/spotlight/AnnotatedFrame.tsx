import { STATUS_COLOR, arcPath, layoutLabels, momentPrimitives, type Primitive } from "@/lib/spotlight/annotations";
import type { Annotation } from "@/lib/spotlight/types";
import { FULL_FRAME, type Crop, type Pose } from "@/lib/spotlight/landmarks";
import type { CSSProperties } from "react";

/**
 * A frame with the coaching lines drawn on it. Pure SVG over an <img>, so it
 * scales to any width and prints crisp. Works in server components.
 *
 * `draw` is for the marketing pages: inside a [data-reveal] block the lines
 * trace in, in drawing order, when the frame scrolls into view (stage.css).
 * It only adds class names and a per-mark delay step — with no script, with
 * reduced motion, in print and in reports the frame is fully drawn.
 *
 * `crop` shows part of the frame (see dancerCrops): the picture and the lines
 * share one coordinate system, so they stay locked together.
 */
export default function AnnotatedFrame({
  src, pose, annotations, w, h, className, skeleton = true, alt = "", draw = false, crop = FULL_FRAME,
}: {
  src: string; pose: Pose | null; annotations: Annotation[]; w: number; h: number; className?: string; skeleton?: boolean; alt?: string; draw?: boolean; crop?: Crop;
}) {
  const W = w || 1024, H = h || Math.round((w || 1024) * 9 / 16);
  const aspect = W / H;
  const prims: Primitive[] = pose ? momentPrimitives(pose, annotations, aspect, skeleton) : [];
  // What is on screen, in the frame's own pixels. Type and strokes scale with it.
  const vx = crop.x * W, vy = crop.y * H, vw = crop.w * W, vh = crop.h * H;
  const zoomed = crop !== FULL_FRAME;
  const fs = zoomed ? vw / 30 : Math.max(13, Math.min(18, W / 56));
  const sw = zoomed ? vw / 430 : W / 520;
  const boxes = layoutLabels(prims, { at: (p) => ({ x: p.x * W, y: p.y * H }), view: { x: vx, y: vy, w: vw, h: vh }, fontSize: fs });
  const ink = (i: number, extra = "") => (draw ? { className: `st-ink${extra}`, style: { "--i": i } as CSSProperties } : {});
  return (
    <div className={`relative overflow-hidden bg-black ${draw ? "st-draw " : ""}${className ?? ""}`} style={{ aspectRatio: `${Math.round(vw)} / ${Math.round(vh)}` }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt={alt} width={W} height={H} loading={draw ? "lazy" : undefined} decoding="async" className={zoomed ? "absolute max-w-none" : "absolute inset-0 h-full w-full object-cover"} style={zoomed ? { width: `${100 / crop.w}%`, height: `${100 / crop.h}%`, left: `${(-100 * crop.x) / crop.w}%`, top: `${(-100 * crop.y) / crop.h}%` } : undefined} draggable={false} />
      <svg viewBox={`${vx} ${vy} ${vw} ${vh}`} className="absolute inset-0 h-full w-full" preserveAspectRatio="none" aria-hidden>
        {prims.map((p, i) => {
          const col = STATUS_COLOR[p.status];
          switch (p.kind) {
            case "line":
              return <line key={i} {...ink(i, p.dashed ? "" : " st-ink-line")} pathLength={draw && !p.dashed ? 1 : undefined} x1={p.a.x * W} y1={p.a.y * H} x2={p.b.x * W} y2={p.b.y * H} stroke={col} strokeWidth={(p.width ?? 2) * sw} strokeDasharray={p.dashed ? `${5 * sw} ${4 * sw}` : draw ? "1" : undefined} strokeLinecap="round" opacity={p.status === "note" && !p.dashed ? 0.55 : 0.95} />;
            case "dot":
              return <circle key={i} {...ink(i)} cx={p.p.x * W} cy={p.p.y * H} r={(p.r ?? 3) * sw} fill={col} opacity={p.status === "note" ? 0.7 : 1} />;
            case "arc":
              return <path key={i} {...ink(i)} d={arcPath(p.c.x * W, p.c.y * H, p.r * H, p.start, p.end)} stroke={col} strokeWidth={2 * sw} fill="none" />;
            case "ghost": {
              const d = p.pts.map((q, k) => `${k === 0 ? "M" : "L"} ${(q.x * W).toFixed(1)} ${(q.y * H).toFixed(1)}`).join(" ");
              const e = p.pts[p.pts.length - 1];
              return (
                <g key={i} {...ink(i + 6)}>
                  <path d={d} stroke={col} strokeWidth={9 * sw} strokeLinecap="round" strokeLinejoin="round" fill="none" opacity={0.22} />
                  <path d={d} stroke={col} strokeWidth={2.2 * sw} strokeLinecap="round" strokeDasharray={`${6 * sw} ${5 * sw}`} fill="none" opacity={0.95} />
                  <circle cx={e.x * W} cy={e.y * H} r={6 * sw} fill={col} opacity={0.28} />
                  <circle cx={e.x * W} cy={e.y * H} r={3 * sw} fill={col} />
                </g>
              );
            }
            case "arrow": {
              const ax = p.a.x * W, ay = p.a.y * H, bx = p.b.x * W, by = p.b.y * H;
              const dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L, hd = 7 * sw;
              return (
                <g key={i} {...ink(i + 6)}>
                  <line x1={ax} y1={ay} x2={bx - ux * hd} y2={by - uy * hd} stroke={col} strokeWidth={2.2 * sw} strokeLinecap="round" />
                  <path d={`M ${bx} ${by} L ${bx - ux * hd * 1.8 + uy * hd * 0.9} ${by - uy * hd * 1.8 - ux * hd * 0.9} L ${bx - ux * hd * 1.8 - uy * hd * 0.9} ${by - uy * hd * 1.8 + ux * hd * 0.9} Z`} fill={col} />
                </g>
              );
            }
            case "label": {
              const { x, y, w: tw } = boxes[i];
              return (
                <g key={i} {...ink(i + 4, " st-ink-label")}>
                  <rect x={x} y={y} width={tw} height={fs + 12} rx={6} fill="#09090B" opacity={0.84} />
                  <rect x={x} y={y} width={3} height={fs + 12} rx={1.5} fill={col} />
                  <text x={x + 10} y={y + fs + 2} fill="#fff" fontSize={fs} fontWeight={600} fontFamily="Inter, system-ui, sans-serif">{p.text}</text>
                </g>
              );
            }
          }
        })}
      </svg>
    </div>
  );
}
