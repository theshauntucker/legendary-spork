import { isLockedSample, scoresOnly } from "@/lib/sample-report";
import { routineKind } from "@/lib/routine-kind";
import type { SeasonEntry } from "@/components/season/SeasonView";

export const SEASON_SELECT =
  "id, dancer_name, studio_name, age_group, style, routine_name, entry_type, competition_name, competition_date, status, created_at, analyses ( id, total_score, judge_scores, improvement_priorities, progression, created_at, is_sample, unlocked_at )";

interface Row {
  id: string;
  dancer_name: string | null;
  studio_name: string | null;
  age_group: string | null;
  style: string | null;
  routine_name: string | null;
  entry_type: string | null;
  competition_name: string | null;
  competition_date: string | null;
  created_at: string;
  analyses: Array<Record<string, unknown>> | Record<string, unknown> | null;
}

/** Scored videos → chart entries, oldest first. A locked sample keeps its score and gives up nothing else. */
export function toSeasonEntries(videos: unknown[] | null | undefined): SeasonEntry[] {
  const out: SeasonEntry[] = [];
  for (const v of (videos ?? []) as Row[]) {
    const list = Array.isArray(v.analyses) ? v.analyses : v.analyses ? [v.analyses] : [];
    const a = [...list].sort((p, q) => String(q.created_at).localeCompare(String(p.created_at)))[0];
    const score = Number(a?.total_score ?? 0);
    if (!a || !score) continue;
    const locked = isLockedSample(a as { is_sample?: boolean; unlocked_at?: string });
    const progression = a.progression as { seasonReport?: { nextFocus?: string } | null } | null;
    out.push({
      videoId: v.id,
      routineName: v.routine_name || "Routine",
      kind: routineKind(v.style, v.entry_type),
      competition: v.competition_name || null,
      date: v.competition_date || v.created_at,
      score,
      locked,
      judgeScores: (locked ? scoresOnly(a.judge_scores) : (a.judge_scores ?? [])) as SeasonEntry["judgeScores"],
      fixes: locked || !Array.isArray(a.improvement_priorities) ? [] : (a.improvement_priorities as SeasonEntry["fixes"]),
      nextFocus: locked ? null : (progression?.seasonReport?.nextFocus ?? null),
    });
  }
  return out.sort((p, q) => new Date(p.date).getTime() - new Date(q.date).getTime());
}
