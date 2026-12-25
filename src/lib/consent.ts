import type { UserRole } from "@/lib/user-role";

/**
 * What the person sending a video confirms, in words that are true for them.
 *
 * Until Dec 24 2026 there was one checkbox: "I am the parent or legal guardian
 * … (or I am the performer and I am 18+)". Most people here are the dancer or
 * cheerleader, 13 to 17, so the honest answer was to leave. The Terms already
 * allow accounts from 13 with a parent's agreement; this asks for exactly
 * that. The choice is saved with the video (preprocessing_metadata.consent).
 */
export const CONSENT_VERSION = "2026-12-24";

export const WHO_CHOICES: Array<{ role: UserRole; label: string }> = [
  { role: "parent", label: "My child" },
  { role: "dancer", label: "Me" },
  { role: "coach", label: "My team" },
];

export const CONSENT_TEXT: Record<UserRole, string> = {
  parent:
    "I'm the parent or legal guardian of the performer in this video, and I agree to AI scoring of still frames from it.",
  dancer:
    "I'm the performer and I'm 13 or older. If I'm under 18, my parent or guardian has agreed to AI scoring of still frames from this video.",
  coach:
    "I'm the coach, and I have permission from each performer's parent or guardian (or the performer, if 18 or older) for AI scoring of still frames from this video.",
};
