/**
 * What each competition calls a score, from that company's own published rules
 * for the 2026–27 season, read on BANDS_CHECKED.
 *
 * Nothing goes in here from memory. A row needs the page it came from, and the
 * bands are the ones for the company's top competitive level, because most
 * companies use a different grid for each level. If a company only publishes
 * the names, list the names (NAMES_ONLY) and no numbers.
 */
export const BANDS_CHECKED = "2026-12-24";

export interface Band {
  name: string;
  /** Lowest score that earns it, on the company's own scale. */
  min: number;
  /** As printed in the rules. */
  range: string;
}

export interface ScoreBands {
  id: string;
  company: string;
  /** Which grid this is, when the company has more than one. */
  level?: string;
  /** What a perfect total is: 300 for three judges out of 100. */
  outOf: 300 | 100 | 600;
  /** Best first. */
  bands: Band[];
  source: string;
  eventId?: string;
}

const b = (name: string, min: number, range: string): Band => ({ name, min, range });

export const SCORE_BANDS: ScoreBands[] = [
  {
    id: "starquest",
    company: "StarQuest",
    level: "Select",
    outOf: 300,
    bands: [b("Ultimate Platinum", 289.5, "289.5–300"), b("Platinum Plus", 276, "276–289.49"), b("Platinum", 265.5, "265.5–275.99"), b("High Gold", 246, "246–265.49"), b("Gold", 228, "228–245.99")],
    source: "https://www.starquestdance.com/2027-rules/",
    eventId: "starquest",
  },
  {
    id: "encore-dcs",
    company: "Encore DCS",
    level: "Elite",
    outOf: 300,
    bands: [b("Mic Drop", 294, "294–300"), b("Diamond", 284, "284–293.9"), b("Platinum", 271, "271–283.9"), b("High Gold", 255, "255–270.9"), b("Gold", 210, "210–254.9")],
    source: "https://encoredcs.com/regional-awards/",
    eventId: "encoredance",
  },
  {
    id: "turn-it-up",
    company: "Turn It Up",
    level: "Competitive",
    outOf: 300,
    bands: [b("Platinum Pro", 291, "291–300"), b("High Platinum", 282, "282–290.9"), b("Platinum", 271, "271–281.9"), b("High Gold", 261, "261–270.9"), b("Gold", 0, "260.9 and under")],
    source: "https://turnitupdance.com/rules-regulations/",
    eventId: "turn-it-up",
  },
  {
    id: "energy",
    company: "EnerGy",
    level: "Level 3",
    outOf: 300,
    bands: [b("Kinetic Platinum", 291, "291–300"), b("Platinum", 280, "280–290.9"), b("High Gold", 270, "270–279.9"), b("Gold", 260, "260–269.9"), b("High Silver", 0, "259.9 and under")],
    source: "https://energyndc.com/rules/",
    eventId: "energy",
  },
  {
    id: "hall-of-fame",
    company: "Hall of Fame",
    level: "American League",
    outOf: 300,
    bands: [b("Walk-Off", 297, "297–300"), b("Grand Slam", 293.5, "293.5–296.99"), b("Platinum", 285, "285–293.49"), b("High Gold", 278, "278–284.99"), b("Gold", 264, "264–277.99")],
    source: "https://www.halloffamedance.com/AwardsRules",
    eventId: "hall-of-fame",
  },
  {
    id: "showbiz",
    company: "Showbiz",
    level: "Diamond level",
    outOf: 300,
    bands: [b("Elite", 294, "294–300"), b("Platinum", 285, "285–293.9"), b("High Gold", 270, "270–284.9"), b("Gold", 255, "255–269.9")],
    source: "https://www.showbiztalent.com/rules/",
    eventId: "showbiz",
  },
  {
    id: "nycda",
    company: "NYCDA",
    level: "Regionals",
    outOf: 300,
    bands: [b("Platinum", 290, "290–300"), b("High Gold", 288, "288–289"), b("Gold", 282, "282–287"), b("High Silver", 276, "276–281"), b("Silver", 264, "264–275"), b("Bronze", 240, "240–263")],
    source: "https://www.nycdance.com/regionals/competition-guidelines",
    eventId: "nycda",
  },
  {
    id: "24seven",
    company: "24 Seven",
    outOf: 300,
    bands: [b("Stop the Clock", 291, "291–300"), b("Palladium", 282, "282–290"), b("High Gold", 273, "273–281"), b("Gold", 264, "264–272"), b("High Silver", 255, "255–263")],
    source: "https://24sevendance.com/competition-info/",
    eventId: "24seven",
  },
  {
    id: "radix",
    company: "RADIX",
    outOf: 300,
    bands: [b("On the Edge", 291, "291–300"), b("Palladium", 282, "282–290"), b("High Gold", 273, "273–281"), b("Gold", 264, "264–272"), b("High Silver", 255, "255–263")],
    source: "https://radixdance.com/competition-info/",
    eventId: "radix",
  },
  {
    id: "velocity",
    company: "Velocity",
    outOf: 300,
    bands: [b("APEX", 295, "295–300"), b("Platinum", 290, "290–294.9"), b("High Gold", 285, "285–289.9"), b("Gold", 280, "280–284.9")],
    source: "https://velocitydanceconvention.com/regional-competition",
    eventId: "velocity",
  },
  {
    id: "adrenaline",
    company: "Adrenaline",
    outOf: 300,
    bands: [b("Ultimate Platinum", 291, "291–300"), b("Platinum", 284, "284–290"), b("High Gold", 270, "270–283"), b("Gold", 250, "250–269")],
    source: "https://www.adrenalinedance.com/rules-regs",
    eventId: "adrenaline",
  },
  {
    id: "leap",
    company: "LEAP",
    level: "Leap level",
    outOf: 300,
    bands: [b("SuperNova", 293, "293–300"), b("5 Stars", 285, "285–292.9"), b("4½ Stars", 278, "278–284.9"), b("4 Stars", 264, "264–277.9")],
    source: "https://www.leapcompetition.com/rules",
    eventId: "leap",
  },
  {
    id: "inferno",
    company: "Inferno",
    outOf: 300,
    bands: [b("Titanium", 297, "297–300"), b("Elite Platinum", 290, "290–296.9"), b("Platinum", 285, "285–289.9"), b("High Gold", 280, "280–284.9"), b("Gold", 0, "279.9 and under")],
    source: "https://www.infernodance.com/rules",
    eventId: "inferno",
  },
  {
    id: "monsters",
    company: "Monsters of Hip Hop",
    outOf: 300,
    bands: [b("Monster", 290, "290–300"), b("Beast", 280, "280–289"), b("Next Generation", 265, "265–279"), b("On the Rise", 250, "250–264")],
    source: "https://www.monstersdance.com/rules-regs",
    eventId: "monsters-hip-hop",
  },
  {
    id: "on-stage-america",
    company: "On Stage America",
    outOf: 100,
    bands: [b("Diamond", 98, "98–100"), b("Hi-Platinum", 94, "94–97.99"), b("Platinum", 90, "90–93.99"), b("Hi-Gold", 87, "87–89.99"), b("Gold", 80, "80–86.99"), b("Hi-Silver", 77, "77–79.99"), b("Silver", 0, "76.99 and under")],
    source: "https://onstageamerica.com/rules",
    eventId: "onstage",
  },
  {
    id: "headliners",
    company: "Headliners",
    outOf: 600,
    bands: [b("Elite Gold", 570, "570–600"), b("High Gold", 546, "546–569.9"), b("Gold", 522, "522–545.9"), b("High Silver", 498, "498–521.9"), b("Silver", 480, "480–497.9")],
    source: "https://headlinersdance.com/rules/",
    eventId: "headliners",
  },
];

/** Companies that publish the order of their awards but not the scores. Best first. */
export const NAMES_ONLY: { id: string; company: string; names: string[]; note?: string; source: string; eventId?: string }[] = [
  { id: "showstopper", company: "Showstopper", names: ["Crystal", "Double Platinum", "Platinum", "Gold", "Silver"], note: "Crystal is only open to the Competitive level.", source: "https://www.goshowstopper.com/competitions/rules-info/", eventId: "showstopper" },
  { id: "kar", company: "KAR", names: ["Elite Ultimate Performance", "Elite Top First", "Top First", "First"], source: "https://dancekar.com/competition/rules", eventId: "kar" },
  { id: "rainbow", company: "Rainbow", names: ["Elite Ultimate Performance", "Elite Top First", "Top First", "First"], source: "https://www.rainbowdance.com/rules", eventId: "rainbow" },
  { id: "starbound", company: "Starbound", names: ["Elite Gold", "High Gold", "Gold", "High Silver", "Silver"], source: "https://www.starbound.net", eventId: "starbound" },
];

export const getBands = (id?: string) => SCORE_BANDS.find((x) => x.id === id);
export const getNames = (id?: string) => NAMES_ONLY.find((x) => x.id === id);

/** A total out of 300 on the company's own scale. */
export const onScale = (score300: number, c: ScoreBands) => (score300 * c.outOf) / 300;

/** The award a total out of 300 earns there, or null when it is under the lowest published band. */
export function awardAt(score300: number, c: ScoreBands): Band | null {
  const s = onScale(score300, c);
  // 284.666 on a 600 scale is 569.33: compare on the scale the rules are written in.
  return c.bands.find((x) => s >= x.min - 1e-9) ?? null;
}

/** 284 → "284", 94.6667 → "94.7" */
export const scoreText = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1).replace(/\.0$/, ""));
