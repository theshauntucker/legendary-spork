import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ExternalLink } from "lucide-react";
import FinalCurtain from "@/components/stage/FinalCurtain";
import ReadingCta from "@/components/stage/ReadingCta";
import ScoreAcross from "@/components/stage/ScoreAcross";
import { SEASON } from "@/data/competitions";
import { NAMES_ONLY, SCORE_BANDS } from "@/data/score-bands";
import { acrossSentence, differentAwards, platinumStarts } from "@/lib/score-across";
import { scoreText } from "@/data/score-bands";

const BASE_URL = process.env.NEXT_PUBLIC_BASE_URL || "https://routinex.org";
const TITLE = "Dance Competition Score Chart 2027: Platinum, High Gold, Diamond";
const DESCRIPTION = `What ${SCORE_BANDS.length} dance competitions call your score, from their own ${SEASON} rules. ${acrossSentence(284)}`;

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/guides/scoring-by-company" },
  openGraph: { title: TITLE, description: DESCRIPTION, type: "article", url: "/guides/scoring-by-company", images: [{ url: "/stage/og-score-chart.jpg", width: 1200, height: 630, alt: "What a 284 is called at different dance competitions" }] },
  twitter: { card: "summary_large_image", title: TITLE, description: DESCRIPTION, images: ["/stage/og-score-chart.jpg"] },
};

const list = (names: string[]) => (names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`);

/** "265.5 at StarQuest, 271 at Encore DCS and Turn It Up, ..." straight from the data. */
function platinumText(): string {
  const by = new Map<number, string[]>();
  platinumStarts().forEach((p) => by.set(p.min, [...(by.get(p.min) ?? []), p.company]));
  return list([...by].map(([min, names]) => `${scoreText(min)} at ${list(names)}`));
}

const FAQ = [
  { q: "What score is a Platinum in dance?", a: `It depends on the competition. For ${SEASON}, Platinum starts at ${platinumText()}. Those are the top competitive levels. Lower levels usually have an easier chart.` },
  { q: "Is High Gold good?", a: "Yes. How good depends on whose chart you are on. A High Gold at Velocity takes a 285, which is already a Platinum at Hall of Fame and a Diamond at Encore DCS. At StarQuest, High Gold runs from 246 to 265." },
  { q: "Which is higher, Diamond or Platinum?", a: "Where both exist, Diamond is higher: it sits above Platinum at Encore DCS and On Stage America. Many competitions have no Diamond award at all, and at Showbiz, Diamond is the name of a level, not an award." },
  { q: "Why does every competition use different awards?", a: "There is no governing body for dance awards. Each company is its own business, so it picks its own names and its own cutoffs. The judges are not scoring your dancer differently because of the name on the banner." },
  { q: "Does the level change the award?", a: "Usually. At Turn It Up, High Platinum starts at 282 for Competitive, 280 for Intermediate and 275 for Novice. The charts on this page are each company's top competitive level." },
  { q: "How do I compare my dancer from one competition to the next?", a: "Compare the number, not the name, and compare it with the last score from the same company. If you want one ruler all season, score every run in RoutineX: it uses the same 300-point standard each time. It is an AI practice score, not an official one." },
];

export default function ScoreChartPage() {
  const url = `${BASE_URL}/guides/scoring-by-company`;
  const plat = platinumStarts();
  const upper = (id: string) => {
    const c = SCORE_BANDS.find((x) => x.id === id)!;
    const i = c.bands.findIndex((x) => x.name === "Platinum");
    return i > 0 ? c.bands[i - 1].min : 300;
  };
  const pct = (n: number) => ((n - 260) / 40) * 100;
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "Article", headline: TITLE, description: DESCRIPTION, mainEntityOfPage: { "@type": "WebPage", "@id": url }, author: { "@type": "Organization", name: "RoutineX", url: BASE_URL }, publisher: { "@type": "Organization", name: "RoutineX", logo: { "@type": "ImageObject", url: `${BASE_URL}/logo.svg` } } },
      { "@type": "BreadcrumbList", itemListElement: [{ "@type": "ListItem", position: 1, name: "Guides", item: `${BASE_URL}/guides` }, { "@type": "ListItem", position: 2, name: "Score chart", item: url }] },
      { "@type": "FAQPage", mainEntity: FAQ.map((x) => ({ "@type": "Question", name: x.q, acceptedAnswer: { "@type": "Answer", text: x.a } })) },
    ],
  };

  return (
    <div data-stage-page>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <article className="st-wrap max-w-5xl pb-20 pt-3 sm:pt-6">
        <Link href="/guides" className="st-back"><ArrowLeft className="h-4 w-4" aria-hidden /> All guides</Link>
        <h1 className="st-display mt-4 text-balance text-[2.45rem] sm:text-6xl">What does your score mean at each competition?</h1>
        <p className="st-lede mt-5">Take a 284. Across these {SCORE_BANDS.length} competitions it earns {differentAwards(284) === 10 ? "ten" : differentAwards(284)} different awards. Set your own score and see what each one calls it.</p>
        <div className="mt-8"><ScoreAcross /></div>
        <p className="mt-4 text-[0.82rem] leading-relaxed text-zinc-500">Read off each company&apos;s own {SEASON} rules on December 24, 2026. Top competitive level where there is more than one. RoutineX is not affiliated with any of them, and rules can change during a season.</p>

        <section className="mt-20 sm:mt-24" aria-labelledby="platinum">
          <h2 id="platinum" className="st-h2 text-balance">Platinum is not one score</h2>
          <p className="mt-4 max-w-2xl text-[1.05rem] leading-relaxed text-zinc-300">It starts at {scoreText(plat[0].min)} at {plat[0].company} and {scoreText(plat[plat.length - 1].min)} at NYCDA and Velocity. Each bar is the range that earns a Platinum there.</p>
          <div className="mt-8" role="table" aria-label="Where Platinum starts at each competition">
            <div className="hidden grid-cols-[9.5rem_1fr_7rem] gap-4 pb-2 text-xs text-zinc-500 sm:grid" aria-hidden>
              <span /><span className="flex justify-between"><span>260</span><span>270</span><span>280</span><span>290</span><span>300</span></span><span />
            </div>
            {plat.map((p) => (
              <div key={p.id} role="row" className="grid grid-cols-[6.9rem_1fr_3.4rem] items-center gap-3 border-t border-white/10 py-3 sm:grid-cols-[9.5rem_1fr_7rem] sm:gap-4">
                <span role="rowheader" className="truncate text-[0.95rem] font-semibold text-white">{p.company}</span>
                <span className="relative h-2.5 rounded-full bg-white/[0.07]" aria-hidden>
                  <span className="absolute inset-y-0 rounded-full bg-[linear-gradient(90deg,#EC4899,#F97316,#FBBF24)]" style={{ left: `${pct(p.min)}%`, width: `${pct(upper(p.id)) - pct(p.min)}%` }} />
                </span>
                <span role="cell" className="text-right text-[0.95rem] tabular-nums text-zinc-200">{scoreText(p.min)}<span className="hidden text-zinc-500 sm:inline"> and up</span></span>
              </div>
            ))}
          </div>
        </section>

        <section className="mt-20 sm:mt-24" aria-labelledby="charts">
          <h2 id="charts" className="st-h2">Every chart, side by side</h2>
          <div className="st-rail -mx-5 mt-8 items-start scroll-px-5 px-5 sm:!mx-0 sm:items-stretch sm:!grid sm:grid-cols-2 sm:!overflow-visible sm:!px-0 lg:grid-cols-3">
            {SCORE_BANDS.map((c) => (
              <section key={c.id} className="st-card flex w-[17.25rem] flex-col p-5 sm:w-auto" aria-label={`${c.company} score chart`}>
                <h3 className="text-lg font-semibold text-white">{c.company}</h3>
                <p className="mt-0.5 text-[0.82rem] text-zinc-500">{c.level ? `${c.level}, out of ${c.outOf}` : `Out of ${c.outOf}`}</p>
                <dl className="mt-4 flex-1 divide-y divide-white/[0.07] text-[0.95rem]">
                  {c.bands.map((x, i) => (
                    <div key={x.name} className="flex items-baseline justify-between gap-3 py-2">
                      <dt className={i === 0 ? "font-semibold text-amber-300" : "text-zinc-200"}>{x.name}</dt>
                      <dd className="shrink-0 tabular-nums text-zinc-400">{x.range}</dd>
                    </div>
                  ))}
                </dl>
                <p className="mt-4 flex flex-wrap items-center gap-x-5 text-[0.82rem]">
                  <a href={c.source} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-9 items-center gap-1 text-zinc-400 underline decoration-white/20 underline-offset-4 hover:text-white">Their rules <ExternalLink className="h-3 w-3" aria-hidden /></a>
                  {c.eventId && <Link href={`/events/${c.eventId}`} className="inline-flex min-h-9 items-center text-zinc-400 underline decoration-white/20 underline-offset-4 hover:text-white">2027 dates</Link>}
                </p>
              </section>
            ))}
          </div>
          <h3 className="mt-12 text-lg font-semibold text-white">These publish the order, not the scores</h3>
          <ul className="mt-4 divide-y divide-white/10 border-y border-white/10">
            {NAMES_ONLY.map((c) => (
              <li key={c.id} className="grid gap-1 py-4 sm:grid-cols-[9.5rem_1fr] sm:gap-4">
                <span className="font-semibold text-white">{c.eventId ? <Link href={`/events/${c.eventId}`} className="underline-offset-4 hover:underline">{c.company}</Link> : c.company}</span>
                <span className="text-[0.98rem] leading-relaxed text-zinc-300">{c.names.join(", ")}.{c.note ? <span className="text-zinc-500"> {c.note}</span> : null}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="mt-20 sm:mt-24" aria-labelledby="faq">
          <h2 id="faq" className="st-h2">Questions parents ask</h2>
          <dl className="mt-8 grid gap-x-12 gap-y-9 sm:grid-cols-2">
            {FAQ.map((x) => (
              <div key={x.q}>
                <dt className="text-lg font-semibold leading-snug text-white">{x.q}</dt>
                <dd className="mt-2 text-[1rem] leading-relaxed text-zinc-300">{x.a}</dd>
              </div>
            ))}
          </dl>
        </section>

        <div className="mt-20 sm:mt-24"><ReadingCta from="guide-score-chart" title="One ruler for the whole season" line="Award names change every weekend. RoutineX scores each run out of 300 on the same standard, so you can see whether the routine is getting better, and what to fix next." /></div>

        <nav className="mt-14" aria-label="Keep reading">
          <h2 className="text-lg font-semibold text-white">Keep reading</h2>
          <ul className="mt-3 divide-y divide-white/10 border-y border-white/10">
            {[["dance-competition-award-levels-explained", "Dance competition award levels, explained"], ["why-platinum-not-diamond", "Why did we get Platinum and not Diamond?"], ["adjudication-vs-placement", "Adjudication or placement: what the two awards mean"]].map(([slug, t]) => (
              <li key={slug}><Link href={`/guides/${slug}`} className="flex min-h-14 items-center py-3 text-[1.02rem] text-zinc-200 hover:text-white">{t}</Link></li>
            ))}
          </ul>
        </nav>
      </article>
      <FinalCurtain lead="scoring" />
    </div>
  );
}
