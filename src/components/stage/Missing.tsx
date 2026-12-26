import type { ReactNode } from "react";

/** Every dead end: a page that isn't here, a link that was cut off, a crash. */
export default function Missing({ title, line, children }: { title: string; line: ReactNode; children?: ReactNode }) {
  return (
    <div data-stage-page className="relative overflow-hidden">
      <div className="st-pool left-1/2 top-[-14rem] h-[34rem] w-[44rem] -translate-x-1/2 bg-[radial-gradient(closest-side,rgba(249,115,22,0.24),rgba(236,72,153,0.1),transparent)]" />
      <div className="st-wrap relative flex min-h-[70svh] max-w-2xl flex-col items-center justify-center py-16 text-center">
        <h1 className="st-display text-balance text-[2.6rem] sm:text-6xl">{title}</h1>
        <p className="st-lede mt-5">{line}</p>
        {children && <div className="mt-9 flex w-full max-w-xs flex-col gap-3 sm:w-auto sm:max-w-none sm:flex-row">{children}</div>}
      </div>
    </div>
  );
}
