import { ALL_EVENTS, KIND_LABEL, SEASON_YEAR, finalsDates, monthsRange, type DanceEvent } from "@/data/competitions";
import { SCORE_BANDS, getBands, getNames } from "@/data/score-bands";

/**
 * How people mention each event in a chat. Names that are also dance words
 * (jump, leap, groove, energy, spotlight) need something next to them.
 */
export const MENTIONS: Record<string, RegExp> = {
  starpower: /star\s*power/i,
  showstopper: /show\s*stopper/i,
  starquest: /star\s*quest/i,
  starbound: /star\s*bound/i,
  kar: /\bkar\b|kids artistic/i,
  rainbow: /rainbow (dance|comp|national|regional)/i,
  "turn-it-up": /turn it up/i,
  encoredance: /encore (dcs|dance|comp|grand)|mic drop/i,
  "hall-of-fame": /hall of fame|\bhof\b/i,
  energy: /energy (national|dance|comp|regional)|\bendc\b/i,
  showbiz: /show\s*biz/i,
  onstage: /on\s*stage america|\bosa\b/i,
  headliners: /headliners/i,
  leap: /\bLEAP\b|leap (national|comp|dance comp|regional)/,
  inferno: /inferno/i,
  adrenaline: /adrenaline/i,
  groove: /groove (dance|comp|national|regional)/i,
  "beyond-the-stars": /beyond the stars|\bbts dance/i,
  celebrity: /celebrity (dance|comp)/i,
  thunderstruck: /thunderstruck/i,
  applause: /applause (talent|comp|national|regional)/i,
  spotlight: /spotlight (dance )?cup/i,
  "dance-makers": /dance\s*makers/i,
  jump: /\bJUMP\b|jump (dance|convention|tour|comp)/,
  nuvo: /\bnuvo\b/i,
  "24seven": /24[\s-]*seven|24\/7 dance/i,
  radix: /\bradix\b|on the edge/i,
  nycda: /\bnycda\b|new york city dance alliance/i,
  velocity: /\bvelocity\b/i,
  "monsters-hip-hop": /\bmonsters\b/i,
  pressplay: /press\s*play|\bopus\b/i,
  tremaine: /tremaine/i,
  "hollywood-vibe": /hollywood vibe/i,
  dancerpalooza: /dancer\s*palooza/i,
  "dance-awards": /the dance awards|\btda\b/i,
  "contest-of-champions": /contest of champions/i,
  "uda-nationals": /\buda\b|\bndtc\b/i,
  "jamfest-dance-super": /jam\s*fest/i,
  "uca-college": /\buca\b.*college|college nationals/i,
  "nca-nationals": /\bnca\b/i,
  "uca-nationals": /\buca\b|\bnhscc\b/i,
  cheersport: /cheer\s*sport/i,
  "usa-nationals": /\busa (spirit|nationals|cheer|super)/i,
  "nca-allstar": /\bnca\b/i,
  "nca-college": /\b(nca|nda)\b/i,
  worlds: /cheer(leading)? worlds|\bworlds\b/i,
  summit: /\bsummit\b/i,
};

function describe(e: DanceEvent): string {
  const bands = getBands(e.bands);
  const names = getNames(e.bands);
  return [
    `${e.name}: ${KIND_LABEL[e.kind].toLowerCase()}, ${monthsRange(e)}.`,
    e.finals?.length ? `${SEASON_YEAR} ${e.kind === "nationals" ? "dates" : "nationals"}: ${e.finals.map((f) => `${f.city}${f.venue ? ` (${f.venue})` : ""} ${finalsDates(f)}${f.label ? `, ${f.label}` : ""}`).join("; ")}.` : `No ${SEASON_YEAR} finals date in our list.`,
    bands ? `Award levels${bands.level ? ` at ${bands.level}` : ""}, out of ${bands.outOf}: ${bands.bands.map((b) => `${b.name} ${b.range}`).join("; ")}.` : names ? `Award names, highest first: ${names.names.join(", ")}. They don't publish the scores.` : "",
    `Official: ${e.dates ?? e.website}. Our page: routinex.org/events/${e.id}`,
  ].filter(Boolean).join(" ");
}

/** Verified facts for whatever they just asked about, or "" when there is nothing to add. */
export function competitionFacts(recent: string[]): string {
  const text = recent.join("\n");
  const named = ALL_EVENTS.filter((e) => MENTIONS[e.id]?.test(text)).slice(0, 5);
  const last = recent[recent.length - 1] ?? "";
  const asksLevels = /platinum|diamond|high gold|palladium|titanium|award (level|name)|score chart|\b2[4-9]\d(\.\d+)?\b|\b300\b/i.test(last);
  const parts: string[] = [];
  if (named.length) parts.push(...named.map(describe));
  if (asksLevels && !named.some((e) => getBands(e.bands)))
    parts.push(`What each company calls a score (top competitive level, their own 2026–27 rules): ${SCORE_BANDS.map((c) => `${c.company}${c.outOf === 300 ? "" : ` out of ${c.outOf}`}: ${c.bands.map((b) => `${b.name} ${b.range}`).join(", ")}`).join(" | ")}. Every chart with a score slider: routinex.org/guides/scoring-by-company`);
  if (!parts.length) return "";
  return `=== VERIFIED COMPETITION FACTS ===\nRead off each organizer's official site on December 24, 2026. Use these instead of searching. Say dates can move and give the official link. These are that company's awards for a panel's score: RoutineX is an AI practice score, so never say a report predicts one of them.\n${parts.map((p) => `- ${p}`).join("\n")}`;
}
