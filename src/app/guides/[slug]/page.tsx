import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import FinalCurtain from "@/components/stage/FinalCurtain";
import ReadingCta from "@/components/stage/ReadingCta";
import ScoreAcross from "@/components/stage/ScoreAcross";
import { GUIDES, getGuide, type GuideSection } from "@/data/guides";

const BASE_URL = process.env.NEXT_PUBLIC_BASE_URL || "https://routinex.org";

export function generateStaticParams() {
  return GUIDES.map((g) => ({ slug: g.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const guide = getGuide(slug);
  if (!guide) {
    return { title: "Guide Not Found" };
  }
  const url = `/guides/${guide.slug}`;
  return {
    title: guide.metaTitle,
    description: guide.metaDescription,
    alternates: {
      canonical: url,
    },
    openGraph: {
      title: guide.metaTitle,
      description: guide.metaDescription,
      type: "article",
      url,
    },
    robots: {
      index: true,
      follow: true,
    },
  };
}

export default async function GuidePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const guide = getGuide(slug);
  if (!guide) notFound();

  const canonical = `${BASE_URL}/guides/${guide.slug}`;

  const related = guide.relatedSlugs
    .map((s) => getGuide(s))
    .filter((g): g is NonNullable<typeof g> => Boolean(g));

  const articleLd = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: guide.title,
    description: guide.metaDescription,
    mainEntityOfPage: {
      "@type": "WebPage",
      "@id": canonical,
    },
    author: {
      "@type": "Organization",
      name: "RoutineX",
      url: BASE_URL,
    },
    publisher: {
      "@type": "Organization",
      name: "RoutineX",
      logo: {
        "@type": "ImageObject",
        url: `${BASE_URL}/logo.svg`,
      },
    },
  };

  const faqLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: guide.faq.map((item) => ({
      "@type": "Question",
      name: item.q,
      acceptedAnswer: {
        "@type": "Answer",
        text: item.a,
      },
    })),
  };

  const crumbs = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Guides", item: `${BASE_URL}/guides` },
      { "@type": "ListItem", position: 2, name: guide.title, item: canonical },
    ],
  };
  // The awards guide is where most people arrive from search, and what they
  // came for is the scores: the tool goes above the reading.
  const awards = guide.slug === "dance-competition-award-levels-explained";
  const [first, ...rest] = guide.sections;

  return (
    <div data-stage-page>
      {[articleLd, faqLd, crumbs].map((x, i) => <script key={i} type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(x) }} />)}
      <article className="st-wrap max-w-3xl pb-20 pt-3 sm:pt-6">
        <Link href="/guides" className="st-back"><ArrowLeft className="h-4 w-4" aria-hidden /> All guides</Link>
        <h1 className="st-display mt-4 text-balance text-[2.3rem] sm:text-[3.25rem]">{guide.title}</h1>
        <p className="mt-4 text-sm text-zinc-500">{guide.readingTime.replace("min read", "minute read")}</p>

        {awards ? (
          <div className="mt-7">
            <p className="text-[1.08rem] leading-relaxed text-zinc-200">There is no shared scale. Platinum starts at 265.5 at StarQuest and 290 at NYCDA. Set a score and see what each competition calls it.</p>
            <div className="mt-6"><ScoreAcross limit={8} more /></div>
          </div>
        ) : (
          <Link href={`/signup?ref=guide-${guide.slug}`} className="st-btn st-btn-sunset mt-6 w-full justify-center sm:w-auto">Score my first routine free</Link>
        )}

        <div className="st-prose mt-10">
          <Section s={first} />
        </div>
        {awards && <div className="mt-12"><ReadingCta from={`guide-${guide.slug}`} title="See your number before awards do" line="Film a run-through on your phone. Get a score out of 300 in minutes, with the moments to fix circled." /></div>}
        <div className="st-prose mt-10">
          {rest.map((s, i) => <Section key={i} s={s} />)}
        </div>

        <section className="mt-16">
          <h2 className="st-h2">Quick answers</h2>
          <dl className="mt-6 divide-y divide-white/10 border-y border-white/10">
            {guide.faq.map((x) => (
              <div key={x.q} className="py-5">
                <dt className="text-[1.08rem] font-semibold leading-snug text-white">{x.q}</dt>
                <dd className="mt-2 text-[1rem] leading-relaxed text-zinc-300">{x.a}</dd>
              </div>
            ))}
          </dl>
        </section>

        {!awards && <div className="mt-16"><ReadingCta from={`guide-${guide.slug}`} /></div>}

        <nav className="mt-14" aria-label="Keep reading">
          <h2 className="text-lg font-semibold text-white">Keep reading</h2>
          <ul className="mt-3 divide-y divide-white/10 border-y border-white/10">
            <li><Link href="/guides/scoring-by-company" className="flex min-h-14 items-center py-3 text-[1.02rem] text-zinc-200 hover:text-white">What does your score mean at each competition?</Link></li>
            {related.map((r) => <li key={r.slug}><Link href={`/guides/${r.slug}`} className="flex min-h-14 items-center py-3 text-[1.02rem] text-zinc-200 hover:text-white">{r.title}</Link></li>)}
            <li><Link href="/events" className="flex min-h-14 items-center py-3 text-[1.02rem] text-zinc-200 hover:text-white">2027 competition calendar</Link></li>
          </ul>
        </nav>
      </article>
      <FinalCurtain lead="scoring" />
    </div>
  );
}

function Section({ s }: { s: GuideSection }) {
  return (
    <>
      {s.heading && <h2>{s.heading}</h2>}
      {s.paragraphs.map((p, i) => <p key={i}>{p}</p>)}
      {s.list && <ul>{s.list.map((x, i) => <li key={i}>{x}</li>)}</ul>}
    </>
  );
}
