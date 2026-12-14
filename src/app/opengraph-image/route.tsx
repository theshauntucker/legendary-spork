import { ImageResponse } from "next/og";

export const runtime = "edge";

// Official Solid X mark (Dec 13 2026), on black. Same geometry as public/logo.svg.
const SOLID_X =
  "data:image/svg+xml;base64," +
  btoa(
    `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 1000 1000"><defs><linearGradient id="g" gradientUnits="userSpaceOnUse" x1="500" y1="295" x2="500" y2="705"><stop offset="0" stop-color="#EC4899"/><stop offset="0.5" stop-color="#F97316"/><stop offset="1" stop-color="#FBBF24"/></linearGradient></defs><rect width="1000" height="1000" fill="#000"/><g transform="translate(500 500) scale(1.3) translate(-500 -500)" fill="none" stroke="url(#g)" stroke-linecap="round"><path d="M320 320C441 346 574 477 680 680" stroke-width="60"/><path d="M320 680C426 477 559 346 680 320" stroke-width="25"/></g></svg>`
  );

export async function GET() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "1200px",
          height: "630px",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          background: "linear-gradient(135deg, #09090b 0%, #18181b 100%)",
          fontFamily: "Georgia, serif",
          position: "relative",
          overflow: "hidden",
        }}
      >
        {/* Glow effects */}
        <div
          style={{
            position: "absolute",
            top: "50px",
            left: "100px",
            width: "500px",
            height: "500px",
            borderRadius: "50%",
            background: "rgba(147, 51, 234, 0.12)",
            filter: "blur(80px)",
          }}
        />
        <div
          style={{
            position: "absolute",
            bottom: "0",
            right: "100px",
            width: "400px",
            height: "400px",
            borderRadius: "50%",
            background: "rgba(236, 72, 153, 0.1)",
            filter: "blur(80px)",
          }}
        />

        {/* Top gradient bar */}
        <div
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            right: 0,
            height: "4px",
            background: "linear-gradient(90deg, #9333ea, #ec4899, #f59e0b)",
          }}
        />

        <div style={{ display: "flex", flexDirection: "column", padding: "80px", position: "relative" }}>
          {/* Logo */}
          <div style={{ display: "flex", alignItems: "center", gap: "12px", marginBottom: "40px" }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={SOLID_X} width={48} height={48} alt="" style={{ borderRadius: "10px" }} />
            <span style={{ fontSize: "28px", fontWeight: 700, color: "white", fontFamily: "Arial, sans-serif" }}>
              RoutineX
            </span>
          </div>

          {/* Headline */}
          <div style={{ fontSize: "64px", fontWeight: 800, color: "white", lineHeight: 1.1 }}>
            Your Dancer&apos;s
          </div>
          <div
            style={{
              fontSize: "64px",
              fontWeight: 800,
              lineHeight: 1.1,
              background: "linear-gradient(90deg, #c084fc, #f472b6, #fbbf24)",
              backgroundClip: "text",
              color: "transparent",
            }}
          >
            Secret Weapon
          </div>

          {/* Subheadline */}
          <div style={{ fontSize: "24px", color: "#a1a1aa", marginTop: "24px", fontFamily: "Arial, sans-serif" }}>
            AI video analysis for dance and cheer — an estimate for practice.
          </div>
          <div style={{ fontSize: "24px", color: "#a1a1aa", marginTop: "4px", fontFamily: "Arial, sans-serif" }}>
            Film any routine. Get a score out of 300 in about two minutes.
          </div>

          {/* CTA pill */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              marginTop: "36px",
              width: "280px",
              height: "52px",
              borderRadius: "26px",
              background: "linear-gradient(90deg, #9333ea, #ec4899, #f59e0b)",
              fontSize: "20px",
              fontWeight: 700,
              color: "white",
              fontFamily: "Arial, sans-serif",
            }}
          >
            First routine free
          </div>
        </div>

        {/* Bottom info */}
        <div
          style={{
            position: "absolute",
            bottom: "30px",
            left: "80px",
            right: "80px",
            display: "flex",
            justifyContent: "space-between",
            fontSize: "16px",
            color: "#52525b",
            fontFamily: "Arial, sans-serif",
          }}
        >
          <span>routinex.org</span>
          <span>First routine free — full reports $1.99</span>
        </div>
      </div>
    ),
    {
      width: 1200,
      height: 630,
    }
  );
}
