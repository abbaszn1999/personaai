import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { trackBackgroundWork } from "@/lib/runtime/background-work";
import { storeSyncMinute } from "./schedule";

const beginBackgroundJob = vi.fn(async () => 1);
const finishBackgroundJob = vi.fn<(key: string, token: string, cooldown?: number) => Promise<void>>(async () => undefined);
const renewBackgroundJob = vi.fn(async () => "held");
const getCatalogQueueDepth = vi.fn(async () => 0);
const drainCatalogQueue = vi.fn(async () => ({ claimed: 0, indexed: 0, failed: 0, remaining: 0 }));
const settleFinishedRuns = vi.fn(async () => 0);
const getSizingRun = vi.fn<(id: string) => Promise<Record<string, unknown> | null>>(async () => null);
const updateSizingRun = vi.fn<(id: string, patch: Record<string, unknown>) => Promise<null>>(async () => null);
const claimAndAdvanceSizingRun = vi.fn(async () => ({ outcome: "advanced" }));
const getStoreConnectionById = vi.fn<(id: string) => Promise<Record<string, unknown> | null>>(async () => null);
const startCatalogBackfill = vi.fn<(...args: unknown[]) => Promise<{ enqueued: number }>>(async () => ({ enqueued: 3 }));
const claimScheduledJob = vi.fn<(name?: string) => Promise<boolean>>(async () => true);
const sweepOrphanedFiles = vi.fn(async () => ({ checked: 3, removed: 1, removedByBucket: { "sizing-snapshots": 1 } }));
vi.mock("@/lib/storage/orphan-sweep", () => ({ sweepOrphanedFiles: () => sweepOrphanedFiles() }));
const reconcileStore = vi.fn<() => Promise<Record<string, unknown> | null>>(async () => null);
const retryScheduledJobIn = vi.fn<(name: string, every: number, inSeconds: number) => Promise<void>>(async () => undefined);
const loadCatalogSyncState = vi.fn<() => Promise<{ failures: number } | null>>(async () => null);
const runSetupResetCleanupPass = vi.fn(async () => [] as Array<{ outcome: string }>);
const runCmsColumnDiscoveryStep = vi.fn(async () => ({ outcome: "finished" }));

vi.mock("@/lib/db/background-jobs", () => ({
  beginBackgroundJob: () => beginBackgroundJob(),
  finishBackgroundJob: (...args: [string, string, number?]) => finishBackgroundJob(...args),
  renewBackgroundJob: () => renewBackgroundJob(),
}));
vi.mock("@/lib/db/catalog-queue", () => ({ getCatalogQueueDepth: () => getCatalogQueueDepth() }));
vi.mock("@/lib/catalog/process-queue", () => ({
  drainCatalogQueue: () => drainCatalogQueue(),
  settleFinishedRuns: () => settleFinishedRuns(),
}));
vi.mock("@/lib/db/sizing-runs", () => ({
  getSizingRun: (id: string) => getSizingRun(id),
  updateSizingRun: (id: string, patch: Record<string, unknown>) => updateSizingRun(id, patch),
}));
vi.mock("@/lib/sizing/jobs", () => ({ claimAndAdvanceSizingRun: () => claimAndAdvanceSizingRun() }));
vi.mock("@/lib/db/store-connections", () => ({ getStoreConnectionById: (id: string) => getStoreConnectionById(id) }));
vi.mock("@/lib/catalog/enqueue-sync", () => ({ startCatalogBackfill: (...args: unknown[]) => startCatalogBackfill(...args) }));
const awaitingOwnProject = vi.fn<(connectionId: string) => Promise<boolean>>(async () => false);
vi.mock("@/lib/catalog/acs/routing", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/catalog/acs/routing")>()),
  awaitingOwnProject: (id: string) => awaitingOwnProject(id),
}));
const recordScheduledJobAt = vi.fn<(name: string, at: number) => Promise<void>>(async () => undefined);
vi.mock("@/lib/db/scheduled-jobs", () => ({
  claimScheduledJob: (name: string) => claimScheduledJob(name),
  recordScheduledJobAt: (name: string, at: number) => recordScheduledJobAt(name, at),
  retryScheduledJobIn: (...args: [string, number, number]) => retryScheduledJobIn(...args),
}));
vi.mock("@/lib/db/catalog-sync-state", () => ({ loadCatalogSyncState: () => loadCatalogSyncState() }));
vi.mock("@/lib/catalog/reconcile", () => ({ reconcileStore: () => reconcileStore(), runCatalogUpkeep: vi.fn() }));
vi.mock("@/lib/catalog/start-from-scratch", () => ({ runSetupResetCleanupPass: () => runSetupResetCleanupPass() }));
vi.mock("@/lib/catalog/discover-cms-columns", () => ({ runCmsColumnDiscoveryStep: () => runCmsColumnDiscoveryStep() }));
vi.mock("@/lib/catalog/acs/mirror-repair", () => ({
  MIRROR_REPAIR_JOB: "mirror-repair",
  MIRROR_REPAIR_LEASE_SECONDS: 180,
  runMirrorRepairPass: vi.fn(),
}));

const { runBackgroundJob } = await import("./run");

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "log").mockImplementation(() => undefined);
  vi.spyOn(console, "warn").mockImplementation(() => undefined);
  beginBackgroundJob.mockResolvedValue(1);
  getCatalogQueueDepth.mockReset().mockResolvedValue(0);
  getSizingRun.mockReset().mockResolvedValue(null);
  claimAndAdvanceSizingRun.mockReset().mockResolvedValue({ outcome: "advanced" });
  runSetupResetCleanupPass.mockReset().mockResolvedValue([]);
  startCatalogBackfill.mockReset().mockResolvedValue({ enqueued: 3 });
  awaitingOwnProject.mockReset().mockResolvedValue(false);
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("runBackgroundJob", () => {
  it("does nothing when its claim has gone to another machine", async () => {
    beginBackgroundJob.mockResolvedValue(0);
    await expect(runBackgroundJob({ kind: "publish", subject: "" }, "t")).resolves.toBe("not-ours");
    expect(settleFinishedRuns).not.toHaveBeenCalled();
    expect(finishBackgroundJob).not.toHaveBeenCalled();
  });

  // The machine is shut down when the job returns. Removing a publish's leftovers from Google is work
  // nobody awaits, and cut short it would leave old products for sale.
  it("waits for work nobody awaited before giving the job up", async () => {
    const order: string[] = [];
    getStoreConnectionById.mockResolvedValue({ id: "s", catalogSyncStatus: "pending", catalogSyncTotal: 0, catalogPendingCategoryIds: [] });
    startCatalogBackfill.mockImplementation(async () => {
      trackBackgroundWork(new Promise<void>((resolve) => setTimeout(() => (order.push("leftovers removed"), resolve()), 30)));
      return { enqueued: 1 };
    });
    finishBackgroundJob.mockImplementation(async () => void order.push("job given up"));
    await runBackgroundJob({ kind: "backfill", subject: "s" }, "t");
    expect(order).toEqual(["leftovers removed", "job given up"]);
  });

  it("leaves a store still waiting for its own Google project pending, without walking its catalog", async () => {
    getStoreConnectionById.mockResolvedValue({ id: "s", catalogSyncStatus: "pending", catalogSyncTotal: 0, catalogPendingCategoryIds: [] });
    awaitingOwnProject.mockResolvedValue(true);
    await runBackgroundJob({ kind: "backfill", subject: "s" }, "t");
    expect(awaitingOwnProject).toHaveBeenCalledWith("s");
    expect(startCatalogBackfill).not.toHaveBeenCalled();
  });

  it("cools a failed job down instead of freeing it for an instant restart", async () => {
    getStoreConnectionById.mockResolvedValue({ id: "s", catalogSyncStatus: "pending", catalogSyncTotal: 0, catalogPendingCategoryIds: [] });
    startCatalogBackfill.mockRejectedValue(new Error("store is down"));
    await expect(runBackgroundJob({ kind: "backfill", subject: "s" }, "t")).rejects.toThrow("store is down");
    expect(finishBackgroundJob).toHaveBeenCalledWith("backfill:s", "t", 60);
  });

  it("keeps renewing its lease while it works", async () => {
    vi.useFakeTimers();
    getCatalogQueueDepth.mockResolvedValue(0);
    const job = runBackgroundJob({ kind: "publish", subject: "" }, "t");
    await vi.advanceTimersByTimeAsync(70_000);
    await job;
    expect(renewBackgroundJob).toHaveBeenCalledTimes(2);
  });
});

describe("publish job", () => {
  it("stays for work that arrives in bursts, then ends once the queue has been empty a while", async () => {
    vi.useFakeTimers();
    getCatalogQueueDepth.mockResolvedValueOnce(5).mockResolvedValueOnce(0).mockResolvedValueOnce(5).mockResolvedValue(0);
    drainCatalogQueue.mockResolvedValue({ claimed: 5, indexed: 5, failed: 0, remaining: 0 });
    const job = runBackgroundJob({ kind: "publish", subject: "" }, "t");
    await vi.advanceTimersByTimeAsync(30_000);
    expect(drainCatalogQueue).toHaveBeenCalledTimes(2);
    expect(finishBackgroundJob).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(60_000);
    await job;
    expect(finishBackgroundJob).toHaveBeenCalledWith("publish", "t", 0);
  });

  it("waits for a dead machine's products to come back rather than leaving them", async () => {
    vi.useFakeTimers();
    getCatalogQueueDepth.mockResolvedValue(60);
    drainCatalogQueue.mockResolvedValue({ claimed: 0, indexed: 0, failed: 0, remaining: 60 });
    const job = runBackgroundJob({ kind: "publish", subject: "" }, "t");
    await vi.advanceTimersByTimeAsync(10 * 60_000);
    expect(finishBackgroundJob).not.toHaveBeenCalled();
    getCatalogQueueDepth.mockResolvedValue(0);
    await vi.advanceTimersByTimeAsync(70_000);
    await job;
  });
});

describe("setup job", () => {
  it("goes straight from scanning to sorting brands, and stops where the merchant is needed", async () => {
    getSizingRun
      .mockResolvedValueOnce({ id: "r", status: "pending", stage: "scan" })
      .mockResolvedValueOnce({ id: "r", status: "pending", stage: "classify" })
      .mockResolvedValue({ id: "r", status: "blocked", stage: "research" });
    await runBackgroundJob({ kind: "setup", subject: "r" }, "t");
    expect(claimAndAdvanceSizingRun).toHaveBeenCalledTimes(2);
  });

  it("picks up a scan its predecessor died in", async () => {
    beginBackgroundJob.mockResolvedValue(2);
    getSizingRun
      .mockResolvedValueOnce({ id: "r", status: "running", stage: "scan", kind: "setup" })
      .mockResolvedValueOnce({ id: "r", status: "pending", stage: "scan" })
      .mockResolvedValue({ id: "r", status: "blocked" });
    await runBackgroundJob({ kind: "setup", subject: "r" }, "t");
    expect(updateSizingRun).toHaveBeenCalledWith("r", expect.objectContaining({ status: "pending" }));
    expect(claimAndAdvanceSizingRun).toHaveBeenCalledTimes(1);
  });

  it("does not queue a catalog twice when its predecessor had already queued all of it", async () => {
    beginBackgroundJob.mockResolvedValue(2);
    getSizingRun.mockResolvedValue({ id: "r", connectionId: "s", status: "running", stage: "publish", kind: "setup" });
    getStoreConnectionById.mockResolvedValue({ id: "s", catalogSyncTotal: 54_000 });
    await runBackgroundJob({ kind: "setup", subject: "r" }, "t");
    expect(updateSizingRun).not.toHaveBeenCalled();
    expect(claimAndAdvanceSizingRun).not.toHaveBeenCalled();
  });
});

describe("the upkeep job", () => {
  // Back to claiming everything, as the other tests expect.
  afterEach(() => {
    claimScheduledJob.mockReset();
  });

  it("removes orphaned files once its daily claim falls due", async () => {
    claimScheduledJob.mockImplementation(async (name) => name === "file-sweep");
    await runBackgroundJob({ kind: "upkeep", subject: "" }, "t");
    expect(sweepOrphanedFiles).toHaveBeenCalledTimes(1);
  });

  it("leaves the files alone for the rest of the day", async () => {
    claimScheduledJob.mockImplementation(async (name) => name !== "file-sweep");
    await runBackgroundJob({ kind: "upkeep", subject: "" }, "t");
    expect(sweepOrphanedFiles).not.toHaveBeenCalled();
  });
});

it("carries a Start from scratch cleanup on until it is done", async () => {
  runSetupResetCleanupPass
    .mockResolvedValueOnce([{ outcome: "continuing" }])
    .mockResolvedValueOnce([{ outcome: "done" }]);
  await runBackgroundJob({ kind: "reset", subject: "" }, "t");
  expect(runSetupResetCleanupPass).toHaveBeenCalledTimes(3);
});

describe("a store's hourly sync", () => {
  const sync = () => runBackgroundJob({ kind: "sync", subject: "s" }, "t");
  beforeEach(() => {
    getStoreConnectionById.mockResolvedValue({ id: "s", status: "connected" });
    reconcileStore.mockReset().mockResolvedValue({ connectionId: "s" });
  });

  it("leaves the next one to the hour when it went well", async () => {
    await sync();
    expect(retryScheduledJobIn).not.toHaveBeenCalled();
  });

  it("is recorded on the store's own minute of the hour, so that its next one falls on it", async () => {
    recordScheduledJobAt.mockClear();
    const before = Date.now();
    await sync();
    const [name, at] = recordScheduledJobAt.mock.calls[0]!;
    expect(name).toBe("store-sync:s");
    expect(new Date(at).getUTCMinutes()).toBe(storeSyncMinute("s"));
    expect(Math.abs(at - before)).toBeLessThanOrEqual(30 * 60_000 + 5_000);
  });

  it.each([
    { failures: 1, minutes: 5 },
    { failures: 2, minutes: 15 },
  ])("is tried again in $minutes minutes after $failures failure(s) in a row", async ({ failures, minutes }) => {
    reconcileStore.mockRejectedValue(new Error("Shopify is down"));
    loadCatalogSyncState.mockResolvedValue({ failures });
    await expect(sync()).rejects.toThrow("Shopify is down");
    expect(retryScheduledJobIn).toHaveBeenCalledWith("store-sync:s", 3_600, minutes * 60);
  });

  it.each([{ state: { failures: 3 } }, { state: null }])("waits for its hour once it keeps failing, or when that is not known", async ({ state }) => {
    reconcileStore.mockRejectedValue(new Error("Shopify is down"));
    loadCatalogSyncState.mockResolvedValue(state);
    await expect(sync()).rejects.toThrow("Shopify is down");
    expect(retryScheduledJobIn).not.toHaveBeenCalled();
  });
});
