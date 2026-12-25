"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { KIND_LABEL, MONTHS, finalsShort, monthsRange, type DanceEvent, type EventDiscipline, type Finals } from "@/data/competitions";

type Row = { event: DanceEvent; final: Finals };
const FILTERS: { key: EventDiscipline | "all"; label: string }[] = [
  { key: "all", label: "All" },
  { key: "dance", label: "Dance" },
  { key: "cheer", label: "Cheer" },
];

/** Nationals by month, then every event. One search box works on both. */
export default function CompetitionCalendar({ events, today }: { events: DanceEvent[]; today: string }) {
  const [q, setQ] = useState("");
  const [kind, setKind] = useState<EventDiscipline | "all">("all");
  const term = q.trim().toLowerCase();

  const shown = useMemo(
    () =>
      events.filter(
        (e) =>
          (kind === "all" || e.discipline === kind) &&
          (!term || e.name.toLowerCase().includes(term) || (e.finals ?? []).some((f) => `${f.city} ${f.venue ?? ""} ${f.label ?? ""}`.toLowerCase().includes(term))),
      ),
    [events, kind, term],
  );
  const months = useMemo(() => {
    const rows: Row[] = shown
      .flatMap((event) => (event.finals ?? []).map((final) => ({ event, final })))
      .filter((r) => r.final.end >= today && (!term || r.event.name.toLowerCase().includes(term) || `${r.final.city} ${r.final.venue ?? ""} ${r.final.label ?? ""}`.toLowerCase().includes(term)))
      .sort((a, b) => a.final.start.localeCompare(b.final.start) || a.event.name.localeCompare(b.event.name));
    const by = new Map<string, Row[]>();
    rows.forEach((r) => by.set(r.final.start.slice(0, 7), [...(by.get(r.final.start.slice(0, 7)) ?? []), r]));
    return [...by];
  }, [shown, term, today]);

  return (
    <div>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <label className="relative flex-1">
          <span className="sr-only">Search by event or city</span>
          <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" aria-hidden />
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search an event or a city" className="h-12 w-full rounded-full border border-white/15 bg-white/[0.04] pl-11 pr-4 text-base text-white placeholder:text-zinc-500 focus:border-white/40 focus:outline-none" />
        </label>
        <div className="flex gap-2" role="group" aria-label="Dance or cheer">
          {FILTERS.map((x) => (
            <button key={x.key} type="button" onClick={() => setKind(x.key)} aria-pressed={kind === x.key} className={`h-12 flex-1 rounded-full border px-5 text-[0.95rem] font-semibold transition-colors sm:flex-none ${kind === x.key ? "border-white bg-white text-black" : "border-white/15 text-zinc-300 hover:bg-white/[0.06]"}`}>{x.label}</button>
          ))}
        </div>
      </div>

      {months.length > 0 && (
        <section className="mt-12" aria-labelledby="nationals">
          <h2 id="nationals" className="st-h2">Nationals by date</h2>
          <div className="mt-6 border-t border-white/10">
            {months.map(([key, rows], i) => (
              // Native disclosure: every date is in the page for search, two months are open.
              <details key={`${key}-${term ? "s" : ""}`} open={i < 2 || !!term} className="group border-b border-white/10">
                <summary className="flex min-h-16 cursor-pointer list-none items-center justify-between gap-4 [&::-webkit-details-marker]:hidden">
                  <span className="font-[family-name:var(--font-display)] text-[1.45rem] font-semibold text-white">{MONTHS[Number(key.slice(5)) - 1]} <span className="text-zinc-500">{key.slice(0, 4)}</span></span>
                  <span className="flex items-center gap-3 text-sm text-zinc-400">{rows.length} {rows.length === 1 ? "event" : "events"}<span className="text-xl leading-none text-zinc-500 transition-transform group-open:rotate-45" aria-hidden>+</span></span>
                </summary>
                <ul className="pb-4">
                  {rows.map(({ event, final }) => (
                    <li key={`${event.id}-${final.start}-${final.city}`}>
                      <Link href={`/events/${event.id}`} className="group/row -mx-3 grid grid-cols-[6.4rem_1fr] gap-4 rounded-xl px-3 py-3 hover:bg-white/[0.04] sm:grid-cols-[9rem_1fr_auto]">
                        <span className="pt-px text-[0.95rem] tabular-nums text-amber-200/90">{finalsShort(final)}</span>
                        <span className="min-w-0">
                          <span className="block text-[1.02rem] font-semibold leading-snug text-white underline-offset-4 group-hover/row:underline">{event.name}</span>
                          <span className="mt-0.5 block text-[0.9rem] leading-snug text-zinc-400">{[final.label, final.city, final.venue].filter(Boolean).join(" · ")}</span>
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </details>
            ))}
          </div>
        </section>
      )}

      <section className="mt-16" aria-labelledby="events">
        <h2 id="events" className="st-h2">Every event</h2>
        {shown.length ? (
          <ul className="mt-6 grid border-t border-white/10 sm:grid-cols-2 sm:gap-x-12">
            {[...shown].sort((a, b) => a.name.localeCompare(b.name)).map((e) => (
              <li key={e.id} className="border-b border-white/10">
                <Link href={`/events/${e.id}`} className="group block py-4">
                  <span className="block text-[1.05rem] font-semibold leading-snug text-white underline-offset-4 group-hover:underline">{e.name}</span>
                  <span className="mt-1 block text-[0.9rem] text-zinc-400">{KIND_LABEL[e.kind]}, {monthsRange(e)}{e.bands ? <span className="text-amber-200/80"> · score chart</span> : null}</span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-6 text-[1.02rem] leading-relaxed text-zinc-300">
            Nothing here for &ldquo;{q}&rdquo;.{" "}
            <button type="button" onClick={() => { setQ(""); setKind("all"); }} className="font-semibold text-white underline decoration-white/30 underline-offset-4">Show everything</button>
          </p>
        )}
      </section>
    </div>
  );
}
