import type { UserRole } from "@/lib/user-role";

/**
 * What the person sending a video confirms. Saved with the video, with who
 * they said they are (preprocessing_metadata.consent).
 *
 * HELD FOR SHAUN (Dec 26 2026): everyone still confirms the sentence that has
 * been live all along: a parent or guardian, or a performer who is 18+. Lines
 * that let a performer aged 13 to 17, or a coach, confirm that a parent agreed
 * are written (commit af8bc3e, this file). Who may consent for a minor is his
 * decision (Dec 13 list, no. 9). Change it only together with section 6 of the
 * Privacy Policy, and give it a new CONSENT_VERSION.
 */
export const CONSENT_VERSION = "2026-12-26";

export const WHO_CHOICES: Array<{ role: UserRole; label: string }> = [
  { role: "parent", label: "My child" },
  { role: "dancer", label: "Me" },
  { role: "coach", label: "My team" },
];

const PARENT_OR_ADULT =
  "I am the parent or legal guardian of the performer(s) in this video (or I am the performer and I am 18+). I consent to video frames being processed by AI for dance analysis.";

export const CONSENT_TEXT: Record<UserRole, string> = {
  parent: PARENT_OR_ADULT,
  dancer: PARENT_OR_ADULT,
  coach: PARENT_OR_ADULT,
};
