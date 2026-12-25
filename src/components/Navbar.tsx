"use client";

import { useState, useEffect } from "react";
import { usePathname } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { Menu, X, LogOut, Settings } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { User as SupabaseUser } from "@supabase/supabase-js";
import RoutineXLogo from "@/components/RoutineXLogo";

const navLinks = [
  { label: "How it works", href: "/#how-it-works" },
  { label: "Sample report", href: "/sample-analysis" },
  { label: "Spotlight", href: "/spotlight" },
  { label: "Pricing", href: "/#pricing" },
  { label: "FAQ", href: "/#faq" },
  { label: "For Studios", href: "/studio/signup" },
];

/** Signed-in people come here for their own reports first, not the brochure. */
const memberLinks = [
  { label: "My reports", href: "/dashboard" },
  { label: "Season Tracker", href: "/dancers" },
  { label: "Spotlight", href: "/spotlight" },
  { label: "Pricing", href: "/pricing" },
];

export default function Navbar({ signedIn = false }: { signedIn?: boolean }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [user, setUser] = useState<SupabaseUser | null>(null);
  const [loading, setLoading] = useState(true);
  // Until the browser has confirmed the session, trust the server's hint so
  // the menu does not flash the wrong set of links.
  const member = loading ? signedIn : !!user;
  const links = member ? memberLinks : navLinks;

  const pathname = usePathname();
  // Oct 2026: the marketing site is a dark stage, so the navbar is dark
  // glass everywhere. (The bright variant is kept for any page that still
  // sets data-bright-page.)
  const bright = false && pathname === "/";

  useEffect(() => {
    const supabase = createClient();

    supabase.auth.getUser().then(({ data }) => {
      setUser(data.user);
      setLoading(false);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
    });

    return () => subscription.unsubscribe();
  }, []);

  const handleLogout = async () => {
    const supabase = createClient();
    await supabase.auth.signOut();
    setUser(null);
    window.location.href = "/";
  };

  const linkCls = bright
    ? "text-sm text-[#5D5565] hover:text-[#221A29] transition-colors"
    : "text-sm text-surface-200 hover:text-white transition-colors";

  return (
    <nav
      className={
        bright
          ? "fixed top-0 left-0 right-0 z-50 bg-[#FBF8F3]/85 backdrop-blur-xl border-b border-[#221A29]/[0.07]"
          : "fixed top-0 left-0 right-0 z-50 glass"
      }
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex h-16 items-center justify-between">
          {/* Logo — official sunset X + wordmark */}
          <a href="/" className="flex items-center">
            <RoutineXLogo
              size="md"
              wordmarkClassName={bright ? "text-[#221A29]" : "text-white"}
            />
          </a>

          {/* Desktop links */}
          <div className="hidden lg:flex items-center gap-7">
            {links.map((link) => (
              <a key={link.href} href={link.href} className={linkCls}>
                {link.label}
              </a>
            ))}

            {member ? (
              <div className="flex items-center gap-4">
                <a
                  href="/upload"
                  className="rounded-full bg-gradient-to-r from-primary-600 to-accent-500 px-5 py-2 text-sm font-semibold text-white hover:opacity-90 transition-opacity"
                >
                  Score a routine
                </a>
                <a
                  href="/settings"
                  className={linkCls}
                  aria-label="Settings"
                >
                  <Settings className="h-4 w-4" />
                </a>
                <button
                  onClick={handleLogout}
                  className={linkCls}
                  aria-label="Log out"
                >
                  <LogOut className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-3">
                <a href="/login" className={linkCls}>
                  Log in
                </a>
                <a
                  href="/signup"
                  className={
                    bright
                      ? "btn-ink rounded-full px-5 py-2 text-sm font-semibold"
                      : "rounded-full bg-gradient-to-r from-primary-600 to-accent-500 px-5 py-2 text-sm font-semibold text-white hover:opacity-90 transition-opacity"
                  }
                >
                  Get started
                </a>
              </div>
            )}
          </div>

          {/* Mobile toggle */}
          <button
            className={`lg:hidden ${bright ? "text-[#221A29]" : "text-white"}`}
            onClick={() => setMobileOpen(!mobileOpen)}
            aria-label="Toggle menu"
          >
            {mobileOpen ? (
              <X className="h-6 w-6" />
            ) : (
              <Menu className="h-6 w-6" />
            )}
          </button>
        </div>
      </div>

      {/* Mobile menu */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className={
              bright
                ? "lg:hidden bg-[#FBF8F3]/95 backdrop-blur-xl border-t border-[#221A29]/[0.07]"
                : "lg:hidden glass border-t border-white/10"
            }
          >
            <div className="px-4 py-3">
              {links.map((link) => (
                <a
                  key={link.href}
                  href={link.href}
                  className={`block py-2.5 !text-base ${linkCls}`}
                  onClick={() => setMobileOpen(false)}
                >
                  {link.label}
                </a>
              ))}

              {member ? (
                <>
                  <a
                    href="/settings"
                    className={`flex items-center gap-2 py-2.5 !text-base ${linkCls}`}
                    onClick={() => setMobileOpen(false)}
                  >
                    <Settings className="h-4 w-4" />
                    Settings
                  </a>
                  <button
                    onClick={() => {
                      setMobileOpen(false);
                      handleLogout();
                    }}
                    className={`block w-full py-2.5 text-left !text-base ${linkCls}`}
                  >
                    Log out
                  </button>
                  <a
                    href="/upload"
                    className="mt-3 block w-full text-center rounded-full bg-gradient-to-r from-primary-600 to-accent-500 px-5 py-3 text-base font-semibold text-white"
                    onClick={() => setMobileOpen(false)}
                  >
                    Score a routine
                  </a>
                </>
              ) : (
                <>
                  <a
                    href="/login"
                    className={`block py-2.5 !text-base ${linkCls}`}
                    onClick={() => setMobileOpen(false)}
                  >
                    Log in
                  </a>
                  <a
                    href="/signup"
                    className={
                      bright
                        ? "btn-ink block w-full text-center rounded-full px-5 py-2.5 text-sm font-semibold"
                        : "mt-3 block w-full text-center rounded-full bg-gradient-to-r from-primary-600 to-accent-500 px-5 py-3 text-base font-semibold text-white"
                    }
                    onClick={() => setMobileOpen(false)}
                  >
                    Score my first routine free
                  </a>
                </>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </nav>
  );
}
