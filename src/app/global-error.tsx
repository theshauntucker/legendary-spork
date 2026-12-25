"use client";

/** Only shows when the page frame itself failed, so it brings its own styles. */
export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="en">
      <body style={{ margin: 0, background: "#09090B", color: "#fff", fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif", minHeight: "100svh", display: "grid", placeItems: "center", textAlign: "center", padding: 24, boxSizing: "border-box" }}>
        <title>RoutineX didn&apos;t load</title>
        <div style={{ maxWidth: 420 }}>
          <h1 style={{ fontFamily: "Georgia, serif", fontSize: 40, lineHeight: 1.1, margin: 0 }}>That didn&apos;t load</h1>
          <p style={{ color: "#A1A1AA", fontSize: 17, lineHeight: 1.55, margin: "18px 0 28px" }}>Your reports are safe. Try again, and if it keeps happening, email danceroutinex@gmail.com.</p>
          <button type="button" onClick={reset} style={{ border: 0, borderRadius: 999, padding: "15px 28px", fontSize: 16, fontWeight: 700, color: "#fff", background: "linear-gradient(100deg,#9333EA,#EC4899 50%,#F59E0B)", cursor: "pointer" }}>Try again</button>
        </div>
      </body>
    </html>
  );
}
