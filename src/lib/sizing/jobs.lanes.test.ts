import { afterEach, describe, expect, it, vi } from "vitest";

// Three merchants waiting; each run's work is a slow read of its store connection.
const pending = ["a", "b", "c"].map((id) => ({ id: `run-${id}`, connectionId: `conn-${id}`, stage: "research" }));
let active = 0;
let peak = 0;

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({ db: {} }));
vi.mock("@/lib/db/sizing-runs", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  listActionableSizingRuns: async () => ({ pending, stalled: [] }),
  claimSizingRun: async (id: string) => pending.find((run) => run.id === id) ?? null,
  updateSizingRun: async () => null,
}));
vi.mock("@/lib/db/store-connections", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  getStoreConnectionById: async (id: string) => {
    active += 1;
    peak = Math.max(peak, active);
    await new Promise((resolve) => setTimeout(resolve, 20));
    active -= 1;
    return { id };
  },
}));

const { runSizingJobPass } = await import("./jobs");

afterEach(() => {
  peak = 0;
  delete process.env.SIZING_JOB_LANES;
});

describe("runSizingJobPass", () => {
  it("works on two merchants at once by default, and on every waiting merchant", async () => {
    const results = await runSizingJobPass();
    expect(peak).toBe(2);
    expect(results.map((r) => r.runId).sort()).toEqual(["run-a", "run-b", "run-c"]);
  });

  it("takes its lane count from SIZING_JOB_LANES", async () => {
    process.env.SIZING_JOB_LANES = "1";
    await runSizingJobPass();
    expect(peak).toBe(1);
  });
});
