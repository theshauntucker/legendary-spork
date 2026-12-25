"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { ChevronLeft, House, MessageCircle, Plus, ScanLine, TrendingUp, User } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { haptics } from "@/lib/haptics";
import { openBayda } from "@/lib/bayda-open";

/**
 * The app's own frame: a slim header and a tab bar.
 *
 * WHY (Dec 24 2026)
 * -----------------
 * The iPhone app is a WebView of this site and it has never shipped a native
 * tab bar, although Bayda, the FAQ and the welcome email all tell people to
 * "tap Analyze". Signed-in customers opened the app onto the marketing
 * homepage with no way to their own reports, and Bayda's chats show people
 * asking where their score went. This draws the bar in the page, so it
 * reaches every installed copy with a normal web deploy.
 *
 * Header: iPhone app only (the website keeps its Navbar).
 * Tab bar: signed-in people, on phones, in the app and on the app screens of
 * the website. Hidden while a routine is being scored, on sign-in screens,
 * and (by CSS, see app.css) on a locked report, where the unlock bar owns the
 * bottom of the screen.
 */

type TabKey = "home" | "season" | "analyze" | "spotlight" | "profile";

const TABS: Array<{ key: TabKey; label: string; href: string }> = [
  { key: "home", label: "Home", href: "/dashboard" },
  { key: "season", label: "Season", href: "/dancers" },
  { key: "analyze", label: "Analyze", href: "/upload" },
  { key: "spotlight", label: "Spotlight", href: "/spotlight" },
  { key: "profile", label: "Profile", href: "/settings" },
];

const starts = (path: string, ...prefixes: string[]) =>
  prefixes.some((p) => path === p || path.startsWith(p + "/"));

/** Screens where the bottom of the display belongs to something else. */
const NO_TABS = ["/login", "/signup", "/forgot-password", "/reset-password", "/processing", "/success"];
/** The website's own app screens. Marketing pages keep the marketing navbar. */
const WEB_APP_SCREENS = ["/dashboard", "/upload", "/analysis", "/dancers", "/routines", "/settings", "/practice-plan", "/referrals"];
/** Header shows the logo here; everywhere else in the app it shows Back. */
const ROOT_SCREENS = ["/dashboard", "/dancers", "/upload", "/spotlight", "/settings"];

function activeTab(path: string): TabKey | null {
  if (starts(path, "/upload")) return "analyze";
  if (starts(path, "/dancers", "/routines")) return "season";
  if (starts(path, "/spotlight")) return "spotlight";
  if (starts(path, "/settings", "/referrals")) return "profile";
  if (starts(path, "/dashboard", "/analysis", "/practice-plan")) return "home";
  return null;
}

/** Where Back goes when there is no page to go back to (a cold open on a link). */
function backTarget(path: string, signedIn: boolean): string {
  const practice = path.match(/^\/practice-plan\/([^/]+)/);
  if (practice) return `/analysis/${practice[1]}`;
  if (starts(path, "/routines", "/dancers")) return "/dancers";
  if (starts(path, "/spotlight")) return "/spotlight";
  if (starts(path, "/forgot-password", "/reset-password")) return "/login";
  if (starts(path, "/privacy", "/terms", "/support", "/contact", "/referrals")) return signedIn ? "/settings" : "/";
  return signedIn ? "/dashboard" : "/";
}

const ICON: Record<Exclude<TabKey, "analyze">, typeof House> = {
  home: House,
  season: TrendingUp,
  spotlight: ScanLine,
  profile: User,
};

export default function AppChrome({ inIosApp, signedIn: initial }: { inIosApp: boolean; signedIn: boolean }) {
  const pathname = usePathname() || "/";
  const router = useRouter();
  const [signedIn, setSignedIn] = useState(initial);

  // The server only sees that a session cookie exists; follow the real session
  // from here on (sign in, sign out, an expired cookie).
  useEffect(() => setSignedIn(initial), [initial]);
  useEffect(() => {
    const supabase = createClient();
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_OUT") setSignedIn(false);
      else if (session?.user) setSignedIn(true);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  const welcome = inIosApp && !signedIn && pathname === "/";
  const showHeader = inIosApp && !welcome;
  const showTabs =
    signedIn && !starts(pathname, ...NO_TABS) && (inIosApp || starts(pathname, ...WEB_APP_SCREENS));
  const active = activeTab(pathname);
  const isRoot = ROOT_SCREENS.includes(pathname);

  const goBack = () => {
    haptics.tap();
    // A same-site page behind us: behave like a real Back button.
    let sameSite = false;
    try {
      sameSite = !!document.referrer && new URL(document.referrer).origin === window.location.origin;
    } catch {
      /* unparsable referrer */
    }
    if (window.history.length > 1 && (sameSite || window.history.state?.idx > 0)) router.back();
    else router.push(backTarget(pathname, signedIn));
  };

  return (
    <>
      {showHeader && (
        <header className="app-header" data-print-hide>
          <div className="app-header-row">
            {isRoot && signedIn ? (
              <Link href="/dashboard" className="flex items-center gap-2" aria-label="RoutineX home">
                <Image src="/sunset-x.png" alt="" width={26} height={26} priority />
                <span className="font-[family-name:var(--font-display)] text-[1.12rem] font-extrabold tracking-tight text-white">
                  Routine<span className="app-x">X</span>
                </span>
              </Link>
            ) : (
              <button type="button" onClick={goBack} className="app-icon-btn -ml-2" aria-label="Back">
                <ChevronLeft className="h-6 w-6" />
              </button>
            )}
            {!(isRoot && signedIn) && (
              <Image src="/sunset-x.png" alt="RoutineX" width={24} height={24} className="absolute left-1/2 -translate-x-1/2" />
            )}
            <button
              type="button"
              onClick={() => {
                haptics.tap();
                openBayda();
              }}
              className="app-icon-btn -mr-1"
              aria-label="Ask Bayda for help"
            >
              <MessageCircle className="h-[1.35rem] w-[1.35rem]" />
            </button>
          </div>
        </header>
      )}

      {showTabs && (
        <nav className="app-tabbar" aria-label="App" data-print-hide>
          <ul>
            {TABS.map((t) => {
              const on = active === t.key;
              const Icon = t.key === "analyze" ? Plus : ICON[t.key];
              return (
                <li key={t.key}>
                  <Link
                    href={t.href}
                    prefetch
                    aria-current={on ? "page" : undefined}
                    data-tab={t.key}
                    onClick={() => haptics.tap()}
                  >
                    <span className="app-tab-icon">
                      <Icon aria-hidden strokeWidth={t.key === "analyze" ? 2.4 : on ? 2.2 : 1.8} />
                    </span>
                    <span className="app-tab-label">{t.label}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      )}
    </>
  );
}
