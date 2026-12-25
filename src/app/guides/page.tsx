import type { Metadata } from "next";
import Link from "next/link";
import FinalCurtain from "@/components/stage/FinalCurtain";
import ReadingCta from "@/components/stage/ReadingCta";
import { CATEGORY_LABELS, CATEGORY_ORDER, getGuidesByCategory } from "@/data/guides";
import { ALL_EVENTS } from "@/data/competitions";
import { SCORE_BANDS } from "@/data/score-bands";
import { acrossPicks } from "@/lib/score-across";

export const metadata: Metadata = {
  title: "Dance & Cheer Competition Guides for Parents",
  description: "Plain answers about dance and cheer competitions: what each award level means, how judges score, what it costs, and how to read a score sheet.",
  alternates: { canonical: "/guides" },
  openGraph: { title: "Dance & Cheer Competition Guides for Parents", description: "Award levels, scoring, judging and costs, in plain English.", type: "website", url: "/guides" },
};

export default function GuidesPage() {
  const picks = acrossPicks(284);
  return (
    <div data-stage-page>
      <div className="st-wrap max-w-5xl pb-20 pt-8 sm:pt-14">
        <h1 className="st-display max-w-3xl text-balance text-[2.6rem] sm:text-6xl">How dance and cheer competitions really work</h1>
        <p className="st-lede mt-5">Award levels, score sheets, judging and costs, in plain English. For the parent in row twelve with a program and a lot of questions.</p>

        <Link href="/guides/scoring-by-company" className="st-card group relative mt-10 block overflow-hidden p-6 transition-colors hover:bg-white/[0.05] sm:p-10">
          <div className="st-pool -left-20 -top-28 h-80 w-80 bg-[radial-gradient(closest-side,rgba(249,115,22,0.24),transparent)]" />
          <div className="relative grid items-center gap-7 sm:grid-cols-[auto_1fr] sm:gap-12">
            <div className="flex items-end gap-5 sm:block">
              <span className="st-num block text-[5.5rem] text-white sm:text-[7.5rem]">284</span>
              <span className="mb-3 text-sm text-zinc-400 sm:mb-0 sm:block">out of 300</span>
            </div>
            <div>
              <ul className="space-y-1.5 text-[1.05rem]">
                {picks.map((p) => <li key={p.company} className="flex items-baseline justify-between gap-4 border-b border-white/10 pb-1.5"><span className="font-semibold text-white">{p.award}</span><span className="text-zinc-400">{p.company}</span></li>)}
              </ul>
              <h2 className="mt-6 text-xl font-semibold text-white">What does your score mean at each competition?</h2>
              <p className="mt-1.5 text-[0.98rem] leading-relaxed text-zinc-300">Set a score and see what {SCORE_BANDS.length} competitions call it, from their own rules.</p>
              <span className="mt-4 inline-block text-[0.98rem] font-semibold text-white underline decoration-white/30 underline-offset-4 group-hover:decoration-white">Open the score chart</span>
            </div>
          </div>
        </Link>

        <Link href="/events" className="st-card group mt-4 flex flex-col gap-1 p-6 transition-colors hover:bg-white/[0.05] sm:flex-row sm:items-center sm:justify-between sm:p-8">
          <span><span className="block text-xl font-semibold text-white">2027 competition calendar</span><span className="mt-1 block text-[0.98rem] leading-relaxed text-zinc-300">Nationals dates, cities and season months for {ALL_EVENTS.length} dance and cheer events.</span></span>
          <span className="mt-3 shrink-0 text-[0.98rem] font-semibold text-white underline decoration-white/30 underline-offset-4 group-hover:decoration-white sm:mt-0">See the dates</span>
        </Link>

        {CATEGORY_ORDER.map((c) => {
          const guides = getGuidesByCategory(c);
          return guides.length ? (
            <section key={c} className="mt-16 grid gap-x-12 sm:grid-cols-[13rem_1fr]">
              <h2 className="st-h2 !text-[1.6rem]">{CATEGORY_LABELS[c]}</h2>
              <ul className="mt-4 divide-y divide-white/10 border-y border-white/10 sm:mt-0">
                {guides.map((g) => (
                  <li key={g.slug}>
                    <Link href={`/guides/${g.slug}`} className="group block py-5">
                      <h3 className="text-[1.1rem] font-semibold leading-snug text-white underline-offset-4 group-hover:underline">{g.title}</h3>
                      <p className="mt-1.5 text-[0.97rem] leading-relaxed text-zinc-400">{g.metaDescription}</p>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ) : null;
        })}

        <div className="mt-20"><ReadingCta from="guides" /></div>
        <p className="mt-8 text-[0.82rem] leading-relaxed text-zinc-500">RoutineX is not affiliated with any competition company or event producer.</p>
      </div>
      <FinalCurtain lead="scoring" />
    </div>
  );
}
