import { describe, expect, it } from "vitest";
import {
  cancelStripeSubscriptions,
  listAllPaths,
  removeUserFiles,
  userVideoPrefixes,
  type StorageBucketApi,
  type StripeSubscriptionsApi,
} from "./account-deletion";

function fakeStripe(opts: {
  byCustomer?: Record<string, Array<{ id: string; status: string }>>;
  cancelError?: Record<string, unknown>;
  listError?: unknown;
}) {
  const canceled: string[] = [];
  const api: StripeSubscriptionsApi = {
    subscriptions: {
      async list({ customer }) {
        if (opts.listError) throw opts.listError;
        return { data: opts.byCustomer?.[customer] ?? [] };
      },
      async cancel(id) {
        if (opts.cancelError?.[id]) throw opts.cancelError[id];
        canceled.push(id);
        return {};
      },
    },
  };
  return { api, canceled };
}

describe("cancelStripeSubscriptions", () => {
  it("cancels the subscription we have on file", async () => {
    const { api, canceled } = fakeStripe({});
    const r = await cancelStripeSubscriptions(api, { subscriptionIds: ["sub_1"] });
    expect(canceled).toEqual(["sub_1"]);
    expect(r).toEqual({ canceled: ["sub_1"], alreadyGone: [], failed: [] });
  });

  it("finds live subscriptions through the customer even when our row is missing", async () => {
    const { api, canceled } = fakeStripe({
      byCustomer: {
        cus_1: [
          { id: "sub_live", status: "active" },
          { id: "sub_due", status: "past_due" },
          { id: "sub_old", status: "canceled" },
        ],
      },
    });
    const r = await cancelStripeSubscriptions(api, { customerIds: ["cus_1"] });
    expect(canceled.sort()).toEqual(["sub_due", "sub_live"]);
    expect(r.failed).toEqual([]);
  });

  it("does not try to cancel one Stripe already reports as canceled", async () => {
    const { api, canceled } = fakeStripe({
      byCustomer: { cus_1: [{ id: "sub_1", status: "canceled" }] },
    });
    const r = await cancelStripeSubscriptions(api, {
      subscriptionIds: ["sub_1"],
      customerIds: ["cus_1"],
    });
    expect(canceled).toEqual([]);
    expect(r.failed).toEqual([]);
  });

  it("treats a subscription Stripe no longer has as done", async () => {
    const { api } = fakeStripe({
      cancelError: { sub_1: { code: "resource_missing", message: "No such subscription: 'sub_1'" } },
    });
    const r = await cancelStripeSubscriptions(api, { subscriptionIds: ["sub_1"] });
    expect(r.alreadyGone).toEqual(["sub_1"]);
    expect(r.failed).toEqual([]);
  });

  it("reports a real Stripe failure so the caller can stop", async () => {
    const { api } = fakeStripe({ cancelError: { sub_1: new Error("Stripe is down") } });
    const r = await cancelStripeSubscriptions(api, { subscriptionIds: ["sub_1"] });
    expect(r.canceled).toEqual([]);
    expect(r.failed).toEqual([{ id: "sub_1", error: "Stripe is down" }]);
  });

  it("reports a failed customer lookup, but still cancels the id on file", async () => {
    const { api, canceled } = fakeStripe({ listError: new Error("timeout") });
    const r = await cancelStripeSubscriptions(api, {
      subscriptionIds: ["sub_1"],
      customerIds: ["cus_1"],
    });
    expect(canceled).toEqual(["sub_1"]);
    expect(r.failed).toEqual([{ id: "cus_1", error: "timeout" }]);
  });

  it("ignores checkout-session ids, nulls and junk", async () => {
    const { api, canceled } = fakeStripe({});
    const r = await cancelStripeSubscriptions(api, {
      subscriptionIds: ["cs_test_123", null, undefined, ""],
      customerIds: [null, "not-a-customer"],
    });
    expect(canceled).toEqual([]);
    expect(r).toEqual({ canceled: [], alreadyGone: [], failed: [] });
  });
});

function fakeBucket(files: string[], opts: { failList?: string } = {}) {
  const removed: string[] = [];
  const bucket: StorageBucketApi = {
    async list(path, { limit, offset }) {
      if (opts.failList === path) return { data: null, error: { message: "boom" } };
      const children = new Map<string, string | null>();
      for (const f of files) {
        if (!f.startsWith(path + "/")) continue;
        const rest = f.slice(path.length + 1);
        const [head, ...tail] = rest.split("/");
        children.set(head, tail.length ? null : "file-id");
      }
      const all = [...children].map(([name, id]) => ({ name, id }));
      return { data: all.slice(offset, offset + limit), error: null };
    },
    async remove(paths) {
      removed.push(...paths);
      return { error: null };
    },
  };
  return { bucket, removed };
}

describe("stored files", () => {
  const uid = "11111111-1111-1111-1111-111111111111";
  const other = "22222222-2222-2222-2222-222222222222";
  const files = [
    `${uid}/v1/routine.mov`,
    `analysis-frames/${uid}/v1/12.2.jpg`,
    `analysis-frames/${uid}/v2/30.9.jpg`,
    `spotlight/${uid}/r1/000.jpg`,
    `spotlight/${uid}/r1/RoutineX-Spotlight-ava.pdf`,
    `analysis-frames/${other}/v9/1.0.jpg`,
    `${other}/v9/theirs.mov`,
  ];

  it("lists nested files under a prefix", async () => {
    const { bucket } = fakeBucket(files);
    expect((await listAllPaths(bucket, `analysis-frames/${uid}`)).sort()).toEqual([
      `analysis-frames/${uid}/v1/12.2.jpg`,
      `analysis-frames/${uid}/v2/30.9.jpg`,
    ]);
  });

  it("removes every file of the user and nobody else's", async () => {
    const { bucket, removed } = fakeBucket(files);
    const r = await removeUserFiles(bucket, userVideoPrefixes(uid));
    expect(r).toEqual({ removed: 5, errors: [] });
    expect(removed.every((p) => p.includes(uid))).toBe(true);
    expect(removed.some((p) => p.includes(other))).toBe(false);
  });

  it("keeps going when one prefix cannot be listed", async () => {
    const { bucket, removed } = fakeBucket(files, { failList: `spotlight/${uid}` });
    const r = await removeUserFiles(bucket, userVideoPrefixes(uid));
    expect(r.removed).toBe(3);
    expect(r.errors).toEqual([`list spotlight/${uid}: boom`]);
    expect(removed).toHaveLength(3);
  });
});
