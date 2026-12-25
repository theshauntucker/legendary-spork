/**
 * The competition calendar.
 *
 * Every line here was read off the organizer's own site on EVENTS_CHECKED.
 * Nothing goes in from memory: parents book hotels off this. If an event can't
 * be confirmed on an official page, leave it out. Finals are only listed when
 * the organizer has posted the date.
 */
export const EVENTS_CHECKED = "2026-12-24";
export const SEASON = "2026–27";
/** The year people search for: finals of the 2026–27 season are in 2027. */
export const SEASON_YEAR = 2027;

export type EventKind = "competition" | "convention" | "nationals";
export type EventDiscipline = "dance" | "cheer";

export interface Finals {
  /** ISO dates, inclusive. */
  start: string;
  end: string;
  city: string;
  venue?: string;
  label?: string;
}

export interface DanceEvent {
  id: string;
  name: string;
  kind: EventKind;
  discipline: EventDiscipline;
  /** Official home page. */
  website: string;
  /** Official dates page, when it has its own. */
  dates?: string;
  description: string;
  /** Months with an event on the 2026–27 schedule, 1 = January. */
  months: number[];
  finals?: Finals[];
  /** Row in src/data/score-bands.ts. */
  bands?: string;
}

const f = (start: string, end: string, city: string, venue?: string, label?: string): Finals => ({ start, end, city, venue, label });

export const ALL_EVENTS: DanceEvent[] = [
  // ── Dance competitions ───────────────────────────────────────────────────
  {
    id: "starpower",
    name: "StarPower",
    kind: "competition",
    discipline: "dance",
    website: "https://www.starpowertalent.com",
    description: "A national talent competition with regional weekends through the spring and seven separate nationals in 2027, coast to coast.",
    months: [1, 2, 3, 4, 5, 6, 7],
    finals: [
      f("2027-06-14", "2027-06-18", "San Diego, CA"),
      f("2027-06-28", "2027-07-02", "Branson, MO", "Branson Convention Center"),
      f("2027-06-28", "2027-07-02", "Spotsylvania, VA", "Kalahari Resort"),
      f("2027-07-05", "2027-07-09", "Hershey, PA", "Hershey Lodge"),
      f("2027-07-05", "2027-07-09", "Orlando, FL", "Walt Disney World Dolphin"),
      f("2027-07-11", "2027-07-15", "Myrtle Beach, SC", "Myrtle Beach Convention Center"),
      f("2027-07-14", "2027-07-18", "Ocean City, MD", "Roland E. Powell Convention Center"),
    ],
  },
  {
    id: "showstopper",
    name: "Showstopper",
    kind: "competition",
    discipline: "dance",
    website: "https://www.goshowstopper.com",
    dates: "https://www.goshowstopper.com/competitions/regionals/",
    description: "A regional tour of more than 50 cities, six finals, and Holiday Dance Classics in November and December. The Crystal Award is only open to the Competitive level.",
    months: [11, 12, 1, 2, 3, 4, 5, 6, 7],
    finals: [
      f("2027-06-18", "2027-06-21", "Sandusky, OH", undefined, "Northern Finals"),
      f("2027-06-21", "2027-06-25", "Mashantucket, CT", undefined, "North East Finals"),
      f("2027-06-28", "2027-07-03", "Myrtle Beach, SC", undefined, "East Coast Finals"),
      f("2027-06-30", "2027-07-04", "Orlando, FL", undefined, "Southern Finals"),
      f("2027-07-07", "2027-07-11", "Galveston, TX", undefined, "Gulf Coast Finals"),
      f("2027-07-14", "2027-07-18", "Anaheim, CA", undefined, "West Coast Finals"),
    ],
    bands: "showstopper",
  },
  {
    id: "starquest",
    name: "StarQuest",
    kind: "competition",
    discipline: "dance",
    website: "https://www.starquestdance.com",
    dates: "https://www.starquestdance.com/schedules/",
    description: "Regionals from late January through May and four World Finals in the summer. The levels are Select, Classic and Nova, and Ultimate Platinum is only open to Select.",
    months: [1, 2, 3, 4, 5, 6, 7],
    finals: [
      f("2027-06-20", "2027-06-25", "Galveston, TX", undefined, "World Finals"),
      f("2027-06-29", "2027-07-03", "Orlando, FL", undefined, "World Finals"),
      f("2027-07-07", "2027-07-12", "Sevierville, TN", undefined, "World Finals"),
      f("2027-07-07", "2027-07-12", "Hershey, PA", undefined, "World Finals"),
    ],
    bands: "starquest",
  },
  {
    id: "starbound",
    name: "Starbound National Talent Competition",
    kind: "competition",
    discipline: "dance",
    website: "https://www.starbound.net",
    dates: "https://www.starbound.net/calendar/",
    description: "Regionals from late January to mid June, then five national finals. Awards run on a gold ladder, with Elite Gold at the top.",
    months: [1, 2, 3, 4, 5, 6, 7],
    finals: [
      f("2027-06-21", "2027-06-24", "San Antonio, TX"),
      f("2027-06-27", "2027-07-01", "Mashantucket, CT", "Foxwoods"),
      f("2027-07-05", "2027-07-09", "Atlantic City, NJ"),
      f("2027-07-11", "2027-07-15", "Orlando, FL"),
      f("2027-07-17", "2027-07-22", "Lake Tahoe, NV"),
    ],
    bands: "starbound",
  },
  {
    id: "kar",
    name: "KAR (Kids Artistic Revue)",
    kind: "competition",
    discipline: "dance",
    website: "https://dancekar.com",
    dates: "https://dancekar.com/competition/schedule",
    description: "Producing dance competitions since 1981. KAR uses its own award names: First, Top First, Elite Top First and Elite Ultimate Performance.",
    months: [1, 2, 3, 4, 5, 6, 7],
    finals: [
      f("2027-06-19", "2027-06-24", "Pigeon Forge, TN", "The LeConte Center"),
      f("2027-07-06", "2027-07-11", "Anaheim, CA", "Hilton Anaheim"),
      f("2027-07-06", "2027-07-11", "Orlando, FL", "Hilton Orlando"),
      f("2027-07-07", "2027-07-12", "Las Vegas, NV", "Rio Hotel & Casino"),
    ],
    bands: "kar",
  },
  {
    id: "rainbow",
    name: "Rainbow Dance Competition",
    kind: "competition",
    discipline: "dance",
    website: "https://www.rainbowdance.com",
    dates: "https://www.rainbowdance.com/schedule",
    description: "Regionals through the spring and national finals in Anaheim. Awards run from First up to Elite Ultimate Performance, the same names KAR uses.",
    months: [1, 2, 3, 4, 5, 6, 7],
    finals: [f("2027-06-29", "2027-07-04", "Anaheim, CA", "Hyatt Regency Orange County")],
    bands: "rainbow",
  },
  {
    id: "turn-it-up",
    name: "Turn It Up Dance Challenge",
    kind: "competition",
    discipline: "dance",
    website: "https://turnitupdance.com",
    dates: "https://turnitupdance.com/dance-tour-dates/",
    description: "Fall conventions, spring regionals and three nationals. Each level has its own scoring grid, so the same number can earn a different award at Novice, Intermediate and Competitive.",
    months: [10, 11, 1, 2, 3, 4, 5, 6, 7],
    finals: [
      f("2027-06-26", "2027-07-02", "Long Branch, NJ", "Ocean Place Resort & Spa"),
      f("2027-06-30", "2027-07-06", "Championsgate, FL", "Omni Orlando Resort at ChampionsGate"),
      f("2027-07-05", "2027-07-10", "Mashantucket, CT", "Foxwoods Resort & Casino"),
    ],
    bands: "turn-it-up",
  },
  {
    id: "encoredance",
    name: "Encore DCS",
    kind: "competition",
    discipline: "dance",
    website: "https://encoredcs.com",
    dates: "https://encoredcs.com/schedule-2027/",
    description: "Regionals from February to May and one Grand Finals in the Smokies. The top award, Mic Drop, is only open to the Elite level.",
    months: [10, 11, 2, 3, 4, 5, 6, 7],
    finals: [f("2027-06-28", "2027-07-03", "Sevierville, TN", undefined, "Grand Finals")],
    bands: "encore-dcs",
  },
  {
    id: "hall-of-fame",
    name: "Hall of Fame Dance Challenge",
    kind: "competition",
    discipline: "dance",
    website: "https://www.halloffamedance.com",
    dates: "https://www.halloffamedance.com/tour",
    description: "A family-run competition since 2002 with a baseball theme: Rookie, National and American Leagues, and awards called Grand Slam and Walk-Off.",
    months: [1, 2, 3, 4, 5, 6, 7],
    finals: [f("2027-06-27", "2027-07-02", "Orlando, FL", "Hilton Orlando")],
    bands: "hall-of-fame",
  },
  {
    id: "energy",
    name: "EnerGy National Dance Competition",
    kind: "competition",
    discipline: "dance",
    website: "https://energyndc.com",
    dates: "https://energyndc.com/2027-tour-dates/tour-dates/",
    description: "Spring regionals, fall conventions and two national finals. Level 3 routines can reach the top award, Kinetic Platinum.",
    months: [9, 10, 11, 2, 3, 4, 5, 6, 7],
    finals: [
      f("2027-06-26", "2027-07-02", "Palm Springs, CA", undefined, "West Coast National Finals"),
      f("2027-07-12", "2027-07-16", "Sandusky, OH", undefined, "Midwest National Finals"),
    ],
    bands: "energy",
  },
  {
    id: "showbiz",
    name: "Showbiz National Talent Competition",
    kind: "competition",
    discipline: "dance",
    website: "https://www.showbiztalent.com",
    dates: "https://www.showbiztalent.com/schedule/",
    description: "Running since 1988. Diamond, Ruby and Sapphire are the levels here, not the awards, which trips up plenty of first-time parents.",
    months: [1, 2, 3, 4, 5, 6],
    finals: [f("2027-06-23", "2027-06-28", "Daytona Beach, FL", "Ocean Center", "National Finals")],
    bands: "showbiz",
  },
  {
    id: "onstage",
    name: "On Stage America",
    kind: "competition",
    discipline: "dance",
    website: "https://onstageamerica.com",
    dates: "https://onstageamerica.com/tour",
    description: "Scores out of 100 instead of 300, with Diamond starting at 98. The season ends with nationals in Hamburg, New Jersey, the week of July 18, 2027.",
    months: [11, 2, 3, 4, 5, 7],
    bands: "on-stage-america",
  },
  {
    id: "headliners",
    name: "Headliners Dance Championships",
    kind: "competition",
    discipline: "dance",
    website: "https://headlinersdance.com",
    dates: "https://headlinersdance.com/tour/2027-dates/",
    description: "Regionals from late January to May and East Coast Nationals in Atlantic City. Three judges give up to 200 points each, so totals run to 600.",
    months: [1, 2, 3, 4, 5, 7],
    finals: [f("2027-07-12", "2027-07-16", "Atlantic City, NJ", undefined, "East Coast Nationals")],
    bands: "headliners",
  },
  {
    id: "leap",
    name: "LEAP National Dance Competition",
    kind: "competition",
    discipline: "dance",
    website: "https://www.leapcompetition.com",
    dates: "https://www.leapcompetition.com/2027-tour",
    description: "Skip, Jump and Leap are the levels, and routines earn stars instead of metals. The SuperNova is reserved for the Leap level.",
    months: [1, 2, 3, 4, 5, 6, 7],
    finals: [f("2027-06-28", "2027-07-03", "Orlando, FL")],
    bands: "leap",
  },
  {
    id: "inferno",
    name: "Inferno Dance Competition",
    kind: "competition",
    discipline: "dance",
    website: "https://www.infernodance.com",
    dates: "https://www.infernodance.com/2027tourinfo",
    description: "Regionals from February to May and two nationals. The top award is Titanium, for a 297 or higher.",
    months: [2, 3, 4, 5, 6, 7],
    finals: [
      f("2027-06-23", "2027-06-27", "Wisconsin Dells, WI", "Kalahari Resort", "Midwest Nationals"),
      f("2027-07-12", "2027-07-16", "Hershey, PA", "The Hershey Lodge", "Northeast Nationals"),
    ],
    bands: "inferno",
  },
  {
    id: "adrenaline",
    name: "Adrenaline Dance",
    kind: "competition",
    discipline: "dance",
    website: "https://www.adrenalinedance.com",
    dates: "https://www.adrenalinedance.com",
    description: "Competitions and conventions from October to May. The summer nationals are called National Dance Honors.",
    months: [10, 11, 12, 1, 2, 3, 4, 5, 6, 7],
    finals: [
      f("2027-06-26", "2027-07-02", "San Diego, CA", undefined, "National Dance Honors"),
      f("2027-07-06", "2027-07-12", "Orlando, FL", undefined, "National Dance Honors"),
    ],
    bands: "adrenaline",
  },
  {
    id: "groove",
    name: "Groove Dance Competition",
    kind: "competition",
    discipline: "dance",
    website: "https://www.groovecompetition.com",
    dates: "https://www.groovecompetition.com/tour-dates",
    description: "A spring regional tour with national finals in Orlando, Las Vegas and Atlantic City.",
    months: [1, 2, 3, 4, 5, 6],
    finals: [
      f("2027-06-20", "2027-06-24", "Orlando, FL", "JW Marriott Orlando Bonnet Creek"),
      f("2027-06-21", "2027-06-24", "Las Vegas, NV", "Rio Hotel & Casino"),
      f("2027-06-28", "2027-07-02", "Atlantic City, NJ", "Harrah's Resort Atlantic City"),
    ],
  },
  {
    id: "beyond-the-stars",
    name: "Beyond The Stars",
    kind: "competition",
    discipline: "dance",
    website: "https://www.beyondthestars.com",
    dates: "https://www.beyondthestars.com/tours",
    description: "On the road since 2005, with regionals from late January and three national finals in Ohio, New Jersey and Pennsylvania.",
    months: [1, 2, 3, 4, 5, 6, 7],
    finals: [
      f("2027-06-13", "2027-06-18", "Sharonville, OH", "Sharonville Convention Center"),
      f("2027-06-27", "2027-07-03", "Cape May, NJ", "Middle Township Performing Arts Center"),
      f("2027-07-11", "2027-07-17", "Pocono Manor, PA", "Kalahari Resorts & Convention Center"),
    ],
  },
  {
    id: "celebrity",
    name: "Celebrity Dance Competitions",
    kind: "competition",
    discipline: "dance",
    website: "https://celebritydance.com",
    description: "Regionals from January to May, nationals in Arizona, and Nationals at Sea in July.",
    months: [1, 2, 3, 4, 5, 6, 7],
    finals: [
      f("2027-06-28", "2027-07-03", "Arizona"),
      f("2027-07-10", "2027-07-17", "Orlando, FL", undefined, "Nationals at Sea"),
    ],
  },
  {
    id: "thunderstruck",
    name: "Thunderstruck Dance Competition",
    kind: "competition",
    discipline: "dance",
    website: "https://thunderstruckdance.com",
    description: "Competitions, conventions and in-studio workshops, with International Finals in Las Vegas.",
    months: [2, 3, 4, 5, 7],
    finals: [f("2027-07-06", "2027-07-10", "Las Vegas, NV", undefined, "International Finals")],
  },
  {
    id: "applause",
    name: "Applause Talent",
    kind: "competition",
    discipline: "dance",
    website: "https://www.applausetalent.com",
    dates: "https://www.applausetalent.com/schedule",
    description: "Spring regionals, then nationals in Charleston and Pigeon Forge.",
    months: [2, 3, 4, 5, 6, 7],
    finals: [
      f("2027-06-21", "2027-06-26", "Charleston, SC", "North Charleston Area Convention Center"),
      f("2027-07-07", "2027-07-12", "Pigeon Forge, TN", "LeConte Center at Pigeon Forge"),
    ],
  },
  {
    id: "spotlight",
    name: "Spotlight Dance Cup",
    kind: "competition",
    discipline: "dance",
    website: "https://www.spotlightevents.com",
    description: "An employee-owned competition with regionals from late January and three nationals. Not connected to RoutineX Spotlight.",
    months: [1, 2, 3, 4, 5, 6, 7],
    finals: [
      f("2027-06-16", "2027-06-22", "Branson, MO", "Chateau on the Lake Resort & Spa"),
      f("2027-07-05", "2027-07-11", "Las Vegas, NV", "Planet Hollywood Resort & Casino"),
      f("2027-07-12", "2027-07-18", "Seaside, OR", "Seaside Civic & Convention Center"),
    ],
  },
  {
    id: "dance-makers",
    name: "DanceMakers",
    kind: "convention",
    discipline: "dance",
    website: "https://www.dancemakersinc.com",
    dates: "https://www.dancemakersinc.com/tour",
    description: "A convention and competition weekend on the road from November to May, with nationals at the beach in June.",
    months: [11, 12, 1, 2, 3, 4, 5, 6],
    finals: [f("2027-06-19", "2027-06-24", "Myrtle Beach, SC", "Myrtle Beach Convention Center")],
  },
  // ── Dance conventions ────────────────────────────────────────────────────
  {
    id: "jump",
    name: "JUMP Dance Convention",
    kind: "convention",
    discipline: "dance",
    website: "https://www.jumptour.com",
    description: "Classes all weekend, with the competition alongside. JUMP dancers go on to The Dance Awards in the summer.",
    months: [10, 11, 12, 1, 2, 3, 4, 5],
  },
  {
    id: "nuvo",
    name: "NUVO Dance Convention",
    kind: "convention",
    discipline: "dance",
    website: "https://www.gonuvo.com",
    description: "A convention weekend of classes with a competition alongside. NUVO dancers go on to The Dance Awards in the summer.",
    months: [10, 11, 12, 1, 2, 3, 4, 5],
  },
  {
    id: "24seven",
    name: "24 Seven Dance Convention",
    kind: "convention",
    discipline: "dance",
    website: "https://24sevendance.com",
    dates: "https://24sevendance.com/tour-dates/",
    description: "Visits more than 25 cities a season. Its top award is Stop the Clock, for a 291 or higher. High Silver and up qualifies for The Dance Awards.",
    months: [10, 11, 12, 1, 2, 3, 4, 5],
    bands: "24seven",
  },
  {
    id: "radix",
    name: "RADIX Dance Convention",
    kind: "convention",
    discipline: "dance",
    website: "https://radixdance.com",
    dates: "https://radixdance.com/tour-dates/",
    description: "Three-day weekends in 24 cities. Its top award is On the Edge, for a 291 or higher. The summer nationals is The ONE, in San Diego.",
    months: [11, 12, 1, 2, 3, 4, 5, 6],
    finals: [f("2027-06-18", "2027-06-24", "San Diego, CA", "Gaylord Pacific Resort", "The ONE Nationals")],
    bands: "radix",
  },
  {
    id: "nycda",
    name: "New York City Dance Alliance (NYCDA)",
    kind: "convention",
    discipline: "dance",
    website: "https://www.nycdance.com",
    dates: "https://www.nycdance.com/regionals/cities",
    description: "A fall to spring convention tour with two National Season Finales in 2027, New York and Phoenix. Platinum starts at 290 here, one of the highest bars we found.",
    months: [10, 11, 12, 1, 2, 3, 4, 5, 6, 7],
    finals: [
      f("2027-06-29", "2027-07-06", "New York, NY", "Sheraton New York Times Square", "National Season Finale"),
      f("2027-07-13", "2027-07-20", "Phoenix, AZ", "Arizona Biltmore", "National Season Finale"),
    ],
    bands: "nycda",
  },
  {
    id: "velocity",
    name: "Velocity Dance Convention",
    kind: "convention",
    discipline: "dance",
    website: "https://velocitydanceconvention.com",
    dates: "https://velocitydanceconvention.com/tourdates",
    description: "Convention weekends from November to May and a Season Finale in Las Vegas. The top award, APEX, starts at 295.",
    months: [11, 12, 1, 2, 3, 4, 5, 6, 7],
    finals: [f("2027-06-28", "2027-07-04", "Las Vegas, NV", undefined, "Season Finale")],
    bands: "velocity",
  },
  {
    id: "monsters-hip-hop",
    name: "Monsters of Hip Hop",
    kind: "convention",
    discipline: "dance",
    website: "https://www.monstersdance.com",
    description: "Hip hop conventions and competitions with their own award names, from On the Rise up to Monster. New competition scoring this season.",
    months: [10, 11, 1, 2, 3, 4, 5, 7],
    finals: [f("2027-07-27", "2027-07-30", "Burbank, CA", undefined, "Summer Finale")],
    bands: "monsters",
  },
  {
    id: "pressplay",
    name: "Press Play Dance Convention",
    kind: "convention",
    discipline: "dance",
    website: "https://pressplay.com",
    dates: "https://pressplay.com/tour-dates",
    description: "Workshops and competition from October to May. Summer nationals are called Opus.",
    months: [10, 11, 12, 1, 2, 3, 4, 5, 7],
    finals: [
      f("2027-07-05", "2027-07-11", "Las Vegas, NV", undefined, "Opus Nationals"),
      f("2027-07-12", "2027-07-18", "Orlando, FL", undefined, "Opus Nationals"),
    ],
  },
  {
    id: "tremaine",
    name: "Tremaine Dance Conventions",
    kind: "convention",
    discipline: "dance",
    website: "https://www.tremainedance.com",
    description: "A winter tour, summer cities and National Finals in Orlando in July. Judges score 100 points each across technique, choreography, costuming and overall performance.",
    months: [11, 12, 1, 2, 3, 4, 7],
  },
  {
    id: "hollywood-vibe",
    name: "Hollywood Vibe",
    kind: "convention",
    discipline: "dance",
    website: "https://www.hollywoodvibe.com",
    dates: "https://www.hollywoodvibe.com/tour/",
    description: "A convention tour through the winter and spring, with summer finals in late June and early July.",
    months: [11, 12, 1, 2, 3, 4, 5, 6, 7],
    finals: [f("2027-06-24", "2027-06-29", "Orlando, FL", "Hyatt Regency Grand Cypress", "Hollywood Invitational")],
  },
  {
    id: "dancerpalooza",
    name: "DancerPalooza",
    kind: "convention",
    discipline: "dance",
    website: "https://www.dancerpalooza.com",
    description: "DanceOne's summer dance festival. The city hasn't been announced yet.",
    months: [7, 8],
    finals: [f("2027-07-29", "2027-08-01", "To be announced")],
  },
  // ── Dance nationals ──────────────────────────────────────────────────────
  {
    id: "dance-awards",
    name: "The Dance Awards",
    kind: "nationals",
    discipline: "dance",
    website: "https://www.thedanceawards.com",
    description: "The summer nationals for dancers from the JUMP, NUVO and 24 Seven tours, held twice: once in Orlando and once in Las Vegas.",
    months: [6, 7],
    finals: [f("2027-06-26", "2027-07-03", "Orlando, FL"), f("2027-07-12", "2027-07-18", "Las Vegas, NV")],
  },
  {
    id: "contest-of-champions",
    name: "Contest of Champions",
    kind: "nationals",
    discipline: "dance",
    website: "https://contestofchampions.com",
    description: "Dance nationals at Universal Orlando for school and studio teams. No qualifier needed.",
    months: [2],
    finals: [f("2027-02-26", "2027-02-28", "Orlando, FL", "Universal Orlando Resort")],
  },
  {
    id: "uda-nationals",
    name: "UDA National Dance Team Championship",
    kind: "nationals",
    discipline: "dance",
    website: "https://www.varsity.com/uda/",
    dates: "https://www.varsity.com/uda/school/competitions/national-dance-team-championship2027/",
    description: "High school dance team nationals at Walt Disney World, part of the National School Spirit Championships. Teams qualify at a UDA regional.",
    months: [1, 2],
    finals: [
      f("2027-01-29", "2027-01-31", "Orlando, FL", "Walt Disney World Resort", "Division II"),
      f("2027-02-04", "2027-02-07", "Orlando, FL", "Walt Disney World Resort", "Division I"),
    ],
  },
  {
    id: "jamfest-dance-super",
    name: "JAMfest Dance Super Nationals",
    kind: "nationals",
    discipline: "dance",
    website: "https://www.varsity.com/all-star/competitions/",
    description: "All star dance nationals in Louisville, run by Varsity All Star.",
    months: [2],
    finals: [f("2027-02-12", "2027-02-14", "Louisville, KY", "Kentucky International Convention Center")],
  },
  // ── Cheer ────────────────────────────────────────────────────────────────
  {
    id: "uca-college",
    name: "UCA & UDA College Nationals",
    kind: "nationals",
    discipline: "cheer",
    website: "https://www.varsity.com/uca/",
    dates: "https://www.varsity.com/uca/school/competitions/college-nationals/",
    description: "College cheer and dance teams at Walt Disney World, in the middle of January.",
    months: [1],
    finals: [f("2027-01-15", "2027-01-17", "Orlando, FL", "Walt Disney World Resort")],
  },
  {
    id: "nca-nationals",
    name: "NCA High School Nationals",
    kind: "nationals",
    discipline: "cheer",
    website: "https://www.varsity.com/nca/",
    dates: "https://www.varsity.com/nca/school/competitions/high-school-nationals/",
    description: "High school cheer nationals from the National Cheerleaders Association, in Fort Worth.",
    months: [1],
    finals: [f("2027-01-22", "2027-01-25", "Fort Worth, TX")],
  },
  {
    id: "uca-nationals",
    name: "UCA National High School Cheerleading Championship",
    kind: "nationals",
    discipline: "cheer",
    website: "https://www.varsity.com/uca/",
    dates: "https://www.varsity.com/uca/school/competitions/high-school-nationals-2027/",
    description: "The high school championship at Walt Disney World, endorsed by the NFHS. Teams qualify at a UCA regional in the fall and winter.",
    months: [1, 2],
    finals: [
      f("2027-01-29", "2027-01-31", "Orlando, FL", "Walt Disney World Resort", "Division II"),
      f("2027-02-04", "2027-02-07", "Orlando, FL", "Walt Disney World Resort", "Division I"),
    ],
  },
  {
    id: "cheersport",
    name: "CHEERSPORT Nationals",
    kind: "nationals",
    discipline: "cheer",
    website: "https://www.varsity.com/all-star/competitions/",
    description: "All star cheer nationals at the Georgia World Congress Center in Atlanta.",
    months: [2],
    finals: [f("2027-02-12", "2027-02-14", "Atlanta, GA", "Georgia World Congress Center")],
  },
  {
    id: "usa-nationals",
    name: "USA Spirit Nationals",
    kind: "nationals",
    discipline: "cheer",
    website: "https://www.varsity.com/usa/",
    dates: "https://www.varsity.com/usa/school/competitions/usanationals/",
    description: "The West Coast nationals: Spirit, Dance and Collegiate in February, and the all star Super Nationals in March.",
    months: [2, 3],
    finals: [
      f("2027-02-18", "2027-02-22", "Anaheim, CA", undefined, "Spirit, Dance and Collegiate"),
      f("2027-03-12", "2027-03-14", "Anaheim, CA", "Anaheim Convention Center", "All Star Super Nationals"),
    ],
  },
  {
    id: "nca-allstar",
    name: "NCA All-Star Nationals",
    kind: "nationals",
    discipline: "cheer",
    website: "https://www.varsity.com/nca/",
    dates: "https://www.varsity.com/nca/all-star/competitions/nationals/",
    description: "All star cheer nationals from the National Cheerleaders Association, in Houston for 2027.",
    months: [3],
    finals: [f("2027-03-19", "2027-03-21", "Houston, TX")],
  },
  {
    id: "nca-college",
    name: "NCA & NDA College Nationals",
    kind: "nationals",
    discipline: "cheer",
    website: "https://www.varsity.com/nca/",
    dates: "https://www.varsity.com/nca/school/competitions/college-nationals/",
    description: "College cheer and dance nationals in Daytona Beach.",
    months: [4],
    finals: [f("2027-04-08", "2027-04-10", "Daytona Beach, FL")],
  },
  {
    id: "worlds",
    name: "The Cheerleading Worlds",
    kind: "nationals",
    discipline: "cheer",
    website: "https://www.usasf.net/home",
    description: "The world championship for all star cheer, held in April. Teams earn a bid at events through the season.",
    months: [4],
  },
  {
    id: "summit",
    name: "The Summit & The D2 Summit",
    kind: "nationals",
    discipline: "cheer",
    website: "https://www.varsity.com/all-star/competitions/end-of-season-events/the-summit/",
    description: "Varsity All Star's end of season championships at Walt Disney World. Teams need a bid.",
    months: [4, 5],
    finals: [
      f("2027-04-29", "2027-05-02", "Orlando, FL", "Walt Disney World Resort", "The Summit"),
      f("2027-05-07", "2027-05-09", "Orlando, FL", "Walt Disney World Resort", "The D2 Summit"),
    ],
  },
];

/**
 * Pages we took down because the event could not be confirmed on an official
 * site, or only repeated another entry. next.config.ts sends them to /events.
 */
export const RETIRED_EVENT_IDS = [
  "asm",
  "petite-elite",
  "the-industry",
  "dance-legends",
  "sheer-talent",
  "press-play",
  "uda",
  "jamfest-cheer",
  "spirit-cheer-super",
  "american-championships",
  "aloha-spirit",
  "spirit-unlimited",
  "athletic-championships",
  "coa-cheer-dance",
  "mardi-gras-spirit",
];

export const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
/** Competition seasons start in the fall, so that is how months are laid out. */
export const SEASON_ORDER = [9, 10, 11, 12, 1, 2, 3, 4, 5, 6, 7, 8];

export const KIND_LABEL: Record<EventKind, string> = { competition: "Competition", convention: "Convention", nationals: "Nationals" };

export const getEvent = (id: string) => ALL_EVENTS.find((e) => e.id === id);

const day = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return { y, m, d };
};

/** "June 28 to July 3, 2027" */
export function finalsDates(x: Finals): string {
  const a = day(x.start);
  const b = day(x.end);
  const from = `${MONTHS[a.m - 1]} ${a.d}`;
  return a.m === b.m ? `${from} to ${b.d}, ${b.y}` : `${from} to ${MONTHS[b.m - 1]} ${b.d}, ${b.y}`;
}

/** "Jun 28 – Jul 3" */
export function finalsShort(x: Finals): string {
  const a = day(x.start);
  const b = day(x.end);
  const s = (m: number) => MONTHS[m - 1].slice(0, 3);
  return a.m === b.m ? `${s(a.m)} ${a.d}–${b.d}` : `${s(a.m)} ${a.d} – ${s(b.m)} ${b.d}`;
}

/** "October to July", in season order. */
export function monthsRange(e: DanceEvent): string {
  const m = SEASON_ORDER.filter((x) => e.months.includes(x));
  if (!m.length) return "";
  return m.length === 1 ? MONTHS[m[0] - 1] : `${MONTHS[m[0] - 1]} to ${MONTHS[m[m.length - 1] - 1]}`;
}
