import FinalCurtain from "@/components/stage/FinalCurtain";
import ReadingCta from "@/components/stage/ReadingCta";

export default function AboutPage() {
  return (
    <div data-stage-page>
      <section className="st-hero relative overflow-hidden">
        <picture className="absolute inset-0">
          <source srcSet="/stage/stage-2-1600.webp" type="image/webp" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/stage/stage-2-1600.jpg" alt="" className="h-full w-full object-cover object-[78%_40%]" fetchPriority="high" />
        </picture>
        <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(9,9,11,0.25)_0%,rgba(9,9,11,0.35)_45%,#09090B_100%)]" />
        <div className="st-wrap relative max-w-3xl pb-10 pt-[46vh] sm:pt-[52vh]">
          <h1 className="st-display text-balance text-[2.9rem] sm:text-7xl">Built by dance parents</h1>
          <p className="st-lede mt-5 !text-zinc-200">We&apos;re not choreographers. We&apos;re not judges. We sit in the audience, same as you.</p>
        </div>
      </section>

      <article className="st-wrap max-w-3xl pb-20 pt-8">
        <div className="st-prose">
          <p>We&apos;ve sat through a lot of competitions watching our dancer pour everything she has into a two-minute routine. We&apos;ve seen her walk off that stage not knowing if she nailed it or missed something. We&apos;ve watched her wait for scores that came back as a number, with no explanation of what the judges saw.</p>
          <p>That never felt right. These dancers train all year. They give up weekends and holidays for this. They deserve to know what worked, what&apos;s holding them back, and what to work on next.</p>
          <p>That is what RoutineX does. Specific, honest feedback in minutes, from a video that is already on your phone.</p>

          <h2>More than a number</h2>
          <p>When a 14-year-old reads that her arabesque at 1:17 showed &ldquo;beautiful port de bras with consistent épaulement,&rdquo; she knows what to bring to her next rehearsal. When she reads that her floor work at 2:34 needs more precision, she has a target. Not a vague feeling. A target.</p>
          <p>Not every family can pay for private critiques. Every dancer should be able to get one.</p>

          <h2>Sometimes they need to hear it from someone else</h2>
          <p>Our dancer has an incredible coach. She has parents who show up to every competition, every rehearsal, every late-night run-through. We tell her she&apos;s amazing. We tell her what to fix.</p>
          <p>And sometimes it doesn&apos;t land. Not because she doesn&apos;t trust us. Because we&apos;re her parents, and we&apos;re supposed to say that. When the same note comes from outside that circle, she hears it differently. And she works harder because of it.</p>

          <h2>What it is, and what it isn&apos;t</h2>
          <p>RoutineX gives an AI practice score. It is an estimate built on competition judging categories, not an official result, and a real panel may score higher or lower. It doesn&apos;t replace a coach or a studio. It&apos;s an extra set of eyes between lessons.</p>
          <p className="!mt-9 text-zinc-400">The RoutineX family</p>
        </div>
        <div className="mt-16"><ReadingCta from="about" title="See what it says about your routine" /></div>
      </article>
      <FinalCurtain lead="scoring" />
    </div>
  );
}
