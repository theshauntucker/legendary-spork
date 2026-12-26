"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { Menu, User, X } from "lucide-react";
import RoutineXLogo from "@/components/RoutineXLogo";
import { createClient } from "@/lib/supabase/client";

const LINKS = [
  { label: "How it works", href: "/#how-it-works" },
  { label: "Sample report", href: "/sample-analysis" },
  { label: "Spotlight", href: "/spotlight" },
  { label: "Pricing", href: "/pricing" },
  { label: "iPhone app", href: "/download" },
  { label: "For studios", href: "/studio/signup" },
];

/** Signed-in people come here for their own reports first, not the brochure. */
const MEMBER_LINKS = [
  { label: "My reports", href: "/dashboard" },
  { label: "Season Tracker", href: "/dancers" },
  { label: "Spotlight", href: "/spotlight" },
  { label: "iPhone app", href: "/download" },
];

const LINK = "text-sm text-zinc-300 transition-colors hover:text-white";
const BUTTON = "rounded-full bg-gradient-to-r from-primary-600 to-accent-500 font-semibold text-white transition-opacity hover:opacity-90";

/** The website's menu. The iPhone app never renders it (see layout.tsx). */
export default function Navbar({ signedIn = false }: { signedIn?: boolean }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  // The server's hint until the browser has confirmed the session, so the menu
  // never flashes the wrong set of links.
  const [member, setMember] = useState(signedIn);

  useEffect(() => {
    const supabase = createClient();
    supabase.auth.getUser().then(({ data }) => setMember(!!data.user)).catch(() => {});
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event !== "INITIAL_SESSION") setMember(!!session?.user);
    });
    return () => data.subscription.unsubscribe();
  }, []);
  useEffect(() => setOpen(false), [pathname]);

  const links = member ? MEMBER_LINKS : LINKS;
  return (
    <nav className="glass fixed inset-x-0 top-0 z-50" aria-label="Main">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link href="/" aria-label="RoutineX home"><RoutineXLogo size="md" wordmarkClassName="text-white" /></Link>

        <div className="hidden items-center gap-7 lg:flex">
          {links.map((l) => <Link key={l.href} href={l.href} className={LINK} aria-current={pathname === l.href ? "page" : undefined}>{l.label}</Link>)}
          {member ? (
            <>
              <Link href="/settings" className={`${LINK} inline-flex items-center gap-1.5`}><User className="h-4 w-4" aria-hidden /> Profile</Link>
              <Link href="/upload" className={`${BUTTON} px-5 py-2 text-sm`}>Score a routine</Link>
            </>
          ) : (
            <>
              <Link href="/login" className={LINK}>Log in</Link>
              <Link href="/signup" className={`${BUTTON} px-5 py-2 text-sm`}>Get started</Link>
            </>
          )}
        </div>

        <button type="button" className="-mr-2 flex h-11 w-11 items-center justify-center text-white lg:hidden" onClick={() => setOpen(!open)} aria-expanded={open} aria-label={open ? "Close menu" : "Open menu"}>
          {open ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
        </button>
      </div>

      <AnimatePresence>
        {open && (
          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }} className="overflow-hidden border-t border-white/10 bg-[#0C0B0E]/95 lg:hidden">
            <div className="px-4 pb-5 pt-2">
              {[...links, member ? { label: "Profile", href: "/settings" } : { label: "Log in", href: "/login" }].map((l) => (
                <Link key={l.href} href={l.href} onClick={() => setOpen(false)} className="block border-b border-white/[0.06] py-3.5 text-[1.05rem] text-zinc-200">{l.label}</Link>
              ))}
              <Link href={member ? "/upload" : "/signup"} onClick={() => setOpen(false)} className={`${BUTTON} mt-5 block px-5 py-3.5 text-center text-base`}>
                {member ? "Score a routine" : "Score my first routine free"}
              </Link>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </nav>
  );
}
