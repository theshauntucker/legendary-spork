"use client";

import { useEffect, useRef } from "react";

/**
 * While this element is on screen, the floating Bayda bubble steps aside (see
 * .rx-float in app.css). It used to sit on top of the prices on small phones.
 */
export function useQuietCorner<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const root = document.documentElement;
    const seen = new IntersectionObserver(([e]) => root.toggleAttribute("data-quiet-corner", e.isIntersecting));
    seen.observe(el);
    return () => {
      seen.disconnect();
      root.removeAttribute("data-quiet-corner");
    };
  }, []);
  return ref;
}
