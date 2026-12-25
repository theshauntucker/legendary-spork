import type { Metadata } from "next";
import Link from "next/link";
import Missing from "@/components/stage/Missing";

export const metadata: Metadata = { title: "Page not found", robots: { index: false } };

export default function NotFound() {
  return (
    <Missing title="This page isn't here" line="The link may be old, or part of it got cut off.">
      <Link href="/" className="st-btn st-btn-sunset justify-center">Go to the start</Link>
      <Link href="/support" className="st-btn st-btn-ghost justify-center">Get help</Link>
    </Missing>
  );
}
