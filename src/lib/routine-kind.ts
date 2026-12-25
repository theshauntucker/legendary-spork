/**
 * What a routine is called. Dance and cheer share the saved entry types, but a
 * cheer family doesn't enter a "Large Group" or a "Super Line", so cheer gets
 * its own words on screen. The saved value never changes.
 */
const CHEER: Record<string, { pick: string; say: string }> = {
  Solo: { pick: "Individual", say: "solo" },
  "Duo/Trio": { pick: "Duo or trio", say: "duo/trio" },
  "Small Group": { pick: "Stunt group", say: "stunt group" },
  "Large Group": { pick: "Full team", say: "team" },
};
const DANCE = ["Solo", "Duo/Trio", "Small Group", "Large Group", "Line", "Super Line", "Production", "Extended Line"];

export const isCheer = (style: string) => /cheer|stunt/i.test(style);

/** The entry choices on the upload form for this style. */
export function entryOptions(style: string): Array<{ value: string; label: string }> {
  return isCheer(style)
    ? Object.entries(CHEER).map(([value, { pick }]) => ({ value, label: pick }))
    : DANCE.map((value) => ({ value, label: value }));
}

/** "Lyrical solo", "Cheer team": a routine in two words. */
export function routineKind(style?: string | null, entryType?: string | null): string {
  const s = (style ?? "").trim();
  const e = (entryType ?? "").trim();
  const said = (isCheer(s) && CHEER[e]?.say) || e.toLowerCase();
  return [s, said].filter((x) => x && x !== "—").join(" ");
}
