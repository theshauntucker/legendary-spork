/** Ordered by how often families actually ask (Bayda chats, Nov 2026). */
export const FAQ_ITEMS: Array<{ q: string; a: string }> = [
  { q: "Is RoutineX free?", a: "Creating an account is free, and you can read a full sample report without paying anything. Your first routine analysis is 99¢, one time. After that it is $1.99 each, $9.99 for five, or $4.99 a month for four as a Season Member. A credit is only used when a report actually comes back." },
  { q: "How does it work?", a: "Film a run-through on your phone. Create your free account, choose the video, and add the routine name, age division, style and entry type. In one to three minutes you get a score out of 300, an award level, three judges' breakdowns and timestamped notes. It works in any browser or in the iPhone app." },
  { q: "What is in the report?", a: "A total score out of 300 with an award level (Gold, High Gold, Platinum or Diamond). A breakdown from three simulated judges across Technique, Performance, Choreography and Overall Impression. Written feedback for each category, timestamped notes tied to exact moments in the routine, and an improvement roadmap with the top priorities in order." },
  { q: "Where do I find my report afterward?", a: "On your dashboard (the Home tab in the iPhone app) under Your Routines. Tap any routine to reopen the full report. The Season Tracker groups reports by dancer so you can see score history side by side." },
  { q: "Does it work for cheer and for group routines?", a: "Yes. Dance and cheer are scored on their own rubrics, and solos, duos, groups and full teams all work. For Spotlight on a group video, you tap your dancer on the first frame and everyone else is blurred on your phone before any frame is uploaded." },
  { q: "How accurate is the score?", a: "It is a practice estimate on a 300-point competition-style rubric, not an official score. Every competition and every panel scores a little differently, so use RoutineX to find what to fix and to track whether the routine is improving, rather than to predict an exact number." },
  { q: "What happens to the video?", a: "It never leaves your phone. Still frames are extracted on your device and only those are sent. Scoring frames are deleted within 24 hours. Spotlight keeps the frames used in your report so you can reopen it, and you can delete the report and its frames any time." },
  { q: "What is RoutineX Spotlight?", a: "A deeper look at one dancer's technique. Routine scoring judges the whole routine the way a competition panel does. Spotlight tracks 60–80 frames of one dancer, picks the moments worth freezing on, and draws the lines, angles and corrections on the dancer's own frames, with drills and a four-week plan. You get it on the web and as a PDF. $14.99, one-time." },
  { q: "How long does it take?", a: "Routine scoring: usually one to three minutes. Spotlight: two to three minutes, because it tracks and measures every frame before the write-up. You can close the tab — the PDF lands in your inbox." },
  { q: "What if the report misses the mark?", a: "Email us what was off and we credit your account. The founder answers those emails himself." },
];

export default function StageFAQ() {
  return (
    <section id="faq" className="relative scroll-mt-24 py-20 sm:py-28">
      <div className="st-wrap grid gap-10 lg:grid-cols-[minmax(0,20rem)_1fr] lg:gap-16">
        <div>
          <p className="st-runner">Questions</p>
          <h2 className="st-h2 mt-3">Things families ask before they upload.</h2>
        </div>
        <div className="divide-y divide-white/10">
          {FAQ_ITEMS.map((f) => (
            <details key={f.q} className="group py-5">
              <summary className="flex cursor-pointer list-none items-start justify-between gap-6 text-lg font-semibold marker:content-none">
                {f.q}
                <span aria-hidden className="mt-1 text-zinc-500 transition-transform group-open:rotate-45">+</span>
              </summary>
              <p className="mt-3 max-w-2xl text-[15.5px] leading-relaxed text-zinc-400">{f.a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
