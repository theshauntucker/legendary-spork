import AppStoreBadge from "@/components/AppStoreBadge";
import AppScreen from "./AppScreen";

/**
 * The iPhone app, shown as it is. Every screen is a capture of the live app
 * (sample data, AI-generated dancer), in public/app/screens.
 */
export default function AppShowcase() {
  return (
    <section id="app" className="web-only relative overflow-hidden py-24 sm:py-32">
      <div className="st-pool left-1/2 top-[18%] h-[34rem] w-[52rem] -translate-x-1/2 bg-[radial-gradient(closest-side,rgba(236,72,153,0.14),rgba(249,115,22,0.07),transparent)]" />
      <div className="st-wrap relative grid items-center gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)] lg:gap-16">
        <div data-reveal>
          <h2 className="st-h2">The judge sheet, in your pocket.</h2>
          <p className="st-lede mt-5">
            Score a run-through at the studio, read the fixes on the ride home, run the drills that night. RoutineX for iPhone keeps every score of the season in one place.
          </p>
          <ul className="mt-7 space-y-3.5 text-[1.02rem] text-zinc-200">
            {[
              "Pick a video. It never leaves the phone.",
              "The second it happened, circled on the frame",
              "A chart of every score, for every dancer",
            ].map((t) => (
              <li key={t} className="flex gap-3"><span aria-hidden className="mt-[0.6rem] h-1.5 w-1.5 shrink-0 rounded-full bg-gradient-to-r from-[#EC4899] to-[#FBBF24]" />{t}</li>
            ))}
          </ul>
          <div className="mt-9 flex flex-wrap items-center gap-6">
            <AppStoreBadge variant="white" height={56} from="home" />
            <div className="hidden items-center gap-4 lg:flex">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/app/qr.svg" alt="Code to scan with an iPhone camera: routinex.org/app" width={104} height={104} className="h-[104px] w-[104px] rounded-2xl" />
              <p className="max-w-[9rem] text-sm leading-snug text-zinc-400">Scan it with your iPhone camera</p>
            </div>
          </div>
          <p className="mt-6 text-xs text-zinc-500">Android or a computer? It works in any browser, with the same login.</p>
        </div>

        <div data-reveal="frame" style={{ "--d": 1 } as React.CSSProperties}>
          <div className="st-phones mx-auto max-w-[44rem]">
            <AppScreen name="moments" alt="A moment from the report: the standing knee circled at 0:26, with the note" />
            <AppScreen name="score" alt="A report in the app: 284 out of 300, Platinum, 6 points from Diamond" />
            <AppScreen name="season" alt="The Season Tracker: seven scores from 271 to 284 on a chart" />
          </div>
          <p className="mt-7 text-center text-xs text-zinc-500">Real screens from the app. Sample data, AI-generated dancer.</p>
        </div>
      </div>
    </section>
  );
}
