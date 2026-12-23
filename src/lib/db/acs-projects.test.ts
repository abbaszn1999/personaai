import { beforeEach, describe, expect, it, vi } from "vitest";

/** A stand-in for a Supabase query: records every call, and resolves to the next queued result. */
interface Call {
  method: string;
  args: unknown[];
}
const calls: Call[][] = [];
const results: Array<{ data: unknown; error: unknown }> = [];
const rpc = vi.fn();

function query(table: string) {
  const log: Call[] = [{ method: "from", args: [table] }];
  calls.push(log);
  const builder: Record<string, unknown> = {};
  for (const method of ["select", "update", "insert", "eq", "in", "order", "maybeSingle"]) {
    builder[method] = (...args: unknown[]) => {
      log.push({ method, args });
      return builder;
    };
  }
  builder.then = (resolve: (value: unknown) => void) => resolve(results.shift() ?? { data: null, error: null });
  return builder;
}

vi.mock("@/lib/supabase/server", () => ({
  db: { from: (table: string) => query(table), rpc: (...args: unknown[]) => rpc(...args) },
}));

import {
  assignStoreProject,
  countAcsProjectsByStatus,
  getStoreProject,
  recordSetupStep,
  releaseStoreProject,
  setStoreProjectServing,
} from "./acs-projects";

const STORE = "11111111-1111-1111-1111-111111111111";

function filters(log: Call[]): string[] {
  return log.filter((c) => c.method === "eq" || c.method === "in").map((c) => `${c.method}:${JSON.stringify(c.args)}`);
}

describe("acs-projects", () => {
  beforeEach(() => {
    calls.length = 0;
    results.length = 0;
    rpc.mockReset();
  });

  it("reads a store's filling or serving project", async () => {
    results.push({ data: { project_id: "ps-a", status: "serving" }, error: null });
    await expect(getStoreProject(STORE)).resolves.toEqual({ projectId: "ps-a", status: "serving" });
    expect(filters(calls[0])).toEqual([
      `eq:["connection_id","${STORE}"]`,
      `in:["status",["filling","serving"]]`,
    ]);
  });

  it("answers null for a store with no project yet", async () => {
    results.push({ data: null, error: null });
    await expect(getStoreProject(STORE)).resolves.toBeNull();
  });

  it("throws rather than answer 'no project' when the table cannot be read", async () => {
    results.push({ data: null, error: { message: "connection refused" } });
    await expect(getStoreProject(STORE)).rejects.toThrow(/getStoreProject.*connection refused/);
  });

  it("assigns through the database function, and passes on an empty stock", async () => {
    rpc.mockResolvedValueOnce({ data: "ps-b", error: null }).mockResolvedValueOnce({ data: null, error: null });
    await expect(assignStoreProject(STORE)).resolves.toBe("ps-b");
    await expect(assignStoreProject(STORE)).resolves.toBeNull();
    expect(rpc).toHaveBeenCalledWith("acs_project_assign", { p_connection_id: STORE });
  });

  it("switches only a filling project to serving", async () => {
    results.push({ data: [{ project_id: "ps-a" }], error: null }, { data: [], error: null });
    await expect(setStoreProjectServing(STORE)).resolves.toBe(true);
    await expect(setStoreProjectServing(STORE)).resolves.toBe(false);
    expect(filters(calls[0])).toEqual([`eq:["connection_id","${STORE}"]`, `eq:["status","filling"]`]);
    const update = calls[0].find((c) => c.method === "update")?.args[0] as Record<string, unknown>;
    expect(update.status).toBe("serving");
    expect(typeof update.serving_since).toBe("string");
  });

  it("releases a store's project by clearing its store, which the table turns into wiping", async () => {
    results.push({ data: [{ project_id: "ps-a" }], error: null });
    await expect(releaseStoreProject(STORE)).resolves.toBe("ps-a");
    expect(calls[0].find((c) => c.method === "update")?.args[0]).toEqual({ connection_id: null });
  });

  it("adds a setup step to the ones already done", async () => {
    results.push(
      { data: { project_id: "ps-a", setup_steps: { created: "2026-12-23T10:00:00.000Z" } }, error: null },
      { data: null, error: null },
    );
    await recordSetupStep("ps-a", "billing", { project_number: "123" });
    const update = calls[1].find((c) => c.method === "update")?.args[0] as Record<string, unknown>;
    expect(Object.keys(update.setup_steps as object)).toEqual(["created", "billing"]);
    expect(update.project_number).toBe("123");
    expect(update.last_error).toBeNull();
  });

  it("counts projects by stage", async () => {
    results.push({
      data: [{ status: "ready" }, { status: "ready" }, { status: "serving" }, { status: "failed" }],
      error: null,
    });
    const counts = await countAcsProjectsByStatus();
    expect(counts).toMatchObject({ ready: 2, serving: 1, failed: 1, preparing: 0 });
  });
});
