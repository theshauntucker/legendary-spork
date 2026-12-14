"use client";

import { useEffect, useLayoutEffect } from "react";

const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

/**
 * Scroll reveals for the stage pages, with one shared IntersectionObserver.
 *
 * Markup opts in with `data-reveal` (and `--d` for a stagger step). The CSS
 * in stage.css only hides those elements once this component has added
 * `st-motion` to the page root, so without JavaScript — or before hydration —
 * every block is simply visible. Anything already on screen when the page
 * loads is marked shown before the class goes on, so nothing flashes.
 * With prefers-reduced-motion everything is shown at once and nothing moves.
 */
export default function StageMotion() {
  useIsoLayoutEffect(() => {
    const root = document.querySelector<HTMLElement>("[data-stage-page]");
    if (!root) return;
    const els = Array.from(root.querySelectorAll<HTMLElement>("[data-reveal]"));
    const show = (el: Element) => el.setAttribute("data-shown", "");

    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (still || !("IntersectionObserver" in window)) {
      els.forEach(show);
      return;
    }

    const vh = window.innerHeight;
    const vw = window.innerWidth;
    const waiting: HTMLElement[] = [];
    for (const el of els) {
      const r = el.getBoundingClientRect();
      if (r.top < vh * 0.92 && r.left < vw) show(el);
      else waiting.push(el);
    }
    root.classList.add("st-motion");

    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          show(e.target);
          io.unobserve(e.target);
        }
      },
      { threshold: 0.12, rootMargin: "0px 0px -6% 0px" },
    );
    waiting.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);
  return null;
}
