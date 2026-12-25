import type { NextConfig } from "next";
import { RETIRED_EVENT_IDS } from "./src/data/competitions";

const RETIRED_TO: Record<string, string> = { "press-play": "/events/pressplay", uda: "/events/uda-nationals" };

const nextConfig: NextConfig = {
  output: "standalone",
  // Spotlight PDFs render with @react-pdf/renderer inside the function;
  // keep it external and make sure the fonts + logo ship with the bundle.
  serverExternalPackages: ["@react-pdf/renderer"],
  outputFileTracingIncludes: {
    "/api/spotlight/process": ["./public/fonts/**", "./public/sunset-x-on-dark.png"],
    "/api/spotlight/pdf": ["./public/fonts/**", "./public/sunset-x-on-dark.png"],
    "/api/report-pdf": ["./public/fonts/**", "./public/sunset-x-on-dark.png"],
    "/api/score-card/[token]": ["./public/fonts/**"],
  },
  experimental: {
    serverActions: {
      bodySizeLimit: "20mb",
    },
  },
  // Coda (the social layer) was removed August 2026 — product direction is
  // pure scoring. These were live URLs; permanent-redirect them to the
  // dashboard so old bookmarks, emails, push notifications, and any indexed
  // links land somewhere useful instead of 404ing.
  async redirects() {
    const gone = [
      "/coda",
      "/feed",
      "/home",
      "/explore",
      "/find",
      "/aura",
      "/welcome",
      "/inbox",
      "/inbox/:path*",
      "/onboarding/:path*",
      "/u/:path*",
      "/threads/:path*",
      "/choreographers/:path*",
      // Last Coda pages, removed Dec 13 2026: the public studio profile
      // (not the Studio product, which lives under /studio) and the
      // competition check-in.
      "/studios/:path*",
    ];
    // Two more leftovers found Dec 15 2026, both still public: /principles
    // explained how "the feed" ranks posts (there is no feed), and
    // /design-preview was a developer page titled "Coda Design System Preview".
    const retired = [
      { source: "/principles", destination: "/our-approach" },
      { source: "/principles/:path*", destination: "/our-approach" },
      { source: "/design-preview", destination: "/" },
      // A tour of made-up data, with a revenue dashboard Studio does not have.
      { source: "/studio/demo", destination: "/studio/signup" },
    ];
    return [
      ...gone.map((source) => ({
        source,
        destination: "/dashboard",
        permanent: true,
      })),
      {
        source: "/events/:eventId/checkin",
        destination: "/events/:eventId",
        permanent: true,
      },
      ...retired.map((r) => ({ ...r, permanent: true })),
      // Event pages for competitions we could not confirm, or that repeated another entry.
      ...RETIRED_EVENT_IDS.map((id) => ({
        source: `/events/${id}`,
        destination: RETIRED_TO[id] ?? "/events",
        permanent: true,
      })),
    ];
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
    ];
  },
};

export default nextConfig;
