/**
 * Account deletion helpers.
 *
 * Deleting an account has to do two things besides removing the login:
 *   1. Stop web billing. Until Dec 13 2026 the route deleted the user and left
 *      the Stripe subscription running, so a Season Member kept being charged
 *      for an account that no longer existed.
 *   2. Remove the customer's stored files. The old route removed from a bucket
 *      named "frames", which does not exist; everything lives in "videos".
 *
 * Both are written against small structural types so they can be unit-tested
 * without Stripe or Supabase.
 */

/** Stripe statuses that are billing now or can start billing again. */
const LIVE_STATUSES = new Set([
  "active",
  "trialing",
  "past_due",
  "unpaid",
  "incomplete",
  "paused",
]);

export type StripeSubscriptionsApi = {
  subscriptions: {
    list(params: {
      customer: string;
      status: "all";
      limit: number;
    }): Promise<{ data: Array<{ id: string; status: string }> }>;
    cancel(id: string): Promise<unknown>;
  };
};

export type KnownBilling = {
  /** Subscription ids we have on file (subscriptions row, renewal payments). */
  subscriptionIds?: Array<string | null | undefined>;
  /** Stripe customer ids we have on file. */
  customerIds?: Array<string | null | undefined>;
};

export type CancelResult = {
  canceled: string[];
  alreadyGone: string[];
  failed: Array<{ id: string; error: string }>;
};

function isMissing(err: unknown): boolean {
  const e = err as { code?: string; statusCode?: number; message?: string } | null;
  if (!e) return false;
  return (
    e.code === "resource_missing" ||
    e.statusCode === 404 ||
    /no such (subscription|customer)/i.test(e.message || "")
  );
}

function message(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

/**
 * Cancel every subscription that could still bill this customer.
 *
 * Looks at the ids we stored AND asks Stripe for the customer's live
 * subscriptions, so a stale or missing row on our side cannot leave one
 * running. A subscription Stripe no longer knows about counts as done.
 * Anything else that fails is returned in `failed`; the caller must NOT
 * delete the account in that case.
 */
export async function cancelStripeSubscriptions(
  stripe: StripeSubscriptionsApi,
  known: KnownBilling
): Promise<CancelResult> {
  const result: CancelResult = { canceled: [], alreadyGone: [], failed: [] };
  const toCancel = new Set<string>();

  for (const id of known.subscriptionIds ?? []) {
    if (id && id.startsWith("sub_")) toCancel.add(id);
  }

  const customers = new Set<string>();
  for (const id of known.customerIds ?? []) {
    if (id && id.startsWith("cus_")) customers.add(id);
  }

  for (const customer of customers) {
    try {
      const page = await stripe.subscriptions.list({ customer, status: "all", limit: 100 });
      for (const sub of page.data) {
        if (LIVE_STATUSES.has(sub.status)) toCancel.add(sub.id);
        // Stripe says it is finished: nothing to cancel, even if our row is stale.
        else toCancel.delete(sub.id);
      }
    } catch (err) {
      if (!isMissing(err)) result.failed.push({ id: customer, error: message(err) });
    }
  }

  for (const id of toCancel) {
    try {
      await stripe.subscriptions.cancel(id);
      result.canceled.push(id);
    } catch (err) {
      if (isMissing(err)) result.alreadyGone.push(id);
      else result.failed.push({ id, error: message(err) });
    }
  }

  return result;
}

export type StorageBucketApi = {
  list(
    path: string,
    options: { limit: number; offset: number }
  ): Promise<{
    data: Array<{ name: string; id: string | null }> | null;
    error: { message: string } | null;
  }>;
  remove(paths: string[]): Promise<{ error: { message: string } | null }>;
};

const PAGE = 1000;
const MAX_DEPTH = 5;

/** Every file path under `prefix` (folders come back from Supabase with id null). */
export async function listAllPaths(
  bucket: StorageBucketApi,
  prefix: string,
  depth = 0
): Promise<string[]> {
  if (depth > MAX_DEPTH) return [];
  const files: string[] = [];
  for (let offset = 0; ; offset += PAGE) {
    const { data, error } = await bucket.list(prefix, { limit: PAGE, offset });
    if (error) throw new Error(error.message);
    const entries = data ?? [];
    for (const entry of entries) {
      const full = `${prefix}/${entry.name}`;
      if (entry.id === null) files.push(...(await listAllPaths(bucket, full, depth + 1)));
      else files.push(full);
    }
    if (entries.length < PAGE) break;
  }
  return files;
}

/** Where a customer's files live inside the "videos" bucket. */
export function userVideoPrefixes(userId: string): string[] {
  return [userId, `analysis-frames/${userId}`, `spotlight/${userId}`];
}

/**
 * Remove everything stored for a user. Never throws: a storage hiccup must not
 * leave someone unable to delete their account. Returns what happened so the
 * route can log it.
 */
export async function removeUserFiles(
  bucket: StorageBucketApi,
  prefixes: string[],
  extraPaths: string[] = []
): Promise<{ removed: number; errors: string[] }> {
  const errors: string[] = [];
  const paths = new Set<string>(extraPaths.filter(Boolean));

  for (const prefix of prefixes) {
    try {
      for (const p of await listAllPaths(bucket, prefix)) paths.add(p);
    } catch (err) {
      errors.push(`list ${prefix}: ${message(err)}`);
    }
  }

  const all = [...paths];
  let removed = 0;
  for (let i = 0; i < all.length; i += 100) {
    const chunk = all.slice(i, i + 100);
    const { error } = await bucket.remove(chunk);
    if (error) errors.push(`remove: ${error.message}`);
    else removed += chunk.length;
  }
  return { removed, errors };
}
