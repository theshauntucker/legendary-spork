import Link from "next/link";

/** Ordered by how often families actually ask (Bayda chats, Nov 2026). */
export const FAQ_ITEMS: Array<{ q: string; a: string; link?: { href: string; label: string } }> = [
  { q: "Is RoutineX free?", a: "Your first routine is scored free, with no card. You get a free sample report: the score out of 300, the award level, all three judges' numbers, every timestamp and circled frame, and one note in full. The rest of that report unlocks from $1.99." },
  { q: "What does it cost after the free one?", a: "One full report is $1.99. Five are $9.99 and never expire. Season Member is $4.99 a month for four full reports every month, with practice plans and the Season Tracker included, and you can cancel any time. A credit is only used when a report actually comes back." },
  { q: "How does it work?", a: "Film one full run-through on your phone. Create your free account, choose the video, and pick the style, age division and solo or group. In one to three minutes you get a score out of 300, an award level, three judges' breakdowns and timestamped notes. It works in any browser or in the iPhone app." },
  { q: "What is in the full report?", a: "A total score out of 300 with an award level (High Gold, Platinum or Diamond). A breakdown from three simulated judges across Technique, Performance, Choreography and Overall Impression. Written feedback for each category, timestamped notes circled on the exact frame, and a fix-first list with the top priorities in order and a drill for each." },
  { q: "Where do I find my report afterward?", a: "On Home, and in the email we send when it's ready. Tap any routine to open its report again. The Season tab puts every score for each dancer on one chart." },
  { q: "Is there an app?", a: "Yes, for iPhone: routinex.org/app opens it on the App Store. On Android or a computer, RoutineX works in the browser with the same login, and your reports are in both." },
  { q: "I'm the dancer and I don't have a card. Can a parent pay?", a: "Yes. Open your sample report and tap Ask a parent to open it. It sends them a link that shows your score and what opens. They pay there, no account needed, and the full report opens on your phone." },
  { q: "Does it work for cheer and for group routines?", a: "Yes. Dance and cheer are scored on their own rubrics, and solos, duos, groups and full teams all work. For Spotlight on a group video, you tap your dancer on the first frame and everyone else is blurred on your phone before any frame is uploaded.", link: { href: "/sample-analysis/cheer", label: "Read a sample cheer report" } },
  { q: "How accurate is the score?", a: "It is a practice estimate on a 300-point competition-style rubric, not an official score. Every competition and every panel scores a little differently, so use RoutineX to find what to fix and to track whether the routine is improving, rather than to predict an exact number. RoutineX scores land between 271 and 300, from High Gold to Diamond." },
  { q: "What would my score be called at my competition?", a: "It depends who is running it. A 284 is a Diamond at Encore DCS, a Platinum at EnerGy, a High Gold at Hall of Fame and a Gold at NYCDA. We keep a chart of 16 competitions, taken from their own rules.", link: { href: "/guides/scoring-by-company", label: "Look up a score" } },
  { q: "What happens to the video?", a: "It never leaves your phone. Still frames are extracted on your device and only those are sent. Scoring frames are deleted within 24 hours. Spotlight keeps the frames used in your report so you can reopen it, and you can delete the report and its frames any time." },
  { q: "What is RoutineX Spotlight?", a: "A deeper look at one dancer's technique. Routine scoring judges the whole routine the way a competition panel does. Spotlight tracks 60–80 frames of one dancer, picks the moments worth freezing on, and draws the lines, angles and corrections on the dancer's own frames, with drills and a four-week plan. You get it on the web and as a PDF. $14.99, one-time." },
  { q: "How long does it take?", a: "Routine scoring: usually one to three minutes. Spotlight: two to three minutes, because it tracks and measures every frame before the write-up. You can close the tab — the PDF lands in your inbox." },
  { q: "What if the report misses the mark?", a: "Email us what was off and we credit your account. The founder answers those emails himself." },
];

export default function StageFAQ({ heading = true }: { /** Off on /faq, which has its own. */ heading?: boolean }) {
  return (
    <section id="faq" className={`relative scroll-mt-24 ${heading ? "py-20 sm:py-28" : "pb-20 pt-8 sm:pb-28"}`}>
      <div className={`st-wrap ${heading ? "grid gap-10 lg:grid-cols-[minmax(0,20rem)_1fr] lg:gap-16" : ""}`}>
        {heading && (
          <div data-reveal>
            <h2 className="st-h2">What families ask first.</h2>
          </div>
        )}
        <div className="divide-y divide-white/10" data-reveal="fade">
          {FAQ_ITEMS.map((f) => (
            <details key={f.q} className="group py-5">
              <summary className="flex cursor-pointer list-none items-start justify-between gap-6 text-lg font-semibold marker:content-none">
                {f.q}
                <span aria-hidden className="mt-1 text-zinc-500 transition-transform duration-300 group-open:rotate-45">+</span>
              </summary>
              <p className="mt-3 max-w-2xl text-[15.5px] leading-relaxed text-zinc-400">{f.a}</p>
              {f.link && <Link href={f.link.href} className="mt-2 inline-flex min-h-11 items-center text-[15.5px] font-semibold text-white underline decoration-white/30 underline-offset-4">{f.link.label}</Link>}
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
