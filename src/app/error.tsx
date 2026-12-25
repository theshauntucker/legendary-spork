"use client";

import { useEffect } from "react";
import Missing from "@/components/stage/Missing";

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error("page error:", error.digest ?? "", error.message);
  }, [error]);
  return (
    <Missing title="That didn't load" line={<>Your reports are safe. Try again, and if it keeps happening, email <a href="mailto:danceroutinex@gmail.com" className="text-white underline decoration-white/30 underline-offset-4">danceroutinex@gmail.com</a>.</>}>
      <button type="button" onClick={reset} className="st-btn st-btn-sunset justify-center">Try again</button>
      {/* A full load, not a client route: whatever broke may be in the router. */}
      {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
      <a href="/dashboard" className="st-btn st-btn-ghost justify-center">Go to my reports</a>
    </Missing>
  );
}
