/**
 * Catch the email typos that cost us a customer at signup.
 *
 * Accounts are confirmed automatically (no verification email), so a mistyped
 * address goes straight through. On Dec 15 2026 a parent signed up with
 * "…@gmail.con": her welcome email and her "score is in" email both went
 * nowhere, and there is no way to reach her. This turns the obvious slips into
 * a one-tap fix on the form.
 *
 * Pure and dependency-free so it can run in the browser and be unit-tested.
 */

/** Endings that are not real top-level domains — mail to them can never arrive. */
const DEAD_TLDS: Record<string, string> = {
  con: "com",
  cmo: "com",
  ocm: "com",
  vom: "com",
  xom: "com",
  cpm: "com",
  comm: "com",
  coom: "com",
  conm: "com",
  nte: "net",
  ogr: "org",
};

/** Whole-domain slips for the providers nearly every family uses. */
const DOMAIN_FIXES: Record<string, string> = {
  "gmial.com": "gmail.com",
  "gmai.com": "gmail.com",
  "gamil.com": "gmail.com",
  "gnail.com": "gmail.com",
  "gmal.com": "gmail.com",
  "gmaill.com": "gmail.com",
  "gmail.co": "gmail.com",
  "gmail.cm": "gmail.com",
  "gmail.om": "gmail.com",
  "hotmial.com": "hotmail.com",
  "hotmai.com": "hotmail.com",
  "hotmal.com": "hotmail.com",
  "hotmail.co": "hotmail.com",
  "yaho.com": "yahoo.com",
  "yahooo.com": "yahoo.com",
  "yhoo.com": "yahoo.com",
  "yahoo.co": "yahoo.com",
  "iclod.com": "icloud.com",
  "icoud.com": "icloud.com",
  "iclould.com": "icloud.com",
  "icloud.co": "icloud.com",
  "outlok.com": "outlook.com",
  "outloo.com": "outlook.com",
  "outlook.co": "outlook.com",
  "aol.co": "aol.com",
  "comcast.ne": "comcast.net",
};

export interface EmailFix {
  /** The address we think they meant. */
  suggestion: string;
  /**
   * true  = the typed address cannot receive mail at all (no such ending).
   * false = probably a slip, but the address could exist.
   */
  undeliverable: boolean;
}

/** Returns a suggested correction, or null when the address looks fine. */
export function suggestEmailFix(raw: string): EmailFix | null {
  const email = (raw || "").trim();
  const at = email.lastIndexOf("@");
  if (at < 1 || at === email.length - 1) return null;

  const local = email.slice(0, at);
  const domain = email.slice(at + 1).toLowerCase();
  if (!domain.includes(".") || /\s/.test(domain)) return null;

  const fixedDomain = DOMAIN_FIXES[domain];
  if (fixedDomain) return { suggestion: `${local}@${fixedDomain}`, undeliverable: false };

  const dot = domain.lastIndexOf(".");
  const tld = domain.slice(dot + 1);
  const fixedTld = DEAD_TLDS[tld];
  if (fixedTld) {
    return { suggestion: `${local}@${domain.slice(0, dot)}.${fixedTld}`, undeliverable: true };
  }
  return null;
}
