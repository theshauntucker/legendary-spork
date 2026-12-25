import type { Metadata } from "next";
import { redirect } from "next/navigation";
import SeasonView from "@/components/season/SeasonView";
import { routineKind } from "@/lib/routine-kind";
import { SEASON_SELECT, toSeasonEntries } from "@/lib/season-entries";
import { createClient, createServiceClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Routine history — RoutineX", robots: { index: false, follow: false } };

const same = (a: string | null | undefined, b: string | null | undefined) => (a ?? "").trim().toLowerCase() === (b ?? "").trim().toLowerCase();

/** One routine's runs, side by side: the same title danced by the same dancer. */
export default async function RoutineHistoryPage({ params }: { params: Promise<{ videoId: string }> }) {
  const { videoId } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const svc = await createServiceClient();
  const { data: anchor } = await svc
    .from("videos")
    .select("id, routine_name, dancer_name, style, entry_type, age_group, parent_video_id")
    .eq("id", videoId)
    .eq("user_id", user.id)
    .maybeSingle();
  if (!anchor) redirect("/dashboard");

  const { data: videos } = await svc
    .from("videos")
    .select(`${SEASON_SELECT}, parent_video_id`)
    .eq("user_id", user.id)
    .eq("status", "analyzed");

  const root = anchor.parent_video_id ?? anchor.id;
  const runs = ((videos ?? []) as unknown as Array<{ id: string; parent_video_id: string | null; routine_name: string | null; dancer_name: string | null }>).filter(
    (v) => v.id === root || v.parent_video_id === root || (same(v.routine_name, anchor.routine_name) && same(v.dancer_name, anchor.dancer_name)),
  );
  const entries = toSeasonEntries(runs);
  if (!entries.length) redirect("/dashboard");

  const latest = entries[entries.length - 1];
  const again = new URLSearchParams({
    parentVideoId: latest.videoId,
    routineName: anchor.routine_name ?? "",
    style: anchor.style ?? "",
    entryType: anchor.entry_type ?? "",
    ageGroup: anchor.age_group ?? "",
    ...(anchor.dancer_name ? { dancerName: anchor.dancer_name } : {}),
  });

  return (
    <SeasonView
      title={anchor.routine_name || "Routine"}
      sub={[anchor.dancer_name, routineKind(anchor.style, anchor.entry_type), anchor.age_group].filter(Boolean).join(" · ")}
      entries={entries}
      addHref={`/upload?${again}`}
    />
  );
}
