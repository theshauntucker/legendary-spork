"use client";

import { useSyncExternalStore } from "react";
import { shortDay } from "@/lib/short-day";

const never = () => () => {};

/**
 * The time zone to print dates in: UTC while the server's page is being picked
 * up, the reader's own (undefined) right after.
 *
 * The server runs on UTC, so a routine scored on a Friday evening in California
 * is already Saturday there. Printing that date on both sides made them
 * disagree, and React answers a disagreement by drawing the whole page again
 * (error #418). This way they agree first, and only the date changes.
 */
export function useReaderZone(): string | undefined {
  return useSyncExternalStore(never, () => undefined, () => "UTC");
}

/** A short date on the reader's calendar, for pages drawn on the server. */
export default function LocalDate({ iso }: { iso: string }) {
  return <>{shortDay(iso, useReaderZone())}</>;
}
