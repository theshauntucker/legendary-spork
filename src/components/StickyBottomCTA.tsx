"use client";

import { useState, useEffect } from "react";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import { ArrowRight, X } from "lucide-react";

/**
 * The floating "start" bar. It is a stand-in for the page's own button, so it
 * only shows when that button is NOT on screen: once the visitor has scrolled
 * past the hero, and never on top of another "Score my first routine free"
 * button or the footer links.
 */
export default function StickyBottomCTA() {
  const [scrolled, setScrolled] = useState(false);
  const [covered, setCovered] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const reduce = useReducedMotion();

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 700);
    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  useEffect(() => {
    if (!("IntersectionObserver" in window)) return;
    const targets = Array.from(
      document.querySelectorAll<HTMLElement>('[data-stage-page] a.st-btn-sunset[href="/signup"]:not([data-sticky-cta]), [data-stage-page] footer nav'),
    );
    const onScreen = new Set<Element>();
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (e.isIntersecting) onScreen.add(e.target);
        else onScreen.delete(e.target);
      }
      setCovered(onScreen.size > 0);
    }, { threshold: 0.5 });
    targets.forEach((t) => io.observe(t));
    return () => io.disconnect();
  }, []);

  const visible = scrolled && !covered && !dismissed;

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ y: reduce ? 0 : 100, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: reduce ? 0 : 100, opacity: 0 }}
          transition={reduce ? { duration: 0.15 } : { type: "spring", stiffness: 300, damping: 30 }}
          className="fixed bottom-0 left-0 right-0 z-50 p-3 pr-[4.9rem] sm:p-4"
        >
          <div className="mx-auto max-w-lg rounded-2xl border border-white/10 bg-[#121214]/90 py-2.5 pl-3.5 pr-1.5 flex items-center justify-between gap-1.5 backdrop-blur-xl shadow-[0_20px_60px_-20px_rgba(0,0,0,0.8)] sm:gap-3 sm:py-3 sm:pl-4 sm:pr-3">
            <div className="flex-1 min-w-0">
              <p className="truncate text-sm font-bold leading-tight text-white">
                First routine free
              </p>
              <p className="mt-0.5 truncate text-[11px] leading-tight text-zinc-400 sm:text-xs">
                Score in 1–3 minutes · no card
              </p>
            </div>
            <a
              href="/signup"
              data-sticky-cta
              className="st-btn st-btn-sunset shrink-0 !gap-1.5 !px-3 !py-2 !text-sm sm:!px-4"
            >
              Start
              <ArrowRight className="h-3.5 w-3.5 max-[389px]:hidden" />
            </a>
            <button
              onClick={() => setDismissed(true)}
              className="shrink-0 p-1.5 rounded-full hover:bg-white/10 transition-colors text-zinc-400 sm:p-2"
              aria-label="Dismiss"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
