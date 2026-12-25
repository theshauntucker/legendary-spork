import Link from "next/link";

/** The one ask on every reading page. `from` tells us which page sent them. */
export default function ReadingCta({ from, title = "Know what to fix before you go", line = "Film a run-through on your phone. Get a score out of 300 in minutes, with the moments to fix circled." }: { from: string; title?: string; line?: string }) {
  return (
    <aside className="st-card relative overflow-hidden p-6 sm:p-9">
      <div className="st-pool -right-24 -top-24 h-72 w-72 bg-[radial-gradient(closest-side,rgba(236,72,153,0.28),transparent)]" />
      <div className="relative">
        <h2 className="st-h2 !text-[1.75rem] sm:!text-[2.1rem]">{title}</h2>
        <p className="mt-3 max-w-xl text-[1.02rem] leading-relaxed text-zinc-300">{line}</p>
        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
          <Link href={`/signup?ref=${from}`} className="st-btn st-btn-sunset justify-center">Score my first routine free</Link>
          <Link href="/sample-analysis" className="st-btn st-btn-ghost justify-center">See a sample report</Link>
        </div>
        <p className="mt-4 text-xs text-zinc-500">AI practice score, not an official competition score. Your video never leaves your phone.</p>
      </div>
    </aside>
  );
}
