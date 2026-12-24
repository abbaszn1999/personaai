import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const getCatalogQueueDepth = vi.fn(async () => 0);
const listWaitingQueueConnections = vi.fn<() => Promise<Array<{ connectionId: string; waiting: number }> | null>>(async () => []);
const hasRunsToSettle = vi.fn(async () => false);
const listUnclaimedSetupResets = vi.fn(async () => [] as string[]);
const collectWaitingSizingRuns = vi.fn(async () => [] as Array<{ id: string; stage?: string; connectionId?: string }>);
const awaitingOwnProject = vi.fn<(connectionId: string) => Promise<boolean>>(async () => false);
const listColumns = vi.fn(async () => [] as Array<{ id: string }>);
const listPending = vi.fn(async () => [] as Array<{ id: string }>);
const listSyncableStoreIds = vi.fn(async () => [] as string[]);
const lastScheduledClaims = vi.fn<(prefix: string) => Promise<Map<string, number> | null>>(async () => new Map());
const mirrorRepairDue = vi.fn(async () => false);
const listBackgroundJobs = vi.fn<() => Promise<Array<{ key: string; kind: string; lane: string; state: string }> | null>>(async () => []);
const claimBackgroundJob = vi.fn<(input: Record<string, unknown>) => Promise<boolean>>(async () => true);
const finishBackgroundJob = vi.fn<(key: string, token: string, cooldown?: number) => Promise<void>>(async () => undefined);
const startTaskRun = vi.fn<(...args: unknown[]) => Promise<void>>(async () => undefined);

vi.mock("@/lib/catalog/process-queue", () => ({ hasRunsToSettle: () => hasRunsToSettle() }));
vi.mock("@/lib/catalog/acs/mirror-repair", () => ({ mirrorRepairDue: () => mirrorRepairDue() }));
vi.mock("@/lib/db/catalog-queue", () => ({
  getCatalogQueueDepth: () => getCatalogQueueDepth(),
  listWaitingQueueConnections: () => listWaitingQueueConnections(),
}));
vi.mock("@/lib/db/scheduled-jobs", () => ({ lastScheduledClaims: (prefix: string) => lastScheduledClaims(prefix) }));
vi.mock("@/lib/db/setup-reset", () => ({ listUnclaimedSetupResets: () => listUnclaimedSetupResets() }));
vi.mock("@/lib/db/store-connections", () => ({
  listConnectionsByCmsColumnDiscoveryStatus: () => listColumns(),
  listConnectionsBySyncStatus: () => listPending(),
  listSyncableStoreIds: () => listSyncableStoreIds(),
}));
vi.mock("@/lib/sizing/jobs", () => ({ collectWaitingSizingRuns: () => collectWaitingSizingRuns() }));
vi.mock("@/lib/catalog/acs/routing", () => ({ awaitingOwnProject: (id: string) => awaitingOwnProject(id) }));
vi.mock("@/lib/db/background-jobs", () => ({
  listBackgroundJobs: () => listBackgroundJobs(),
  claimBackgroundJob: (input: Record<string, unknown>) => claimBackgroundJob(input),
  finishBackgroundJob: (key: string, token: string, cooldown?: number) => finishBackgroundJob(key, token, cooldown),
}));
vi.mock("./render-api", () => ({ startTaskRun: (...args: unknown[]) => startTaskRun(...args) }));

const { dispatchBackgroundJobs, resetDispatchForTests } = await import("./dispatch");

const target = { baseUrl: "http://render.test", apiKey: "k", workflow: "persona-jobs" };
const started = () => startTaskRun.mock.calls.map(([, task, input]) => `${task}:${(input as string[])[0]}`);
const HOUR = 3_600_000;

beforeEach(() => {
  vi.clearAllMocks();
  vi.useRealTimers();
  resetDispatchForTests();
  getCatalogQueueDepth.mockResolvedValue(0);
  hasRunsToSettle.mockResolvedValue(false);
  listUnclaimedSetupResets.mockResolvedValue([]);
  collectWaitingSizingRuns.mockResolvedValue([]);
  awaitingOwnProject.mockResolvedValue(false);
  listColumns.mockResolvedValue([]);
  listPending.mockResolvedValue([]);
  listSyncableStoreIds.mockResolvedValue([]);
  // Nothing hourly is due unless a test says so.
  lastScheduledClaims.mockImplementation(async (prefix) => new Map([[prefix, Date.now()]]));
  mirrorRepairDue.mockResolvedValue(false);
  listBackgroundJobs.mockResolvedValue([]);
  claimBackgroundJob.mockResolvedValue(true);
  startTaskRun.mockResolvedValue(undefined);
});

describe("dispatchBackgroundJobs", () => {
  it("starts nothing, and does not even look at the leases, when nothing is due", async () => {
    await expect(dispatchBackgroundJobs(target)).resolves.toBe(0);
    expect(listBackgroundJobs).not.toHaveBeenCalled();
    expect(startTaskRun).not.toHaveBeenCalled();
  });

  it("gives each waiting merchant a machine of their own, up to the limit", async () => {
    collectWaitingSizingRuns.mockResolvedValue([{ id: "a" }, { id: "b" }, { id: "c" }, { id: "d" }]);
    await dispatchBackgroundJobs(target);
    expect(started()).toEqual(["store-setup:a", "store-setup:b", "store-setup:c"]);
  });

  it("starts no publish for a store still waiting for its own Google project, and starts it once it has one", async () => {
    collectWaitingSizingRuns.mockResolvedValue([
      { id: "scan", stage: "assign", connectionId: "new-store" },
      { id: "first-publish", stage: "publish", connectionId: "new-store" },
    ]);
    listPending.mockResolvedValue([{ id: "new-store" }]);
    awaitingOwnProject.mockImplementation(async (id) => id === "new-store");

    await dispatchBackgroundJobs(target);
    // Only what needs no Google project goes ahead.
    expect(started()).toEqual(["store-setup:scan"]);

    startTaskRun.mockClear();
    resetDispatchForTests();
    collectWaitingSizingRuns.mockResolvedValue([{ id: "first-publish", stage: "publish", connectionId: "new-store" }]);
    awaitingOwnProject.mockResolvedValue(false);
    await dispatchBackgroundJobs(target);
    expect(started()).toEqual(["store-setup:first-publish", "store-backfill:new-store"]);
  });

  it("starts the job when it cannot tell whether a store is waiting for its project: the job checks again", async () => {
    listPending.mockResolvedValue([{ id: "store" }]);
    awaitingOwnProject.mockRejectedValue(new Error("database down"));
    await dispatchBackgroundJobs(target);
    expect(started()).toEqual(["store-backfill:store"]);
  });

  it("hands the run the same token it claimed with", async () => {
    collectWaitingSizingRuns.mockResolvedValue([{ id: "a" }]);
    await dispatchBackgroundJobs(target);
    const token = claimBackgroundJob.mock.calls[0][0].token;
    expect(startTaskRun).toHaveBeenCalledWith(target, "store-setup", ["a", token], token);
  });

  it("runs one publish job however many stores are publishing", async () => {
    getCatalogQueueDepth.mockResolvedValue(5_000);
    await dispatchBackgroundJobs(target);
    expect(started()).toEqual(["publish-queue:"]);

    listBackgroundJobs.mockResolvedValue([{ key: "publish", kind: "publish", lane: "publish", state: "active" }]);
    await dispatchBackgroundJobs(target);
    expect(startTaskRun).toHaveBeenCalledTimes(1);
  });

  it("starts the publish job to conclude a run whose queue is already empty", async () => {
    hasRunsToSettle.mockResolvedValue(true);
    await dispatchBackgroundJobs(target);
    expect(started()).toEqual(["publish-queue:"]);
  });

  describe("once stores have Google projects of their own", () => {
    const savedFolder = process.env.ACS_STORES_FOLDER_ID;
    beforeEach(() => {
      process.env.ACS_STORES_FOLDER_ID = "123";
      listWaitingQueueConnections.mockResolvedValue([]);
    });
    afterEach(() => {
      if (savedFolder === undefined) delete process.env.ACS_STORES_FOLDER_ID;
      else process.env.ACS_STORES_FOLDER_ID = savedFolder;
    });

    it("gives every store with products waiting a publish job of its own, the most waiting first, up to four", async () => {
      getCatalogQueueDepth.mockResolvedValue(9_000);
      listWaitingQueueConnections.mockResolvedValue([
        { connectionId: "small", waiting: 10 },
        { connectionId: "big", waiting: 5_000 },
        { connectionId: "mid", waiting: 900 },
        { connectionId: "tiny", waiting: 2 },
        { connectionId: "fifth", waiting: 1 },
      ]);
      await dispatchBackgroundJobs(target);
      expect(started()).toEqual(["publish-queue:big", "publish-queue:mid", "publish-queue:small", "publish-queue:tiny"]);
    });

    it("never starts a second job for a store whose publish is already running", async () => {
      getCatalogQueueDepth.mockResolvedValue(100);
      listWaitingQueueConnections.mockResolvedValue([{ connectionId: "big", waiting: 100 }]);
      listBackgroundJobs.mockResolvedValue([{ key: "publish:big", kind: "publish", lane: "publish", state: "active" }]);
      await dispatchBackgroundJobs(target);
      expect(startTaskRun).not.toHaveBeenCalled();
    });

    it("falls back to the one job for every store when the waiting stores cannot be listed", async () => {
      getCatalogQueueDepth.mockResolvedValue(100);
      listWaitingQueueConnections.mockResolvedValue(null);
      await dispatchBackgroundJobs(target);
      expect(started()).toEqual(["publish-queue:"]);
    });

    it("runs the stock keeper every ten minutes once the provisioner is set up", async () => {
      process.env.ACS_PROVISIONER_CLIENT_EMAIL = "p@control.iam.gserviceaccount.com";
      process.env.ACS_PROVISIONER_PRIVATE_KEY = "key";
      process.env.ACS_BILLING_ACCOUNT_ID = "B";
      lastScheduledClaims.mockImplementation(async (prefix) =>
        new Map([[prefix, prefix === "acs-stock" ? Date.now() - 11 * 60_000 : Date.now()]]),
      );
      await dispatchBackgroundJobs(target);
      expect(started()).toEqual(["acs-stock:"]);
      delete process.env.ACS_PROVISIONER_CLIENT_EMAIL;
      delete process.env.ACS_PROVISIONER_PRIVATE_KEY;
      delete process.env.ACS_BILLING_ACCOUNT_ID;
    });

    it("still concludes runs whose queue is empty with the job for every store", async () => {
      hasRunsToSettle.mockResolvedValue(true);
      await dispatchBackgroundJobs(target);
      expect(started()).toEqual(["publish-queue:"]);
      expect(listWaitingQueueConnections).not.toHaveBeenCalled();
    });
  });

  it("keeps a place free for a merchant while every store's hourly sync is due", async () => {
    listSyncableStoreIds.mockResolvedValue(["s1", "s2", "s3", "s4"]);
    await dispatchBackgroundJobs(target);
    expect(started()).toEqual(["store-sync:s1", "store-sync:s2"]);
  });

  it("syncs the store that has waited longest first, and leaves recent ones alone", async () => {
    const now = Date.now();
    listSyncableStoreIds.mockResolvedValue(["recent", "old", "oldest"]);
    lastScheduledClaims.mockImplementation(async (prefix) =>
      prefix === "store-sync:"
        ? new Map([["store-sync:recent", now - HOUR / 2], ["store-sync:old", now - 2 * HOUR], ["store-sync:oldest", now - 3 * HOUR]])
        : new Map([[prefix, now]]),
    );
    await dispatchBackgroundJobs(target);
    expect(started()).toEqual(["store-sync:oldest", "store-sync:old"]);
  });

  it("takes nothing for overdue when the schedule cannot be read", async () => {
    listSyncableStoreIds.mockResolvedValue(["s1"]);
    lastScheduledClaims.mockResolvedValue(null);
    await expect(dispatchBackgroundJobs(target)).resolves.toBe(0);
  });

  it("looks at the clock-driven work once a minute, not on every tick", async () => {
    await dispatchBackgroundJobs(target);
    await dispatchBackgroundJobs(target);
    expect(listSyncableStoreIds).toHaveBeenCalledTimes(1);
    expect(getCatalogQueueDepth).toHaveBeenCalledTimes(2);
  });

  it("starts nothing when the leases cannot be read", async () => {
    getCatalogQueueDepth.mockResolvedValue(5);
    listBackgroundJobs.mockResolvedValue(null);
    await expect(dispatchBackgroundJobs(target)).resolves.toBe(0);
    expect(claimBackgroundJob).not.toHaveBeenCalled();
  });

  it("leaves a job another server claimed first to that server", async () => {
    getCatalogQueueDepth.mockResolvedValue(5);
    claimBackgroundJob.mockResolvedValue(false);
    await expect(dispatchBackgroundJobs(target)).resolves.toBe(0);
    expect(startTaskRun).not.toHaveBeenCalled();
  });

  it("does not restart a job that has just failed, but lets others have its place", async () => {
    collectWaitingSizingRuns.mockResolvedValue([{ id: "bad" }, { id: "b" }, { id: "c" }, { id: "d" }]);
    listBackgroundJobs.mockResolvedValue([{ key: "setup:bad", kind: "setup", lane: "stores", state: "cooldown" }]);
    await dispatchBackgroundJobs(target);
    expect(started()).toEqual(["store-setup:b", "store-setup:c", "store-setup:d"]);
  });

  it("gives the claim back and pauses when Render refuses, then tries again", async () => {
    vi.useFakeTimers();
    const errors = vi.spyOn(console, "error").mockImplementation(() => undefined);
    collectWaitingSizingRuns.mockResolvedValue([{ id: "a" }, { id: "b" }]);
    startTaskRun.mockRejectedValueOnce(new Error("Render answered 500"));

    await expect(dispatchBackgroundJobs(target)).resolves.toBe(0);
    expect(finishBackgroundJob).toHaveBeenCalledWith("setup:a", claimBackgroundJob.mock.calls[0][0].token, undefined);
    await dispatchBackgroundJobs(target);
    expect(startTaskRun).toHaveBeenCalledTimes(1);

    vi.advanceTimersByTime(30_001);
    await expect(dispatchBackgroundJobs(target)).resolves.toBe(2);
    errors.mockRestore();
  });
});
