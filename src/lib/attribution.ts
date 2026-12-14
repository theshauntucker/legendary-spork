/**
 * First-touch campaign attribution.
 *
 * A visitor who lands on any page with utm_* tags on the link (for example
 * routinex.org/?utm_source=instagram&utm_medium=bio) gets one first-party
 * cookie, `rx_utm`, holding those tags. The FIRST tagged visit wins: a later
 * tagged link never overwrites it. When that visitor creates an account, the
 * tags are copied onto `signup_attribution` so we can see which platform,
 * link and reel a signup came from.
 *
 * The cookie holds campaign tags only. No name, email, device id or anything
 * about a dancer. It is httpOnly and never shared with a third party.
 *
 * Everything in this file is pure and edge-safe: the middleware imports it.
 */

export const UTM_COOKIE = "rx_utm";
/** 90 days: long enough to cover "saw a reel in fall, signed up at comp season". */
export const UTM_COOKIE_MAX_AGE = 60 * 60 * 24 * 90;

/** Signups before this moment were never tracked, so they are not "untagged". */
export const ATTRIBUTION_LIVE_SINCE = "2026-12-14T02:00:00Z";

export interface FirstTouch {
  source: string | null;
  medium: string | null;
  campaign: string | null;
  content: string | null;
  term: string | null;
  /** Page the tagged link landed on, e.g. "/" or "/spotlight". */
  landingPath: string | null;
  /** Host that sent them, e.g. "l.instagram.com". Never our own host. */
  referrerHost: string | null;
  /** When the tagged visit happened (ms since epoch). */
  at: number | null;
}

const OWN_HOSTS = new Set(["routinex.org", "www.routinex.org"]);

/**
 * Lowercase, trim, drop anything that is not a plain tag character, cap the
 * length. Lowercasing keeps "Instagram" and "instagram" in the same bucket.
 */
export function cleanTag(raw: unknown, max = 80): string | null {
  if (typeof raw !== "string") return null;
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_\-.+~: ]/g, "")
    .replace(/\s+/g, " ")
    .slice(0, max)
    .trim();
  return cleaned || null;
}

function cleanPath(raw: unknown): string | null {
  if (typeof raw !== "string" || !raw.startsWith("/")) return null;
  const cleaned = raw.replace(/[^A-Za-z0-9_\-./~]/g, "").slice(0, 200);
  return cleaned || null;
}

/** Hostname of a Referer header, or null when it is missing, junk, or us. */
export function referrerHostOf(referer: string | null | undefined): string | null {
  if (!referer) return null;
  try {
    const host = new URL(referer).hostname.toLowerCase();
    if (!host || OWN_HOSTS.has(host) || host === "localhost") return null;
    return host.replace(/[^a-z0-9.\-]/g, "").slice(0, 100) || null;
  } catch {
    return null;
  }
}

/**
 * Read utm_* tags off a landing URL. Returns null when the link carries no
 * source, medium or campaign, so untagged visits never claim the cookie.
 */
export function firstTouchFromUrl(
  searchParams: URLSearchParams,
  opts: { path?: string | null; referer?: string | null; now?: number } = {}
): FirstTouch | null {
  const source = cleanTag(searchParams.get("utm_source"));
  const medium = cleanTag(searchParams.get("utm_medium"));
  const campaign = cleanTag(searchParams.get("utm_campaign"));
  if (!source && !medium && !campaign) return null;
  return {
    source,
    medium,
    campaign,
    content: cleanTag(searchParams.get("utm_content")),
    term: cleanTag(searchParams.get("utm_term")),
    landingPath: cleanPath(opts.path ?? null),
    referrerHost: referrerHostOf(opts.referer),
    at: opts.now ?? Date.now(),
  };
}

/** Cookie value: a short query string, so it survives any cookie encoder. */
export function encodeFirstTouch(t: FirstTouch): string {
  const p = new URLSearchParams();
  if (t.source) p.set("s", t.source);
  if (t.medium) p.set("m", t.medium);
  if (t.campaign) p.set("c", t.campaign);
  if (t.content) p.set("n", t.content);
  if (t.term) p.set("k", t.term);
  if (t.landingPath) p.set("p", t.landingPath);
  if (t.referrerHost) p.set("r", t.referrerHost);
  if (t.at) p.set("t", String(t.at));
  return p.toString();
}

/**
 * Parse the cookie back. The cookie lives in the visitor's browser, so every
 * field is cleaned again here: nothing from it is trusted as-is.
 */
export function decodeFirstTouch(raw: string | null | undefined): FirstTouch | null {
  if (!raw || raw.length > 1200) return null;
  let p: URLSearchParams;
  try {
    p = new URLSearchParams(raw);
  } catch {
    return null;
  }
  const source = cleanTag(p.get("s"));
  const medium = cleanTag(p.get("m"));
  const campaign = cleanTag(p.get("c"));
  if (!source && !medium && !campaign) return null;
  const at = Number(p.get("t"));
  const referrer = p.get("r");
  return {
    source,
    medium,
    campaign,
    content: cleanTag(p.get("n")),
    term: cleanTag(p.get("k")),
    landingPath: cleanPath(p.get("p")),
    referrerHost: referrer ? referrerHostOf(`https://${referrer}`) : null,
    // Reject timestamps that are missing, absurd, or in the future.
    at: Number.isFinite(at) && at > 1_700_000_000_000 && at <= Date.now() + 60_000 ? at : null,
  };
}

/** "instagram / bio" or "tiktok / bio / spring-reel". Used in emails and admin. */
export function sourceLabel(t: Pick<FirstTouch, "source" | "medium" | "campaign"> | null): string {
  if (!t) return "";
  return [t.source ?? "(no source)", t.medium, t.campaign].filter(Boolean).join(" / ");
}

export interface SourceRow {
  source: string;
  medium: string;
  campaign: string;
  signups: number;
  ranReport: number;
  paid: number;
}

/**
 * Roll signup_attribution rows up into one line per source / medium /
 * campaign, biggest first. `ranReport` and `paid` come from the account, so
 * the table shows which link produced customers, not just clicks.
 */
export function rollUpSources(
  rows: Array<{ user_id: string; utm_source: string | null; utm_medium: string | null; utm_campaign: string | null }>,
  accounts: Map<string, { ranReport: boolean; paid: boolean }>
): SourceRow[] {
  const byKey = new Map<string, SourceRow>();
  for (const r of rows) {
    const source = r.utm_source || "(no source)";
    const medium = r.utm_medium || "";
    const campaign = r.utm_campaign || "";
    const key = `${source}\u0000${medium}\u0000${campaign}`;
    const row = byKey.get(key) ?? { source, medium, campaign, signups: 0, ranReport: 0, paid: 0 };
    const account = accounts.get(r.user_id);
    row.signups += 1;
    if (account?.ranReport) row.ranReport += 1;
    if (account?.paid) row.paid += 1;
    byKey.set(key, row);
  }
  return [...byKey.values()].sort(
    (a, b) => b.signups - a.signups || a.source.localeCompare(b.source) || a.campaign.localeCompare(b.campaign)
  );
}
