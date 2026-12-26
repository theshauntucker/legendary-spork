import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import SeasonView from "@/components/season/SeasonView";
import { SEASON_SELECT, toSeasonEntries } from "@/lib/season-entries";
import { createClient, createServiceClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Season — RoutineX", robots: { index: false, follow: false } };

export default async function DancerSeasonPage({ params }: { params: Promise<{ dancerName: string }> }) {
  const { dancerName: encoded } = await params;
  const dancerName = decodeURIComponent(encoded);

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const svc = await createServiceClient();
  const base = svc.from("videos").select(SEASON_SELECT).eq("user_id", user.id).eq("status", "analyzed");
  // "No name" collects every routine sent without one.
  const { data: videos } = await (dancerName === "No name" ? base.is("dancer_name", null) : base.eq("dancer_name", dancerName));

  const entries = toSeasonEntries(videos);
  if (!entries.length) notFound();
  const last = (videos ?? []).at(-1) as { studio_name?: string | null; age_group?: string | null } | undefined;

  return (
    <SeasonView
      title={dancerName === "No name" ? "Routines with no name" : dancerName}
      sub={[last?.studio_name, last?.age_group].filter(Boolean).join(" · ") || "Every score this season"}
      entries={entries}
      addHref={dancerName === "No name" ? "/upload" : `/upload?dancerName=${encodeURIComponent(dancerName)}`}
    />
  );
}
