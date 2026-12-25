import fs from "node:fs";
import path from "node:path";
import { ImageResponse } from "next/og";
import { distanceLine } from "@/lib/award";
import type { SharedRoutine } from "@/lib/shared-score";
import { routineKind } from "@/lib/routine-kind";

/**
 * The picture of a score: a link preview (1200×630) and a story (1080×1920).
 * Drawn from the saved judge sheet. No name, no age, no frame of a dancer.
 */
const FONTS = [
  { file: "Inter-Medium.ttf", name: "Inter", weight: 500 as const },
  { file: "Inter-SemiBold.ttf", name: "Inter", weight: 600 as const },
  { file: "PlayfairDisplay-SemiBold.ttf", name: "Playfair", weight: 600 as const },
  { file: "PlayfairDisplay-ExtraBold.ttf", name: "Playfair", weight: 800 as const },
];

async function fonts() {
  const base = process.env.NEXT_PUBLIC_SITE_URL || process.env.NEXT_PUBLIC_BASE_URL || "https://routinex.org";
  return Promise.all(
    FONTS.map(async (f) => {
      const local = path.join(process.cwd(), "public", "fonts", f.file);
      const data = fs.existsSync(local)
        ? fs.readFileSync(local)
        : Buffer.from(await (await fetch(`${base}/fonts/${f.file}`)).arrayBuffer());
      return { name: f.name, data, weight: f.weight, style: "normal" as const };
    }),
  );
}

// The official Solid X mark, same geometry as public/logo.svg.
const X = `data:image/svg+xml;base64,${Buffer.from(
  `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="240" viewBox="290 290 420 420"><defs><linearGradient id="g" gradientUnits="userSpaceOnUse" x1="500" y1="295" x2="500" y2="705"><stop offset="0" stop-color="#EC4899"/><stop offset="0.5" stop-color="#F97316"/><stop offset="1" stop-color="#FBBF24"/></linearGradient></defs><g fill="none" stroke="url(#g)" stroke-linecap="round"><path d="M320 320C441 346 574 477 680 680" stroke-width="60"/><path d="M320 680C426 477 559 346 680 320" stroke-width="25"/></g></svg>`,
).toString("base64")}`;

const Mark = ({ s }: { s: number }) => (
  <div style={{ display: "flex", alignItems: "center", gap: s * 0.36 }}>
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img src={X} width={s} height={s} alt="" />
    <div style={{ display: "flex", fontFamily: "Playfair", fontWeight: 800, fontSize: s * 0.82, color: "#fff", letterSpacing: "-0.01em" }}>
      Routine<span style={{ color: "#FB923C" }}>X</span>
    </div>
  </div>
);

function Scale({ score, w, h }: { score: number; w: number; h: number }) {
  const lo = score < 270 ? 260 : 270;
  const at = Math.max(0.02, Math.min(1, (score - lo) / (300 - lo)));
  return (
    <div style={{ display: "flex", position: "relative", width: w, height: h, borderRadius: h, background: "rgba(255,255,255,.13)" }}>
      <div style={{ display: "flex", width: w * at, height: h, borderRadius: h, background: "linear-gradient(90deg,#9333EA,#EC4899 45%,#F97316 75%,#FBBF24)" }} />
      <div style={{ display: "flex", position: "absolute", left: w * at - h * 1.3, top: -h * 0.8, width: h * 2.6, height: h * 2.6, borderRadius: h * 2, background: "#fff" }} />
    </div>
  );
}

function Rows({ r, w, f }: { r: SharedRoutine; w: number; f: number }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", width: w, gap: f * 0.95 }}>
      {r.categories.slice(0, 4).map((c) => (
        <div key={c.category} style={{ display: "flex", flexDirection: "column", gap: f * 0.4 }}>
          <div style={{ display: "flex", justifyContent: "space-between", fontFamily: "Inter", fontWeight: 500, fontSize: f, color: "#E9E7EE" }}>
            <span>{c.category}</span>
            <span style={{ color: "#A9A7B2" }}>{`${c.avg.toFixed(1)} / ${c.max}`}</span>
          </div>
          <div style={{ display: "flex", width: w, height: f * 0.24, borderRadius: f, background: "rgba(255,255,255,.12)" }}>
            <div style={{ display: "flex", width: w * Math.min(1, c.avg / c.max), height: f * 0.24, borderRadius: f, background: "linear-gradient(90deg,#EC4899,#FBBF24)" }} />
          </div>
        </div>
      ))}
    </div>
  );
}

const LIGHT = "radial-gradient(circle at 50% -8%, rgba(249,115,22,.42) 0%, rgba(236,72,153,.17) 32%, rgba(9,9,11,0) 62%)";

export async function scoreCardImage(r: SharedRoutine, kind: "preview" | "story"): Promise<ImageResponse> {
  const headers = { "Cache-Control": "public, max-age=86400, s-maxage=604800" };
  if (kind === "story") {
    return new ImageResponse(
      (
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", width: 1080, height: 1920, padding: "120px 110px 110px", backgroundColor: "#09090B", backgroundImage: LIGHT, color: "#fff" }}>
          <Mark s={76} />
          <div style={{ display: "flex", marginTop: 120, fontFamily: "Inter", fontWeight: 600, fontSize: 46, color: "#E9E7EE" }}>{routineKind(r.style, r.entryType) || "Routine"}</div>
          <div style={{ display: "flex", marginTop: 6, fontFamily: "Playfair", fontWeight: 600, fontSize: 390, lineHeight: 1, letterSpacing: "-0.04em" }}>{String(r.score)}</div>
          <div style={{ display: "flex", marginTop: 18, fontFamily: "Inter", fontWeight: 500, fontSize: 40, color: "#A9A7B2" }}>out of 300</div>
          <div style={{ display: "flex", marginTop: 56, fontFamily: "Playfair", fontWeight: 600, fontSize: 88, color: "#FBBF24" }}>{r.award}</div>
          <div style={{ display: "flex", marginTop: 52 }}><Scale score={r.score} w={860} h={16} /></div>
          <div style={{ display: "flex", marginTop: 34, fontFamily: "Inter", fontWeight: 500, fontSize: 36, color: "#D6D4DC" }}>{distanceLine(r.score)}</div>
          <div style={{ display: "flex", marginTop: 84 }}><Rows r={r} w={860} f={36} /></div>
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", marginTop: "auto", gap: 16 }}>
            <div style={{ display: "flex", fontFamily: "Inter", fontWeight: 600, fontSize: 44 }}>routinex.org</div>
            <div style={{ display: "flex", fontFamily: "Inter", fontWeight: 500, fontSize: 28, color: "#85838F" }}>AI practice score, not an official competition score</div>
          </div>
        </div>
      ),
      { width: 1080, height: 1920, fonts: await fonts(), headers },
    );
  }
  return new ImageResponse(
    (
      <div style={{ display: "flex", width: 1200, height: 630, padding: "64px 72px", backgroundColor: "#09090B", backgroundImage: "radial-gradient(circle at 24% -10%, rgba(249,115,22,.42) 0%, rgba(236,72,153,.16) 38%, rgba(9,9,11,0) 70%)", color: "#fff" }}>
        <div style={{ display: "flex", flexDirection: "column", width: 540 }}>
          <Mark s={50} />
          <div style={{ display: "flex", marginTop: 54, fontFamily: "Inter", fontWeight: 600, fontSize: 32, color: "#D6D4DC" }}>{routineKind(r.style, r.entryType) || "Routine"}</div>
          <div style={{ display: "flex", alignItems: "flex-end", gap: 22, marginTop: 2 }}>
            <div style={{ display: "flex", fontFamily: "Playfair", fontWeight: 600, fontSize: 210, lineHeight: 1, letterSpacing: "-0.04em" }}>{String(r.score)}</div>
            <div style={{ display: "flex", marginBottom: 34, fontFamily: "Inter", fontWeight: 500, fontSize: 32, color: "#A9A7B2" }}>/ 300</div>
          </div>
          <div style={{ display: "flex", marginTop: 22, fontFamily: "Playfair", fontWeight: 600, fontSize: 56, color: "#FBBF24" }}>{r.award}</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "center", marginLeft: "auto", width: 440 }}>
          <Rows r={r} w={440} f={27} />
          <div style={{ display: "flex", marginTop: 44, fontFamily: "Inter", fontWeight: 500, fontSize: 18, color: "#85838F" }}>AI practice score, not an official competition score</div>
        </div>
      </div>
    ),
    { width: 1200, height: 630, fonts: await fonts(), headers },
  );
}
