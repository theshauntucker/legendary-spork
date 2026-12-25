/**
 * The routine report as a PDF (server only).
 *
 * It used to be a screenshot of the web page taken in the browser. That broke
 * on the site's colours, fell back to the print dialog, and did nothing at all
 * inside the iPhone app. This is typeset from the saved report, so it reads
 * like something to hand a teacher and works the same everywhere.
 */
import React from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { Document, Image, Page, StyleSheet, Text, View, renderToBuffer } from "@react-pdf/renderer";
import { AWARDS, awardFor, distanceLine } from "@/lib/award";
import { routineKind } from "@/lib/routine-kind";
import { C, GradBar, logoPath, registerFonts } from "@/lib/spotlight/pdf";

interface Score { category: string; max: number; avg: number; judges: number[]; feedback: string; styleNotes?: string }
interface Note { time: string; note: string; type: string; focus?: { x: number; y: number; label?: string } }
interface Fix { priority: number; item: string; impact: string; timeToFix: string; trainingTip?: string }

export interface ReportPdfInput {
  routineName: string;
  dancerName: string | null;
  style: string;
  entryType: string;
  ageGroup: string;
  duration: string | null;
  createdAt: string;
  score: number;
  scores: Score[];
  notes: Note[];
  fixes: Fix[];
  /** Still frames, if they have not been deleted yet: seconds → storage path. */
  frames: Array<{ timestamp: number; path: string }>;
  ratio?: number;
  since?: { baselineScore: number; baselineDate: string; totalDelta: number; headline?: string } | null;
}

const M = 44;
const W = 612 - M * 2;
const s = StyleSheet.create({
  page: { backgroundColor: C.bg, color: C.text, fontFamily: "Inter", fontSize: 10.5, paddingTop: 46, paddingBottom: 54, paddingHorizontal: M },
  h1: { fontFamily: "Playfair", fontWeight: 600, fontSize: 32, lineHeight: 1.12 },
  h2: { fontFamily: "Playfair", fontWeight: 600, fontSize: 20, lineHeight: 1.2 },
  body: { fontSize: 10.5, lineHeight: 1.55, color: "#D9D7E0" },
  muted: { fontSize: 9.5, lineHeight: 1.5, color: C.muted },
  card: { backgroundColor: C.panel, borderRadius: 10, padding: 14, borderWidth: 1, borderColor: C.line },
  foot: { position: "absolute", bottom: 24, left: M, right: M, flexDirection: "row", justifyContent: "space-between" },
});

const at = (time: string) => {
  const p = time.split("-")[0].trim().split(":").map(Number);
  return p.length === 2 ? p[0] * 60 + p[1] : p[0] || 0;
};

const Foot = ({ name }: { name: string }) => (
  <View style={s.foot} fixed>
    <Text style={{ fontSize: 8, color: C.faint }}>{name} · AI practice score, not an official competition score</Text>
    <Text style={{ fontSize: 8, color: C.faint }} render={({ pageNumber, totalPages }) => `routinex.org · ${pageNumber} of ${totalPages}`} />
  </View>
);

function Scale({ score, width }: { score: number; width: number }) {
  const lo = score < 270 ? 260 : 270;
  const x = Math.max(6, Math.min(width - 6, ((score - lo) / (300 - lo)) * width));
  const levels = AWARDS.filter((a) => a.min >= lo);
  return (
    <View style={{ width }}>
      <View style={{ height: 14, justifyContent: "center" }}>
        <View style={{ height: 5, borderRadius: 3, backgroundColor: C.line, flexDirection: "row", overflow: "hidden" }}>
          <View style={{ width: x * 0.5, backgroundColor: C.pink }} />
          <View style={{ width: x * 0.3, backgroundColor: C.orange }} />
          <View style={{ width: x * 0.2, backgroundColor: C.gold }} />
        </View>
        <View style={{ position: "absolute", left: x - 6, top: 1, width: 12, height: 12, borderRadius: 6, backgroundColor: "#fff" }} />
      </View>
      <View style={{ flexDirection: "row", marginTop: 4 }}>
        {levels.map((l) => (
          <Text key={l.label} style={{ width: width / levels.length, fontSize: 8.5, color: l.label === awardFor(score) ? C.gold : C.faint, fontWeight: l.label === awardFor(score) ? 600 : 400 }}>{l.label} {l.min}+</Text>
        ))}
      </View>
    </View>
  );
}

function Frame({ src, note, width, ratio, maxHeight = 400 }: { src: string; note?: Note; width: number; ratio: number; maxHeight?: number }) {
  const w = Math.min(width, maxHeight * ratio);
  const h = w / ratio;
  const d = w * 0.3;
  return (
    <View style={{ width: w, height: h, borderRadius: 8, overflow: "hidden", backgroundColor: "#000" }}>
      <Image src={src} style={{ width: w, height: h, objectFit: "cover" }} />
      {note?.focus ? (
        <View style={{ position: "absolute", left: (note.focus.x / 100) * w - d / 2, top: (note.focus.y / 100) * h - d / 2, width: d, height: d, borderRadius: d / 2, borderWidth: 1.6, borderColor: note.type === "positive" ? C.gold : C.fix }} />
      ) : null}
    </View>
  );
}

function ReportDoc({ r, imgs }: { r: ReportPdfInput; imgs: Map<number, string> }) {
  const ratio = r.ratio ?? 16 / 9;
  const tall = ratio < 1;
  const date = new Date(r.createdAt).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "America/Los_Angeles" });
  const facts = [r.dancerName, routineKind(r.style, r.entryType), r.ageGroup, r.duration].filter(Boolean).join(" · ");

  // Each note gets its own nearest frame, as on the web.
  const used = new Set<number>();
  const frameFor = r.notes.map((n) => {
    const t = at(n.time);
    const best = r.frames.map((f) => ({ f, off: Math.abs(f.timestamp - t) })).filter((c) => c.off <= 8 && imgs.has(c.f.timestamp) && !used.has(c.f.timestamp)).sort((a, b) => a.off - b.off)[0];
    if (best) used.add(best.f.timestamp);
    return best ? { src: imgs.get(best.f.timestamp)!, circled: best.off <= 1 } : null;
  });
  const heroIdx = [r.notes.findIndex((n, i) => n.type === "positive" && frameFor[i]), frameFor.findIndex(Boolean)].find((i) => i >= 0);
  const hero = heroIdx === undefined ? null : frameFor[heroIdx];

  return (
    <Document title={`${r.routineName}: ${r.score} out of 300`} author="RoutineX">
      <Page size="LETTER" style={s.page}>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
          <View style={{ flexDirection: "row", alignItems: "center" }}>
            <Image src={logoPath()} style={{ width: 26, height: 26, marginRight: 8 }} />
            <Text style={{ fontFamily: "Playfair", fontWeight: 800, fontSize: 15 }}>Routine<Text style={{ color: "#FB923C" }}>X</Text></Text>
          </View>
          <Text style={s.muted}>{date}</Text>
        </View>

        <View style={{ flexDirection: "row", marginTop: 34, gap: 24 }}>
          <View style={{ flex: 1 }}>
            <Text style={s.h1}>{r.routineName}</Text>
            <Text style={[s.muted, { marginTop: 6, fontSize: 10.5 }]}>{facts}</Text>
            <View style={{ flexDirection: "row", alignItems: "flex-end", marginTop: 22 }}>
              <Text style={{ fontFamily: "Playfair", fontWeight: 600, fontSize: 88, lineHeight: 1.08 }}>{r.score}</Text>
              <Text style={{ fontSize: 13, color: C.muted, marginLeft: 8, marginBottom: 21 }}>out of 300</Text>
            </View>
            <Text style={{ fontFamily: "Playfair", fontWeight: 600, fontSize: 24, color: C.gold, marginTop: 6 }}>{awardFor(r.score)}</Text>
            <Text style={[s.muted, { marginTop: 3, marginBottom: 12 }]}>{distanceLine(r.score)}</Text>
            <Scale score={r.score} width={hero ? (tall ? 340 : 268) : W} />
          </View>
          {hero ? <Frame src={hero.src} width={tall ? 160 : 232} ratio={ratio} maxHeight={290} /> : null}
        </View>

        <View style={[s.card, { marginTop: 26, paddingVertical: 10 }]}>
          <View style={{ flexDirection: "row", paddingBottom: 6 }}>
            <Text style={{ flex: 1, fontSize: 9, color: C.muted }}>The judge sheet</Text>
            {["Judge 1", "Judge 2", "Judge 3"].map((j) => <Text key={j} style={{ width: 62, textAlign: "right", fontSize: 9, color: C.muted }}>{j}</Text>)}
            <Text style={{ width: 82, textAlign: "right", fontSize: 9, color: C.muted }}>Average</Text>
          </View>
          {r.scores.map((c) => (
            <View key={c.category} style={{ flexDirection: "row", alignItems: "center", borderTopWidth: 1, borderTopColor: C.line, paddingVertical: 8 }}>
              <Text style={{ flex: 1, fontSize: 11.5, fontWeight: 600 }}>{c.category}</Text>
              {[0, 1, 2].map((i) => <Text key={i} style={{ width: 62, textAlign: "right", fontSize: 11, color: "#D9D7E0" }}>{c.judges?.[i] !== undefined ? c.judges[i].toFixed(1) : ""}</Text>)}
              <Text style={{ width: 82, textAlign: "right", fontSize: 12, fontWeight: 700 }}>{c.avg.toFixed(1)} <Text style={{ fontSize: 9, fontWeight: 400, color: C.faint }}>/ {c.max}</Text></Text>
            </View>
          ))}
        </View>

        {r.since ? (
          <View style={[s.card, { marginTop: 12 }]}>
            <Text style={{ fontSize: 11.5, fontWeight: 600 }}>
              Since {r.since.baselineDate}: {r.since.baselineScore} to {r.score} ({r.since.totalDelta > 0 ? "+" : ""}{r.since.totalDelta})
            </Text>
            {r.since.headline ? <Text style={[s.body, { marginTop: 4 }]}>{r.since.headline}</Text> : null}
          </View>
        ) : null}
        <Foot name={r.routineName} />
      </Page>

      {/* Everything after the cover flows, so a short section never strands a page. */}
      <Page size="LETTER" style={s.page}>
      {r.fixes.length ? (
        <View>
          <View minPresenceAhead={140}>
            <Text style={s.h2}>What to fix first</Text>
            <Text style={[s.muted, { marginTop: 3, marginBottom: 12 }]}>In order of what each one is worth, with a drill for each.</Text>
          </View>
          {r.fixes.map((f, i) => (
            <View key={i} wrap={false} style={[s.card, { flexDirection: "row", gap: 12, marginBottom: 9 }]}>
              <Text style={{ width: 24, fontFamily: "Playfair", fontWeight: 600, fontSize: 24, color: C.fix }}>{i + 1}</Text>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 12, fontWeight: 600, lineHeight: 1.35 }}>{f.item}</Text>
                <Text style={[s.muted, { marginTop: 2 }]}>{[/high/i.test(f.impact) ? "Worth the most" : /med/i.test(f.impact) ? "Worth fixing" : "Polish", f.timeToFix].filter(Boolean).join(" · ")}</Text>
                {f.trainingTip ? <Text style={[s.body, { marginTop: 5 }]}><Text style={{ fontWeight: 600, color: C.text }}>Drill: </Text>{f.trainingTip}</Text> : null}
              </View>
            </View>
          ))}
        </View>
      ) : null}

      {r.notes.length ? (
        <View style={{ marginTop: r.fixes.length ? 20 : 0 }}>
          <View minPresenceAhead={190}>
            <Text style={s.h2}>The moments</Text>
            <Text style={[s.muted, { marginTop: 3, marginBottom: 12 }]}>Gold is working. Pink is costing points. Times are from the video.</Text>
          </View>
          {r.notes.map((n, i) => {
            const fr = frameFor[i];
            return (
              <View key={i} wrap={false} style={{ flexDirection: "row", gap: 14, marginBottom: 12, paddingBottom: fr ? 0 : 10, borderBottomWidth: fr ? 0 : 1, borderBottomColor: C.line }}>
                {fr ? <Frame src={fr.src} note={fr.circled ? n : undefined} width={tall ? 92 : 190} ratio={ratio} maxHeight={170} /> : null}
                <View style={{ flex: 1 }}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 7 }}>
                    <Text style={{ fontSize: 12, fontWeight: 700 }}>{n.time}</Text>
                    <Text style={{ fontSize: 9, fontWeight: 600, color: n.type === "positive" ? C.gold : C.fix }}>{n.type === "positive" ? "Working" : "Costing points"}</Text>
                    {n.focus?.label ? <Text style={{ fontSize: 9, color: C.muted }}>{n.focus.label}</Text> : null}
                  </View>
                  <Text style={[s.body, { marginTop: 4 }]}>{n.note}</Text>
                </View>
              </View>
            );
          })}
        </View>
      ) : null}

        <View minPresenceAhead={120} style={{ marginTop: 20, marginBottom: 12 }}>
          <Text style={s.h2}>What the panel wrote</Text>
          <View style={{ marginTop: 6 }}><GradBar width={64} /></View>
        </View>
        {r.scores.map((c) => (
          <View key={c.category} style={{ marginBottom: 16 }}>
            <View style={{ flexDirection: "row", justifyContent: "space-between" }} minPresenceAhead={50}>
              <Text style={{ fontSize: 12.5, fontWeight: 600 }}>{c.category}</Text>
              <Text style={{ fontSize: 11, color: C.muted }}>{c.avg.toFixed(1)} / {c.max}</Text>
            </View>
            <Text style={[s.body, { marginTop: 4 }]}>{c.feedback}</Text>
            {c.styleNotes ? <Text style={[s.muted, { marginTop: 5 }]}>{c.styleNotes}</Text> : null}
          </View>
        ))}
        <Foot name={r.routineName} />
      </Page>
    </Document>
  );
}

export async function renderReportPdf(r: ReportPdfInput, svc: SupabaseClient): Promise<Buffer> {
  registerFonts();
  const imgs = new Map<number, string>();
  await Promise.all(
    r.frames.map(async (f) => {
      const { data } = await svc.storage.from("videos").download(f.path);
      if (data) imgs.set(f.timestamp, `data:image/jpeg;base64,${Buffer.from(await data.arrayBuffer()).toString("base64")}`);
    }),
  );
  return renderToBuffer(<ReportDoc r={r} imgs={imgs} />);
}
