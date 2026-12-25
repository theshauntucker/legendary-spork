"use client";

import type { ReactNode } from "react";
import Slot from "@/components/Slot";

/** The page's <main>. .rx-main: the app shell tightens this padding in globals.css. */
export default function PageMain({ children }: { children: ReactNode }) {
  return (
    <main className="rx-main pt-24 pb-24 md:pb-0">
      <Slot>{children}</Slot>
    </main>
  );
}
