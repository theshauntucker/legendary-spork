import { describe, expect, it } from "vitest";
import type { StorageBucketApi } from "./account-deletion";
import { deleteRoutine, framePaths, type RoutineRow, type RoutineStore } from "./routine-deletion";

const NOW = Date.parse("2027-01-01T20:00:00Z");
const row = (over: Partial<RoutineRow> = {}): RoutineRow => ({
  id: "v1",
  user_id: "u1",
  status: "analyzed",
  updated_at: "2027-01-01T19:59:00Z",
  storage_path: null,
  thumbnail_path: null,
  preprocessing_metadata: { frames: [{ path: "analysis-frames/u1/v1/0.5.jpg" }] },
  ...over,
});

function setup(opts: { video?: RoutineRow | null; later?: string[]; removeError?: string; removed?: number; dbError?: string } = {}) {
  const calls: string[] = [];
  const gone: string[] = [];
  const store: RoutineStore = {
    async find(id, user) {
      const v = opts.video === undefined ? row() : opts.video;
      return v && v.id === id && v.user_id === user ? v : null;
    },
    async laterVersions() { return opts.later ?? []; },
    async repoint(ids, root) { calls.push(`repoint ${ids.join(",")} -> ${root}`); },
    async clearLooseRows() { calls.push("loose"); },
    async remove() {
      if (opts.dbError) throw new Error(opts.dbError);
      calls.push("remove");
      return opts.removed ?? 1;
    },
  };
  const bucket: StorageBucketApi = {
    async list(path) {
      // One file the routine's own record does not know about.
      return { data: path === "analysis-frames/u1/v1" ? [{ name: "0.5.jpg", id: "a" }, { name: "9.0.jpg", id: "b" }] : [], error: null };
    },
    async remove(paths) {
      if (opts.removeError) return { error: { message: opts.removeError } };
      gone.push(...paths);
      calls.push("files");
      return { error: null };
    },
  };
  return { store, bucket, calls, gone };
}

const run = (s: ReturnType<typeof setup>, userId = "u1") => deleteRoutine(s.store, s.bucket, { videoId: "v1", userId, now: NOW });

describe("deleteRoutine", () => {
  it("removes every stored frame, then the routine", async () => {
    const s = setup();
    expect(await run(s)).toEqual({ ok: true, filesRemoved: 2 });
    expect(s.gone.sort()).toEqual(["analysis-frames/u1/v1/0.5.jpg", "analysis-frames/u1/v1/9.0.jpg"]);
    expect(s.calls).toEqual(["files", "loose", "remove"]);
  });

  it("does nothing for someone else's routine", async () => {
    const s = setup();
    expect(await run(s, "u2")).toEqual({ ok: false, reason: "not_found" });
    expect(s.calls).toEqual([]);
  });

  it("never reports success, or drops the record, when the frames could not be removed", async () => {
    const s = setup({ removeError: "storage down" });
    expect(await run(s)).toMatchObject({ ok: false, reason: "files" });
    expect(s.calls).toEqual([]);
  });

  it("waits for a run that is still scoring, but not for a stuck one", async () => {
    const fresh = setup({ video: row({ status: "processing" }) });
    expect(await run(fresh)).toEqual({ ok: false, reason: "scoring" });
    expect(fresh.calls).toEqual([]);
    const stuck = setup({ video: row({ status: "processing", updated_at: "2027-01-01T19:00:00Z" }) });
    expect((await run(stuck)).ok).toBe(true);
  });

  it("keeps later versions of the routine together", async () => {
    const s = setup({ later: ["v2", "v3", "v4"] });
    await run(s);
    expect(s.calls).toContain("repoint v3,v4 -> v2");
  });

  it("reports a database failure", async () => {
    expect(await run(setup({ dbError: "boom" }))).toEqual({ ok: false, reason: "database", detail: "boom" });
    expect(await run(setup({ removed: 0 }))).toMatchObject({ ok: false, reason: "database" });
  });
});

describe("framePaths", () => {
  it("copes with missing or odd metadata", () => {
    expect(framePaths(null)).toEqual([]);
    expect(framePaths({ frames: [{}, { path: "a" }] })).toEqual(["a"]);
  });
});
