import { beforeEach, describe, expect, it, vi } from "vitest";

const listActionableSizingRuns = vi.fn();
const updateSizingRun = vi.fn<(id: string, patch: Record<string, unknown>) => Promise<null>>(async () => null);
const getCatalogQueueDepthForConnection = vi.fn<() => Promise<number | null>>(async () => 0);

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({ db: {} }));
vi.mock("@/lib/db/sizing-runs", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  listActionableSizingRuns: () => listActionableSizingRuns(),
  updateSizingRun: (id: string, patch: Record<string, unknown>) => updateSizingRun(id, patch),
}));
vi.mock("@/lib/db/catalog-queue", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  getCatalogQueueDepthForConnection: () => getCatalogQueueDepthForConnection(),
}));

const { collectWaitingSizingRuns } = await import("./jobs");

const stalled = (patch: object) =>
  listActionableSizingRuns.mockResolvedValue({ pending: [], stalled: [{ id: "r", connectionId: "c", kind: "setup", ...patch }] });

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "warn").mockImplementation(() => undefined);
});

describe("a run that has not reported for a while", () => {
  it("returns an abandoned scan to the queue", async () => {
    stalled({ stage: "scan" });
    await collectWaitingSizingRuns();
    expect(updateSizingRun).toHaveBeenCalledWith("r", expect.objectContaining({ status: "pending" }));
  });

  // Two large stores publishing at once: the second waits an hour behind the first in the one shared
  // queue, and starting it over would queue its whole catalog a second time.
  it.each([["still queued", 54_000], ["unreadable", null]])("leaves a publish alone while its products are %s", async (_, depth) => {
    stalled({ stage: "publish" });
    getCatalogQueueDepthForConnection.mockResolvedValue(depth);
    await collectWaitingSizingRuns();
    expect(updateSizingRun.mock.calls).toEqual([["r", {}]]);
  });

  it("starts a publish over when nothing of it is queued", async () => {
    stalled({ stage: "publish" });
    getCatalogQueueDepthForConnection.mockResolvedValue(0);
    await collectWaitingSizingRuns();
    expect(updateSizingRun).toHaveBeenCalledWith("r", expect.objectContaining({ status: "pending" }));
  });
});
