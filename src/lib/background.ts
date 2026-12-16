import { after } from "next/server";
import { internalHeaders } from "@/lib/internal-auth";

/**
 * Work that must finish even though the response has already gone out.
 *
 * WHY THIS EXISTS (Dec 15 2026)
 * -----------------------------
 * A promise that is started and not awaited ("fire and forget") is not safe on
 * Vercel: once the response is returned the function can be frozen, and
 * whatever was still in flight is dropped or dies later with ECONNRESET. That
 * is not a theory. On Dec 15 the first-run trigger from /api/analyze failed
 * exactly that way (the error surfaced eight minutes later, when the instance
 * woke up for a cron), and the last turn of a Bayda chat never reached the
 * database. Owner alerts sent the same way were at the same risk.
 *
 * `after()` tells the platform to keep the function alive until the work
 * settles, without making the customer wait for it.
 */
export function runAfter(label: string, work: () => Promise<unknown>): void {
  const guarded = async () => {
    try {
      await work();
    } catch (err) {
      console.error(`[after] ${label} failed:`, err);
    }
  };
  try {
    after(guarded);
  } catch {
    // Not inside a request (unit tests, scripts): best effort, same guard.
    void guarded();
  }
}

/**
 * How long a scoring run's "in progress" stamp is honoured: /api/process may
 * live for 300 s (its maxDuration) plus a margin. While the stamp is younger
 * than this, the run may still be alive, so nothing else may start one. Keep
 * it above /api/process maxDuration if that ever changes.
 */
export const PROCESS_CLAIM_TTL_MS = 310_000;

/** How long a trigger waits for /api/process before it stops listening. */
const TRIGGER_WAIT_MS = 8_000;

export type TriggerResult = { sent: boolean; status?: number };

/**
 * Start /api/process for one video and make sure the request really left.
 *
 * Scoring takes about two minutes, far longer than any caller should hold a
 * request open, so this waits a few seconds and then stops listening. A
 * timeout is therefore the NORMAL outcome and counts as delivered: the scoring
 * run keeps going in its own invocation. Only a refused or broken connection
 * is a failure.
 *
 * Always call it awaited, or inside runAfter(). Never bare.
 */
export async function triggerProcessing(args: {
  videoId: string;
  userId: string;
  parentVideoId?: string | null;
}): Promise<TriggerResult> {
  const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || "https://routinex.org";
  try {
    const res = await fetch(`${baseUrl}/api/process`, {
      method: "POST",
      headers: internalHeaders(),
      body: JSON.stringify({
        videoId: args.videoId,
        userId: args.userId,
        parentVideoId: args.parentVideoId ?? null,
      }),
      signal: AbortSignal.timeout(TRIGGER_WAIT_MS),
    });
    if (res.status === 401) {
      console.error(`[trigger] /api/process rejected the internal secret for video ${args.videoId}`);
    }
    return { sent: true, status: res.status };
  } catch (err) {
    const name = (err as { name?: string } | null)?.name;
    if (name === "TimeoutError" || name === "AbortError") {
      return { sent: true };
    }
    console.error(`[trigger] could not reach /api/process for video ${args.videoId}:`, err);
    return { sent: false };
  }
}

/**
 * Start /api/spotlight/process for one report. Same rules as
 * triggerProcessing: a timeout means "delivered, still working".
 *
 * `expectAttempts` is how many attempts the caller saw on the report. The
 * process route only starts if that is still true when the request arrives,
 * so a late nudge can never start a second run on top of the first.
 */
export async function triggerSpotlightProcessing(
  reportId: string,
  expectAttempts: number
): Promise<TriggerResult> {
  const baseUrl =
    process.env.NEXT_PUBLIC_SITE_URL || process.env.NEXT_PUBLIC_BASE_URL || "https://routinex.org";
  try {
    const res = await fetch(`${baseUrl}/api/spotlight/process`, {
      method: "POST",
      headers: internalHeaders(),
      body: JSON.stringify({ reportId, expectAttempts }),
      signal: AbortSignal.timeout(TRIGGER_WAIT_MS),
    });
    return { sent: true, status: res.status };
  } catch (err) {
    const name = (err as { name?: string } | null)?.name;
    if (name === "TimeoutError" || name === "AbortError") return { sent: true };
    console.error(`[trigger] could not reach /api/spotlight/process for report ${reportId}:`, err);
    return { sent: false };
  }
}
