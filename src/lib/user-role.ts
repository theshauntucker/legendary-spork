/**
 * Who is using the account: chosen with one tap at sign up, kept in the auth
 * user's metadata (`role`), and used only to word things for the right person:
 * the consent line on the upload screen, and "send this to a parent" on a
 * locked report for a dancer who has no card. No permission is based on it.
 */
export type UserRole = "dancer" | "parent" | "coach";

export const USER_ROLES: Record<UserRole, { label: string }> = {
  dancer: { label: "Dancer" },
  parent: { label: "Parent" },
  coach: { label: "Coach" },
};

export function readRole(metadata: Record<string, unknown> | null | undefined): UserRole | null {
  const r = metadata?.role;
  return r === "dancer" || r === "parent" || r === "coach" ? r : null;
}
