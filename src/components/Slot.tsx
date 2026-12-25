"use client";

import type { ReactNode } from "react";

/**
 * Sits between a plain element and content handed down by the server.
 *
 * React 19.2 loses its place when an element's own child is still on its way
 * while the page starts up. It waits, resumes one level too deep, decides the
 * page doesn't match, and draws all of it again (error #418): a flash on the
 * first open, and anything already typed is gone. It resumes correctly from
 * inside a component, so elements that wrap server content hold this, and
 * this holds the content.
 */
export default function Slot({ children }: { children?: ReactNode }) {
  return children;
}
