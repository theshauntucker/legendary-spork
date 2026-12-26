import type { Metadata } from "next";
import FinalCurtain from "@/components/stage/FinalCurtain";
import ReadingCta from "@/components/stage/ReadingCta";
import { ALL_EVENTS, SEASON_YEAR } from "@/data/competitions";
import CompetitionCalendar from "./CompetitionCalendar";

const nationals = ALL_EVENTS.reduce((n, e) => n + (e.finals?.length ?? 0), 0);
const TITLE = `Dance & Cheer Competitions ${SEASON_YEAR}: Nationals Dates & Cities`;
const DESCRIPTION = `${SEASON_YEAR} nationals dates and cities for StarQuest, StarPower, Showstopper, KAR, NYCDA, NCA, UCA and more. ${ALL_EVENTS.length} dance and cheer events, with score charts and season months.`;

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/events" },
  openGraph: { title: TITLE, description: DESCRIPTION, url: "/events", type: "website", images: [{ url: "/stage/og.jpg", width: 1200, height: 630, alt: "RoutineX" }] },
};

// Past nationals drop off the list on their own.
export const revalidate = 43200;

export default function EventsPage() {
  const today = new Date().toISOString().slice(0, 10);
  return (
    <div data-stage-page>
      <div className="st-wrap max-w-5xl pb-20 pt-8 sm:pt-14">
        <h1 className="st-display max-w-3xl text-balance text-[2.5rem] sm:text-6xl">Dance and cheer competitions, {SEASON_YEAR}</h1>
        <p className="st-lede mt-5">{nationals} nationals dates with cities, and when each tour is on the road. Read off the organizers&apos; own sites on December 24, 2026.</p>
        <div className="mt-9"><CompetitionCalendar events={ALL_EVENTS} today={today} /></div>
        <div className="mt-20"><ReadingCta from="events" /></div>
        <p className="mt-8 text-[0.82rem] leading-relaxed text-zinc-500">RoutineX is not affiliated with any of these events. Dates and venues change, so confirm on the official site before you book a hotel.</p>
      </div>
      <FinalCurtain lead="scoring" />
    </div>
  );
}
