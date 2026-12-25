"use client";

import Link from "next/link";
import Missing from "./Missing";

/**
 * The "page not found" screen. A client component on purpose: Next sends this
 * screen along with every page, so it has to travel as a name and not as its
 * full markup (the markup made the layout too big to send in one piece).
 */
export default function NotHere() {
  return (
    <Missing title="This page isn't here" line="The link may be old, or part of it got cut off.">
      <Link href="/" className="st-btn st-btn-sunset justify-center">Go to the start</Link>
      <Link href="/support" className="st-btn st-btn-ghost justify-center">Get help</Link>
    </Missing>
  );
}
