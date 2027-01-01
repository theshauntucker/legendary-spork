/**
 * Delete one routine: its stored frames, its report and everything hanging off it.
 *
 * WHY (Jan 1 2027): a customer asked Bayda three times how to delete a routine.
 * The only answers were "delete your whole account" or "email us". The people in
 * these videos are mostly minors, so taking one down has to be a button.
 *
 * Order matters: files first. If they can't be removed we stop, so nobody is
 * ever told "deleted" while pictures of a dancer are still in storage.
 */
import { removeUserFiles, type StorageBucketApi } from "@/lib/account-deletion";

/** A scoring run this fresh may still be writing its report. */
const SCORING_MS = 7 * 60 * 1000;

export type RoutineRow = {
  id: string;
  user_id: string;
  status: string;
  updated_at: string | null;
  storage_path: string | null;
  thumbnail_path: string | null;
  preprocessing_metadata: unknown;
};

/** Just the database steps this needs, so it can be tested without Supabase. */
export type RoutineStore = {
  /** The routine, only if it belongs to this user. */
  find(videoId: string, userId: string): Promise<RoutineRow | null>;
  /** Later versions pointing at this one, oldest first. */
  laterVersions(videoId: string, userId: string): Promise<string[]>;
  /** Point these versions at a new first version. */
  repoint(ids: string[], newRoot: string): Promise<void>;
  /** Rows that name the routine without a foreign key, so nothing cascades to them. */
  clearLooseRows(videoId: string): Promise<void>;
  /** Remove the row (the report and practice plan cascade). Returns rows removed. */
  remove(videoId: string, userId: string): Promise<number>;
};

export type DeleteRoutineResult =
  | { ok: true; filesRemoved: number }
  | { ok: false; reason: "not_found" | "scoring" | "files" | "database"; detail?: string };

export function framePaths(meta: unknown): string[] {
  const frames = (meta as { frames?: Array<{ path?: string }> } | null)?.frames;
  return Array.isArray(frames) ? frames.map((f) => f?.path).filter((p): p is string => !!p) : [];
}

export async function deleteRoutine(
  store: RoutineStore,
  bucket: StorageBucketApi,
  { videoId, userId, now = Date.now() }: { videoId: string; userId: string; now?: number }
): Promise<DeleteRoutineResult> {
  const video = await store.find(videoId, userId);
  if (!video) return { ok: false, reason: "not_found" };

  const touched = video.updated_at ? new Date(video.updated_at).getTime() : 0;
  if (video.status === "processing" && now - touched < SCORING_MS) return { ok: false, reason: "scoring" };

  const files = await removeUserFiles(
    bucket,
    [`analysis-frames/${userId}/${videoId}`, `${userId}/${videoId}`],
    [...framePaths(video.preprocessing_metadata), video.storage_path ?? "", video.thumbnail_path ?? ""]
  );
  if (files.errors.length > 0) return { ok: false, reason: "files", detail: files.errors.join("; ") };

  try {
    // Deleting the first version must not scatter the later ones: the next
    // oldest becomes the one the others hang off.
    const [nextRoot, ...others] = await store.laterVersions(videoId, userId);
    if (nextRoot && others.length > 0) await store.repoint(others, nextRoot);

    await store.clearLooseRows(videoId);
    const removed = await store.remove(videoId, userId);
    if (removed !== 1) return { ok: false, reason: "database", detail: `expected 1 row removed, got ${removed}` };
  } catch (err) {
    return { ok: false, reason: "database", detail: err instanceof Error ? err.message : String(err) };
  }
  return { ok: true, filesRemoved: files.removed };
}
