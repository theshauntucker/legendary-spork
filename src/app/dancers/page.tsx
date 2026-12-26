import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ChevronRight, Plus } from "lucide-react";
import { awardFor, distanceLine } from "@/lib/award";
import { SEASON_SELECT, toSeasonEntries } from "@/lib/season-entries";
import { createClient, createServiceClient } from "@/lib/supabase/server";
import type { SeasonEntry } from "@/components/season/SeasonView";

export const metadata: Metadata = {
  title: "Season Tracker — RoutineX",
  description: "Every score this season, by dancer.",
  robots: { index: false, follow: false },
};

export default async function SeasonPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const svc = await createServiceClient();
  const { data: videos } = await svc.from("videos").select(SEASON_SELECT).eq("user_id", user.id).eq("status", "analyzed");

  const byDancer = new Map<string, unknown[]>();
  for (const v of (videos ?? []) as unknown as Array<{ dancer_name: string | null }>) {
    const name = v.dancer_name?.trim() || "No name";
    byDancer.set(name, [...(byDancer.get(name) ?? []), v]);
  }
  const dancers = [...byDancer]
    .map(([name, rows]) => ({ name, entries: toSeasonEntries(rows) }))
    .filter((d) => d.entries.length)
    .sort((a, b) => new Date(b.entries.at(-1)!.date).getTime() - new Date(a.entries.at(-1)!.date).getTime());

  return (
    <div className="rx-screen">
      <h1 className="rx-h1">Season Tracker</h1>
      <p className="rx-sub mt-1.5">{dancers.length ? "Every score, by dancer. Tap one to see the whole season." : "Score a routine, then score it again after practice. The change shows up here."}</p>

      {dancers.length === 0 ? (
        <section className="rx-card rx-card-lit rx-pad mt-6">
          <svg viewBox="0 0 320 110" className="w-full" aria-hidden>
            <defs><linearGradient id="st-l" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#9333EA" /><stop offset=".5" stopColor="#EC4899" /><stop offset="1" stopColor="#FBBF24" /></linearGradient></defs>
            {[24, 54, 84].map((y) => <line key={y} x1="0" x2="320" y1={y} y2={y} stroke="rgba(255,255,255,.12)" strokeDasharray="3 6" />)}
            <polyline points="14,92 92,74 170,80 248,50 306,26" fill="none" stroke="url(#st-l)" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" opacity=".55" />
            <circle cx="306" cy="26" r="6" fill="#FBBF24" />
          </svg>
          <h2 className="rx-h2 mt-4">The first score starts the line</h2>
          <p className="rx-sub mt-1.5">Each run adds a point, with what improved and what slipped since the last one.</p>
          <Link href="/upload" className="rx-btn rx-btn-main rx-block mt-5"><Plus className="h-5 w-5" aria-hidden /> Score a routine</Link>
        </section>
      ) : (
        <>
          <div className="mt-6 space-y-3.5">{dancers.map((d) => <DancerCard key={d.name} name={d.name} entries={d.entries} />)}</div>
          <Link href="/upload" className="rx-btn rx-btn-quiet rx-block mt-5"><Plus className="h-5 w-5" aria-hidden /> Score a routine</Link>
        </>
      )}
    </div>
  );
}

function DancerCard({ name, entries }: { name: string; entries: SeasonEntry[] }) {
  const latest = entries[entries.length - 1];
  const change = entries.length > 1 ? latest.score - entries[0].score : null;
  const lo = Math.min(...entries.map((e) => e.score));
  const hi = Math.max(...entries.map((e) => e.score));
  return (
    <Link href={`/dancers/${encodeURIComponent(name)}`} className="rx-card rx-pad block">
      <span className="flex items-start justify-between gap-4">
        <span className="min-w-0">
          <span className="block truncate font-[family-name:var(--font-display)] text-[1.5rem] font-semibold leading-tight">{name === "No name" ? "Routines with no name" : name}</span>
          <span className="mt-0.5 block text-[0.88rem] text-[#A9A7B2]">{entries.length} {entries.length === 1 ? "run" : "runs"} · best {hi}</span>
        </span>
        <span className="shrink-0 text-right">
          <span className="block font-[family-name:var(--font-display)] text-[2.2rem] font-semibold leading-none tabular-nums">{latest.score}</span>
          <span className="mt-1 block text-[0.84rem] font-semibold text-[#FCD34D]">{awardFor(latest.score)}</span>
        </span>
      </span>
      <span className="mt-3 flex items-end justify-between gap-4">
        <span className="text-[0.88rem] text-[#C9C6D2]">
          {change !== null && change !== 0 && <span className={`block font-bold ${change > 0 ? "text-[#FCD34D]" : "text-rose-200"}`}>{change > 0 ? `+${change}` : change} since the first run</span>}
          {distanceLine(latest.score)}
        </span>
        <span className="flex items-center gap-3">
          {entries.length > 1 && (
            <span className="flex h-7 items-end gap-[3px]" aria-hidden>
              {entries.slice(-8).map((e, i, arr) => (
                <span key={e.videoId} className={`w-1.5 rounded-t ${i === arr.length - 1 ? "bg-gradient-to-t from-[#EC4899] to-[#FBBF24]" : "bg-white/20"}`} style={{ height: `${28 + ((e.score - lo) / Math.max(1, hi - lo)) * 72}%` }} />
              ))}
            </span>
          )}
          <ChevronRight className="h-5 w-5 text-[#85838F]" aria-hidden />
        </span>
      </span>
    </Link>
  );
}
