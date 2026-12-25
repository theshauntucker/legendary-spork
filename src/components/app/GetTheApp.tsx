"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { track } from "@/lib/track";

/**
 * "Get the iPhone app", shown only where it can be acted on: an iPhone, in the
 * browser, not already in the app. `from` says which screen it was tapped on.
 */
export default function GetTheApp({ from, title = "RoutineX for iPhone", line = "Same login. Your reports are already there.", className = "" }: { from: string; title?: string; line?: string; className?: string }) {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const inApp = document.documentElement.dataset.nativeShell === "ios";
    setShow(!inApp && /iPhone|iPod/.test(navigator.userAgent));
  }, []);
  if (!show) return null;
  return (
    <a
      href={`/app?from=${encodeURIComponent(from)}`}
      onClick={() => track("appstore_tapped", { from })}
      className={`rx-list rx-row !gap-3.5 ${className}`}
    >
      <Image src="/apple-touch-icon.png" alt="" width={48} height={48} className="h-12 w-12 shrink-0 rounded-[0.8rem]" />
      <span className="min-w-0 flex-1">
        <span className="block font-semibold text-white">{title}</span>
        <span className="block text-[0.84rem] leading-snug text-[#A9A7B2]">{line}</span>
      </span>
      <span className="shrink-0 rounded-full bg-white px-4 py-1.5 text-sm font-bold text-black">Get</span>
    </a>
  );
}
