/** Lets any screen open Bayda's chat without knowing where she is mounted. */
export const BAYDA_OPEN_EVENT = "rx:bayda-open";

export function openBayda(): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(BAYDA_OPEN_EVENT));
}
