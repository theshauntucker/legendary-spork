import { createServiceClient } from "@/lib/supabase/server";
import { isLockedSample } from "@/lib/sample-report";
import { awardFor, type AwardLabel } from "@/lib/award";

/**
 * What a page opened from a signed link may know about a routine. Read on the
 * server; the pages choose which of these to print. The public score page
 * prints no name, no age division, no routine title and no pictures.
 */
export interface SharedRoutine {
  videoId: string;
  userId: string;
  /** First name for a solo, the team's name otherwise. Null when none was given. */
  who: string | null;
  style: string;
  entryType: string;
  score: number;
  award: AwardLabel;
  categories: Array<{ category: string; avg: number; max: number }>;
  noteCount: number;
  fixCount: number;
  locked: boolean;
}

export async function loadSharedRoutine(videoId: string): Promise<SharedRoutine | null> {
  const svc = await createServiceClient();
  const { data: video } = await svc
    .from("videos")
    .select("id, user_id, dancer_name, style, entry_type, status")
    .eq("id", videoId)
    .maybeSingle();
  if (!video || video.status !== "analyzed") return null;

  const { data: a } = await svc
    .from("analyses")
    .select("total_score, judge_scores, timeline_notes, improvement_priorities, is_sample, unlocked_at, created_at")
    .eq("video_id", videoId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (!a || !a.total_score) return null;

  const name = (video.dancer_name ?? "").trim();
  const solo = /solo/i.test(video.entry_type ?? "");
  const cats = Array.isArray(a.judge_scores) ? (a.judge_scores as Array<Record<string, unknown>>) : [];
  return {
    videoId,
    userId: video.user_id,
    who: name && !/^dancer$/i.test(name) ? (solo ? name.split(/\s+/)[0] : name) : null,
    style: video.style ?? "",
    entryType: video.entry_type ?? "",
    score: a.total_score,
    award: awardFor(a.total_score),
    categories: cats
      .map((c) => ({ category: String(c.category ?? ""), avg: Number(c.avg ?? 0), max: Number(c.max ?? 0) }))
      .filter((c) => c.category && c.max > 0),
    noteCount: Array.isArray(a.timeline_notes) ? a.timeline_notes.length : 0,
    fixCount: Array.isArray(a.improvement_priorities) ? a.improvement_priorities.length : 0,
    locked: isLockedSample(a),
  };
}

/** "Lyrical solo", "Cheer large group": how a routine is named when its title is private. */
export function routineKind(style: string, entryType: string): string {
  return [style, entryType.toLowerCase()].filter(Boolean).join(" ") || "Routine";
}
