/** "Dec 23" in the given time zone (undefined = the reader's own). A plain date ("2027-01-09") is that day everywhere. */
export function shortDay(iso: string, zone: string | undefined): string {
  const plain = /^\d{4}-\d{2}-\d{2}$/.test(iso);
  return new Date(plain ? `${iso}T12:00:00Z` : iso).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: plain ? "UTC" : zone });
}
