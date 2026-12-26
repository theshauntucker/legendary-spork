import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import AppStoreBadge from "@/components/AppStoreBadge";
import AppScreen from "@/components/stage/AppScreen";
import FinalCurtain from "@/components/stage/FinalCurtain";
import StageMotion from "@/components/stage/StageMotion";

export const metadata: Metadata = {
  title: "Get the RoutineX App for iPhone",
  description:
    "Download RoutineX for iPhone: score a dance or cheer routine out of 300, see the exact moments circled, and track every score of the season. On Android it works in your browser.",
  alternates: { canonical: "/download" },
};

const SCREENS = [
  { name: "score", title: "A score out of 300", line: "Three AI judges, four categories, an award level.", alt: "A report: 284 out of 300, Platinum" },
  { name: "moments", title: "The second it happened", line: "What is working and what costs points, circled.", alt: "Two moments with the working leg and the standing knee circled" },
  { name: "fixes", title: "What to fix first", line: "Ranked by what each fix is worth, with a drill.", alt: "The list of fixes with a drill for each" },
  { name: "season", title: "The whole season", line: "Every run on one chart, for every dancer.", alt: "The Season Tracker chart from 271 to 284" },
  { name: "plan", title: "Two weeks of practice", line: "A plan built from the judge sheet. Tick off each day.", alt: "A practice plan with drills for Monday" },
] as const;

/** Where routinex.org/app sends everything that is not an iPhone. */
export default async function DownloadPage() {
  const ua = (await headers()).get("user-agent") ?? "";
  const iphone = /iPhone|iPad|iPod/.test(ua);
  const android = /Android/.test(ua);
  return (
    <div data-stage-page>
      <section className="st-hero relative overflow-hidden pt-32 lg:pt-40">
        <div className="st-pool left-[60%] top-0 h-[36rem] w-[56rem] -translate-x-1/2 bg-[radial-gradient(closest-side,rgba(249,115,22,0.17),rgba(236,72,153,0.1),transparent)]" />
        <div className="st-wrap relative grid items-center gap-14 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]">
          <div>
            <h1 className="st-display text-[2.6rem] sm:text-6xl">{android ? "RoutineX on your phone, now." : "RoutineX for iPhone."}</h1>
            <p className="st-lede mt-5">
              {android
                ? "No download needed. Everything works in the browser you are using, and you can add it to your home screen from the menu."
                : "Film a routine, get a judge-style score out of 300 in minutes, and see exactly what to fix. For dance and cheer."}
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-6">
              {android ? (
                <Link href="/signup" className="st-btn st-btn-sunset justify-center">Score my first routine free</Link>
              ) : (
                <AppStoreBadge variant="white" height={60} from="download" />
              )}
              {!android && !iphone && (
                <div className="flex items-center gap-4">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src="/app/qr.svg" alt="Code to scan with an iPhone camera: routinex.org/app" className="h-[132px] w-[132px] rounded-2xl" />
                  <p className="max-w-[10rem] text-sm leading-snug text-zinc-400">Point your iPhone camera here, or type <span className="whitespace-nowrap font-semibold text-white">routinex.org/app</span></p>
                </div>
              )}
            </div>
            {!android && (
              <p className="mt-7 text-sm text-zinc-400">
                Free to download, and your first routine is scored free. On Android or a computer, <Link href="/signup" className="text-white underline decoration-white/30 underline-offset-4">use it in your browser</Link>. Same login everywhere.
              </p>
            )}
          </div>
          <AppScreen name="score" alt="A report in the app: 284 out of 300, Platinum" eager className="mx-auto w-[min(17.5rem,72vw)] lg:w-[20rem]" />
        </div>
      </section>

      <section className="py-20 sm:py-28">
        <div className="st-wrap" data-reveal><h2 className="st-h2">What&apos;s in it</h2></div>
        <div className="st-rail mt-10 scroll-px-5 px-5 sm:scroll-px-8 sm:px-8 xl:justify-center" data-reveal>
          {SCREENS.slice(1).map((s) => (
            <figure key={s.name} className="w-[15.5rem]">
              <AppScreen name={s.name} alt={s.alt} />
              <figcaption className="mt-5"><span className="block text-lg font-semibold text-white">{s.title}</span><span className="mt-1 block text-[0.95rem] leading-snug text-zinc-400">{s.line}</span></figcaption>
            </figure>
          ))}
        </div>
        <p className="mt-8 px-5 text-center text-xs text-zinc-500">Real screens from the app. Sample data, AI-generated dancer. AI practice score, not an official competition score.</p>
      </section>
      <FinalCurtain lead="scoring" />
      <StageMotion />
    </div>
  );
}
