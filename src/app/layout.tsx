import type { Metadata, Viewport } from "next";
import { Analytics } from "@vercel/analytics/react";
import { SpeedInsights } from "@vercel/speed-insights/next";
import "./globals.css";

const BASE_URL = process.env.NEXT_PUBLIC_BASE_URL || "https://routinex.org";

import { cookies } from "next/headers";
import Navbar from "@/components/Navbar";
import AppChrome from "@/components/app/AppChrome";
import { AtmosphereProvider } from "@/components/AtmosphereProvider";
import NativeIapBoot from "@/components/NativeIapBoot";
import { isNativeIosShell } from "@/lib/native-shell";
import MarketingPixels from "@/components/MarketingPixels";
import BaydaWidget from "@/components/BaydaWidget";
import SplashIntro from "@/components/SplashIntro";

// iPhone / mobile rendering tuned to match modern app sites:
// - viewportFit: "cover" lets the page render under the notch / home
//   indicator and exposes env(safe-area-inset-*) so fixed nav bars sit
//   correctly on iPhone X+
// - maximumScale 5 keeps accessibility pinch-to-zoom intact
// - themeColor sets the iOS Safari URL bar / Android status bar
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  // 1.0 minimum — the app should fit the viewport perfectly with no
  // need to zoom out. Pinch-in for accessibility is still allowed
  // up to 5x. (Earlier we briefly allowed 0.5 to work around an
  // overflow; the right fix is to make the layout actually fit.)
  minimumScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#FAF7F2" },
    { media: "(prefers-color-scheme: dark)", color: "#09090B" },
  ],
};

export const metadata: Metadata = {
  metadataBase: new URL(BASE_URL),
  // Smart App Banner — iOS Safari shows the native "Open in App Store"
  // banner at the top of every page, the same way the big consumer apps
  // do it. Does not render inside the Capacitor WKWebView shell.
  itunes: {
    appId: "6763345348",
  },
  title: {
    default: "RoutineX — Score Your Dance or Cheer Routine Like a Competition Judge",
    template: "%s | RoutineX",
  },
  description:
    "Film a routine on your phone and get a competition-style score out of 300 in minutes, with timestamped notes on exactly what to fix. For competitive dance and cheer. First routine free.",
  keywords: [
    "dance competition",
    "cheer competition",
    "dance video analysis",
    "dance scoring",
    "AI dance analysis",
    "dance feedback",
    "competitive dance",
    "dance routine scoring",
    "cheer routine analysis",
    "dance judge scoring",
    "dance competition prep",
    "dance technique feedback",
    "dance parent tools",
    "cheer parent tools",
    "cheer scoring",
    "all-star cheer analysis",
    "dance coach tools",
    "routine improvement",
    "dance score calculator",
    "dance technique analysis",
    "dance video breakdown",
    "dance coaching report",
    "cheer technique analysis",
  ],
  alternates: {},
  openGraph: {
    title: "RoutineX — Find out what\u2019s costing your dancer points",
    description:
      "Film a routine on your phone. Get a competition-style score out of 300 and the exact moments to fix, in minutes. Dance and cheer. First routine free.",
    type: "website",
    siteName: "RoutineX",
    url: BASE_URL,
    locale: "en_US",
    images: [
      {
        url: "/stage/og.jpg",
        width: 1200,
        height: 630,
        alt: "RoutineX — AI-Powered Dance & Cheer Video Analysis",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "RoutineX — Find out what\u2019s costing your dancer points",
    description:
      "AI scoring for competitive dance and cheer. Three AI judges, a 300-point scorecard, and timestamped notes on every routine. First routine free.",
    images: ["/stage/og.jpg"],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  verification: {
    // Add your Google Search Console verification code here
    // google: "your-verification-code",
  },
};

// JSON-LD Structured Data
const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebSite",
      name: "RoutineX",
      url: BASE_URL,
      description:
        "AI-powered dance and cheer video analysis. An estimate for practice, not an official score.",
      potentialAction: {
        "@type": "SearchAction",
        target: `${BASE_URL}/?q={search_term_string}`,
        "query-input": "required name=search_term_string",
      },
    },
    {
      "@type": "SoftwareApplication",
      name: "RoutineX",
      applicationCategory: "SportApplication",
      operatingSystem: "iOS, Web",
      installUrl:
        "https://apps.apple.com/us/app/routinex-dance-cheer-ai/id6763345348",
      description:
        "Upload any dance or cheer routine and get an AI practice score with practical notes. An estimate for practice, not an official result.",
      offers: [
        {
          "@type": "Offer",
          name: "First Routine — Free Sample Report",
          price: "0",
          priceCurrency: "USD",
          description: "Your first routine scored free: score out of 300, award level, three judges and one full note",
        },
        {
          "@type": "Offer",
          name: "Single Analysis",
          price: "1.99",
          priceCurrency: "USD",
          description: "One AI practice score for a dance or cheer routine",
        },
        {
          "@type": "Offer",
          name: "Competition Pack (5 Analyses)",
          price: "9.99",
          priceCurrency: "USD",
          description: "5 AI-powered dance or cheer routine analyses that never expire",
        },
        {
          "@type": "Offer",
          name: "Season Member",
          price: "4.99",
          priceCurrency: "USD",
          description: "4 full reports a month with practice plans included. Billed monthly, renews until cancelled.",
        },
      ],
    },
    {
      "@type": "Product",
      name: "RoutineX Spotlight",
      url: `${BASE_URL}/spotlight`,
      image: `${BASE_URL}/stage/og-spotlight.jpg`,
      description:
        "A private, in-depth technique breakdown of one competitive dancer: 60–80 frames tracked on-device, coaching lines and measured angles drawn on her own frames, priorities, drills, a four-week plan, delivered on the web and as a PDF.",
      brand: { "@type": "Brand", name: "RoutineX" },
      offers: {
        "@type": "Offer",
        price: "14.99",
        priceCurrency: "USD",
        availability: "https://schema.org/InStock",
        url: `${BASE_URL}/spotlight`,
      },
    },
    {
      "@type": "Organization",
      name: "RoutineX",
      url: BASE_URL,
      logo: `${BASE_URL}/logo.svg`,
      sameAs: [
        "https://www.instagram.com/routinexapp/",
        "https://www.tiktok.com/@routinex_dance",
        "https://apps.apple.com/us/app/routinex-dance-cheer-ai/id6763345348",
      ],
    },
  ],
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // When the page is served inside the native iOS Capacitor shell, swap the
  // marketing chrome for the app's own header and tab bar.
  // Detection is via a User-Agent suffix appended by Capacitor —
  // see mobile/capacitor.config.ts and src/lib/native-shell.ts.
  const inIosApp = await isNativeIosShell();
  // A session cookie is only a hint (it may have expired). It lets the header,
  // tab bar and menu render right the first time instead of flickering in;
  // the client follows the real session from there.
  const signedIn = (await cookies()).getAll().some((c) => /^sb-.+-auth-token(\.\d+)?$/.test(c.name) && c.value.length > 10);

  return (
    <html
      lang="en"
      className="antialiased"
      data-native-shell={inIosApp ? "ios" : undefined}
    >
      <head>
        <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800&family=Playfair+Display:wght@400;500;600;700;800&display=swap"
          rel="stylesheet"
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      </head>
      <body>
        {/* Sunset-X draw-in on app open / first page load of a session. */}
        <SplashIntro />
        <AtmosphereProvider atmosphere="daytime">
          {/* Pre-warms StoreKit inside the iOS Capacitor shell so the
              first Buy click doesn't race the Capacitor bridge. No-op
              everywhere else. */}
          <NativeIapBoot />
          {/* The website gets the marketing Navbar. The iPhone app gets its own
              header and tab bar instead (AppChrome), and signed-in people on a
              phone get the tab bar on the website too. Apple's reviewer reaches
              Delete Account through the Profile tab. */}
          {!inIosApp && <Navbar signedIn={signedIn} />}
          <AppChrome inIosApp={inIosApp} signedIn={signedIn} />
          {/* .rx-main: the app shell tightens this padding in globals.css.
              Pages may render their own <main>; never target the bare tag. */}
          <main className="rx-main pt-24 pb-24 md:pb-0">
            {children}
          </main>
        </AtmosphereProvider>
        {/* Bayda — the AI competition assistant. Was built and then never
            mounted anywhere (found Aug 2026), so no parent could reach her.
            Now global: she answers scoring questions on the marketing pages
            (closes the "what does Platinum mean / is this worth $1.99"
            objection) and competition-day questions once they're logged in. */}
        <BaydaWidget inIosApp={inIosApp} />
        <Analytics />
        <SpeedInsights />
        {/* Marketing / advertising pixels: public marketing pages of the
            WEBSITE only. Never in the iPhone app — its App Store privacy label
            says it does not track, and loading ad networks there would make
            that untrue (they did load until Dec 24 2026). */}
        {!inIosApp && <MarketingPixels />}
      </body>
    </html>
  );
}
