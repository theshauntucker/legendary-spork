import crypto from "node:crypto";

/**
 * Links that open one thing without a login: a page for the parent who is
 * paying ("parent"), a page that shows a score and nothing else ("score"), and
 * the page that turns our reminder emails off ("emails", for an account id).
 *
 * The token is the video's (or account's) id plus a signature over the id AND the kind of
 * page, so a score link cannot be turned into a parent link, and nobody can
 * make one for a routine they were not given. Nothing is stored; the signing
 * key is derived from a secret the server already has.
 */
export type LinkKind = "parent" | "score" | "emails";

const MAC_BYTES = 12;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function key(): Buffer | null {
  const base = process.env.LINK_SECRET || process.env.CRON_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY;
  return base ? crypto.createHash("sha256").update(`routinex-signed-link:${base}`).digest() : null;
}

function mac(kind: LinkKind, id: Buffer, k: Buffer): Buffer {
  return crypto.createHmac("sha256", k).update(`${kind}:`).update(id).digest().subarray(0, MAC_BYTES);
}

export function signLink(kind: LinkKind, videoId: string): string | null {
  const k = key();
  if (!k || !UUID.test(videoId)) return null;
  const id = Buffer.from(videoId.replace(/-/g, ""), "hex");
  return Buffer.concat([id, mac(kind, id, k)]).toString("base64url");
}

/** The id a token is for, or null if it was not signed by us for this kind of page. */
export function readLink(kind: LinkKind, token: string): string | null {
  const k = key();
  if (!k || typeof token !== "string" || token.length > 64) return null;
  const raw = Buffer.from(token, "base64url");
  if (raw.length !== 16 + MAC_BYTES || raw.toString("base64url") !== token) return null;
  const id = raw.subarray(0, 16);
  if (!crypto.timingSafeEqual(raw.subarray(16), mac(kind, id, k))) return null;
  return id.toString("hex").replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, "$1-$2-$3-$4-$5");
}
