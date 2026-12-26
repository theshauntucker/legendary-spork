import { track as vercelTrack } from "@vercel/analytics";

/**
 * Funnel events for the website, sent to Vercel Web Analytics. First-party and
 * cookieless, and never anything that identifies a person: no names, no
 * emails, no routine titles. Never throws; analytics must not break a button.
 */
export type FunnelEvent =
  | "signup"
  | "video_chosen"
  | "routine_submitted"
  | "unlock_tapped"
  | "parent_link_shared"
  | "score_shared"
  | "appstore_tapped";

export function track(event: FunnelEvent, props?: Record<string, string | number | boolean>): void {
  try {
    vercelTrack(event, props);
  } catch {
    /* never in the way */
  }
}
