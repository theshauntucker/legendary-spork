import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ExternalLink } from "lucide-react";
import FinalCurtain from "@/components/stage/FinalCurtain";
import ReadingCta from "@/components/stage/ReadingCta";
import { ALL_EVENTS, KIND_LABEL, MONTHS, SEASON, SEASON_ORDER, SEASON_YEAR, finalsDates, finalsShort, getEvent, monthsRange, type DanceEvent } from "@/data/competitions";
import { awardAt, getBands, getNames } from "@/data/score-bands";

const BASE_URL = process.env.NEXT_PUBLIC_SITE_URL || "https://routinex.org";

export function generateStaticParams() {
  return ALL_EVENTS.map((e) => ({ eventId: e.id }));
}
export const dynamicParams = false;

const and = (x: string[]) => (x.length < 2 ? x.join("") : `${x.slice(0, -1).join(", ")} and ${x[x.length - 1]}`);

/** The two questions people search: when is it, and what does the score mean. */
function answers(e: DanceEvent) {
  const bands = getBands(e.bands);
  const names = getNames(e.bands);
  const when = e.finals?.length
    ? `${e.kind === "nationals" ? e.name : `${e.name} ${SEASON_YEAR} nationals`}: ${and(e.finals.map((f) => `${f.city}, ${finalsDates(f)}${f.label && e.kind === "nationals" ? ` (${f.label})` : ""}`))}.${e.kind === "nationals" ? "" : ` The ${SEASON} season runs ${monthsRange(e)}.`}`
    : `The ${SEASON} season runs ${monthsRange(e)}. Check the official site for city dates.`;
  const scored = bands
    ? `${e.name} scores out of ${bands.outOf}. ${bands.level ? `At the ${bands.level.replace(/ level$/i, "")} level, ` : ""}${and(bands.bands.map((b) => `${b.name} is ${b.range}`))}.`
    : names
      ? `From the top, ${e.name} awards ${and(names.names)}. It publishes the order but not the score for each one.`
      : null;
  return { bands, names, when, scored };
}

export async function generateMetadata({ params }: { params: Promise<{ eventId: string }> }): Promise<Metadata> {
  const { eventId } = await params;
  const e = getEvent(eventId);
  if (!e) return {};
  const { bands, names } = answers(e);
  const topic = e.finals?.length ? (bands || names ? "Nationals Dates & Award Levels" : e.kind === "nationals" ? "Dates & City" : "Nationals Dates & Cities") : "Season & What to Expect";
  const short = e.name.replace(/ \(.*\)$/, "").replace("National Talent Competition", "").replace("National High School Cheerleading Championship", "High School Nationals").trim();
  const title = `${short} ${SEASON_YEAR}: ${topic}`;
  const first = e.finals?.slice(0, 2).map((f) => `${f.city.replace(/, [A-Z]{2}$/, "")} ${finalsShort(f)}`);
  const description = [
    first?.length ? `${short} ${SEASON_YEAR}: ${first.join(", ")}${e.finals!.length > 2 ? ` and ${e.finals!.length - 2} more` : ""}.` : `${short} runs ${monthsRange(e)}.`,
    bands ? `Award levels by score, from ${bands.bands[0].name} (${bands.bands[0].range}) down.` : names ? `Award levels from ${names.names[0]} down.` : "",
    "How to get a routine ready.",
  ].filter(Boolean).join(" ");
  return {
    title,
    description,
    alternates: { canonical: `/events/${e.id}` },
    openGraph: { title, description, url: `/events/${e.id}`, type: "article", images: [{ url: "/stage/og.jpg", width: 1200, height: 630, alt: "RoutineX" }] },
    twitter: { card: "summary_large_image", title, description, images: ["/stage/og.jpg"] },
  };
}

export default async function EventPage({ params }: { params: Promise<{ eventId: string }> }) {
  const { eventId } = await params;
  const e = getEvent(eventId);
  if (!e) notFound();

  const cheer = e.discipline === "cheer";
  const { bands, names, when, scored } = answers(e);
  const official = e.dates ?? e.website;
  const example = bands && awardAt(284, bands);
  const related = ALL_EVENTS.filter((x) => x.id !== e.id && x.discipline === e.discipline)
    .map((x) => ({ x, near: Number(x.kind === e.kind) + Number(!!x.bands) + Number((x.finals ?? []).some((f) => e.finals?.some((g) => g.city === f.city))) * 2 }))
    .sort((a, b) => b.near - a.near)
    .slice(0, 6)
    .map((r) => r.x);

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "BreadcrumbList", itemListElement: [{ "@type": "ListItem", position: 1, name: "Competitions", item: `${BASE_URL}/events` }, { "@type": "ListItem", position: 2, name: e.name, item: `${BASE_URL}/events/${e.id}` }] },
      // Only events with a posted date and city. A date we don't have is not an event.
      ...(e.finals ?? [])
        .filter((f) => /, [A-Z]{2}$/.test(f.city))
        .map((f) => ({
          "@type": "Event",
          name: [e.name, f.label ?? (e.kind === "nationals" ? null : "Nationals"), SEASON_YEAR].filter(Boolean).join(" "),
          startDate: f.start,
          endDate: f.end,
          eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
          eventStatus: "https://schema.org/EventScheduled",
          location: { "@type": "Place", name: f.venue ?? f.city, address: { "@type": "PostalAddress", addressLocality: f.city.split(",")[0], addressRegion: f.city.slice(-2), addressCountry: "US" } },
          organizer: { "@type": "Organization", name: e.name, url: e.website },
          url: official,
        })),
      { "@type": "FAQPage", mainEntity: [{ q: `When is ${e.name} in ${SEASON_YEAR}?`, a: when }, ...(scored ? [{ q: `How is ${e.name} scored?`, a: scored }] : [])].map((x) => ({ "@type": "Question", name: x.q, acceptedAnswer: { "@type": "Answer", text: x.a } })) },
    ],
  };

  return (
    <div data-stage-page>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <article className="st-wrap max-w-4xl pb-20 pt-3 sm:pt-6">
        <Link href="/events" className="st-back"><ArrowLeft className="h-4 w-4" aria-hidden /> All competitions</Link>
        <h1 className="st-display mt-4 text-balance text-[2.5rem] sm:text-6xl">{e.name}</h1>
        <p className="mt-4 text-[1.02rem] text-zinc-400">{KIND_LABEL[e.kind]}, {monthsRange(e)}</p>
        <p className="mt-5 max-w-2xl text-[1.1rem] leading-relaxed text-zinc-200">{e.description}</p>
        <a href={official} target="_blank" rel="noopener noreferrer" className="st-btn st-btn-ghost mt-7 justify-center">Official {e.dates ? "dates" : "site"} <ExternalLink className="h-4 w-4" aria-hidden /></a>

        {!!e.finals?.length && (
          <section className="mt-14" aria-labelledby="dates">
            <h2 id="dates" className="st-h2">{e.kind === "nationals" ? `${SEASON_YEAR} dates` : e.finals.length > 1 ? `${SEASON_YEAR} nationals` : e.finals[0].label ?? `${SEASON_YEAR} nationals`}</h2>
            <ul className="mt-6 divide-y divide-white/10 border-y border-white/10">
              {e.finals.map((f) => (
                <li key={f.start + f.city} className="grid gap-1 py-4 sm:grid-cols-[13rem_1fr] sm:gap-6">
                  <span className="tabular-nums text-amber-200/90">{finalsDates(f).replace(`, ${SEASON_YEAR}`, "")}</span>
                  <span><span className="block text-[1.05rem] font-semibold text-white">{f.city}</span><span className="block text-[0.95rem] text-zinc-400">{[f.label, f.venue].filter(Boolean).join(" · ")}</span></span>
                </li>
              ))}
            </ul>
          </section>
        )}

        {(bands || names) && (
          <section className="mt-14" aria-labelledby="awards">
            <h2 id="awards" className="st-h2">What the awards mean here</h2>
            {bands ? (
              <>
                <p className="mt-4 max-w-2xl text-[1.05rem] leading-relaxed text-zinc-300">
                  Scored out of {bands.outOf}{bands.level ? `. This is the chart for ${/level$/i.test(bands.level) || /^level/i.test(bands.level) ? bands.level.replace(/^Leap level$/, "the Leap level").replace(/^Diamond level$/, "the Diamond level") : bands.level}` : ""}.{" "}
                  {example && bands.outOf === 300 ? <>A 284 here is {/^[AEIOU]/i.test(example.name) ? "an" : "a"} {example.name}.</> : null}
                </p>
                <dl className="mt-6 divide-y divide-white/10 border-y border-white/10">
                  {bands.bands.map((b, i) => (
                    <div key={b.name} className="flex items-baseline justify-between gap-6 py-3.5 text-[1.05rem]">
                      <dt className={i === 0 ? "font-semibold text-amber-300" : "text-white"}>{b.name}</dt>
                      <dd className="tabular-nums text-zinc-400">{b.range}</dd>
                    </div>
                  ))}
                </dl>
              </>
            ) : (
              <ol className="mt-6 divide-y divide-white/10 border-y border-white/10">
                {names!.names.map((n, i) => <li key={n} className={`py-3.5 text-[1.05rem] ${i === 0 ? "font-semibold text-amber-300" : "text-white"}`}>{n}{i === 0 ? <span className="ml-3 text-sm font-normal text-zinc-500">highest</span> : null}</li>)}
              </ol>
            )}
            <p className="mt-4 flex flex-wrap gap-x-6 gap-y-1 text-[0.95rem]">
              <Link href="/guides/scoring-by-company" className="inline-flex min-h-11 items-center text-zinc-300 underline decoration-white/30 underline-offset-4 hover:text-white">Compare with other competitions</Link>
              <a href={(bands ?? names)!.source} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-1 text-zinc-300 underline decoration-white/30 underline-offset-4 hover:text-white">Their rules <ExternalLink className="h-3.5 w-3.5" aria-hidden /></a>
            </p>
          </section>
        )}

        {e.months.length > 2 && (
          <section className="mt-14" aria-labelledby="season">
            <h2 id="season" className="st-h2">On the road</h2>
            <ul className="mt-6 grid grid-cols-6 gap-2 sm:grid-cols-12">
              {SEASON_ORDER.map((m) => {
                const on = e.months.includes(m);
                return <li key={m} className={`rounded-lg py-2.5 text-center text-[0.85rem] ${on ? "bg-[linear-gradient(135deg,rgba(236,72,153,0.32),rgba(245,158,11,0.3))] font-semibold text-white" : "bg-white/[0.04] text-zinc-600"}`}>{MONTHS[m - 1].slice(0, 3)}<span className="sr-only">{on ? ": events" : ": no events"}</span></li>;
              })}
            </ul>
          </section>
        )}

        <section className="mt-14" aria-labelledby="prep">
          <h2 id="prep" className="st-h2">Getting a routine ready</h2>
          <dl className="mt-6 grid gap-x-10 gap-y-7 sm:grid-cols-3">
            {[
              ["Three weeks out", "Film a full run-through from the front, where the judges sit. Score it, so the first number you see isn't at awards."],
              ["The week before", cheer ? "Clean what is already in the routine. A held stunt and a stuck landing beat one more skill." : "Work on the top two fixes only. A finished knee and a held landing earn more than a new trick."],
              ["The night before", "Walk the first eight counts and the hardest moment. Decide where the eyes go. Then stop."],
            ].map(([t, d]) => <div key={t}><dt className="text-[1.05rem] font-semibold text-white">{t}</dt><dd className="mt-1.5 text-[1rem] leading-relaxed text-zinc-300">{d}</dd></div>)}
          </dl>
        </section>

        <div className="mt-16"><ReadingCta from={`event-${e.id}`} /></div>

        <nav className="mt-14" aria-label="More competitions">
          <h2 className="text-lg font-semibold text-white">{cheer ? "More cheer nationals" : "More dance competitions"}</h2>
          <ul className="mt-3 divide-y divide-white/10 border-y border-white/10">
            {related.map((x) => <li key={x.id}><Link href={`/events/${x.id}`} className="flex min-h-14 items-center justify-between gap-4 py-3 text-[1.02rem] text-zinc-200 hover:text-white"><span>{x.name}</span><span className="shrink-0 text-sm text-zinc-500">{x.finals?.[0] ? finalsShort(x.finals[0]) : monthsRange(x)}</span></Link></li>)}
          </ul>
        </nav>
        <p className="mt-10 text-[0.82rem] leading-relaxed text-zinc-500">Read off the official site on December 24, 2026. RoutineX is not affiliated with {e.name}. Dates and rules can change, so confirm there before you book.</p>
      </article>
      <FinalCurtain lead="scoring" />
    </div>
  );
}
