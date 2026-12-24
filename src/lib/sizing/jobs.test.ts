import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({
  getStoreConnectionById: vi.fn(),
  updateCatalogSyncState: vi.fn(),
  claimSizingRun: vi.fn(),
  failSizingRun: vi.fn(),
  updateSizingRun: vi.fn(),
}));
const startCatalogBackfill = vi.hoisted(() => vi.fn());
const runDeltaPublish = vi.hoisted(() => vi.fn());
const awaitingOwnProject = vi.hoisted(() => vi.fn<(connectionId: string) => Promise<boolean>>(async () => false));

vi.mock("@/lib/db/store-connections", () => ({
  getStoreConnectionById: db.getStoreConnectionById,
  updateCatalogSyncState: db.updateCatalogSyncState,
}));
vi.mock("@/lib/db/sizing-runs", () => ({
  claimSizingRun: db.claimSizingRun,
  failSizingRun: db.failSizingRun,
  listActionableSizingRuns: vi.fn(),
  updateSizingRun: db.updateSizingRun,
}));
vi.mock("@/lib/db/sizing-product-records", () => ({ getSizingProductSnapshotHealth: vi.fn(), listSizingProductRecordsPage: vi.fn() }));
vi.mock("@/lib/catalog/enqueue-sync", () => ({ startCatalogBackfill }));
vi.mock("@/lib/catalog/acs/routing", () => ({ awaitingOwnProject: (id: string) => awaitingOwnProject(id) }));
vi.mock("@/lib/sync/delta-publish", () => ({ runDeltaPublish }));
vi.mock("@/lib/sync/delta-scan", () => ({ runDeltaScan: vi.fn() }));
vi.mock("@/lib/db/catalog-queue", () => ({ getCatalogQueueDepthForConnection: vi.fn(async () => 0) }));
vi.mock("@/lib/db/sizing-coverage", () => ({ listSizingCoverage: vi.fn() }));
vi.mock("./classify", () => ({ runBrandClassification: vi.fn() }));
vi.mock("./scan", () => ({ runSizingScan: vi.fn() }));
vi.mock("./product-chart", () => ({ loadSizingResolutionContext: vi.fn(), resolveProductChart: vi.fn() }));

const { claimAndAdvanceSizingRun } = await import("./jobs");

const STORE = "11111111-1111-1111-1111-111111111111";

function publishRun(kind: "setup" | "delta") {
  return { id: "run-1", connectionId: STORE, stage: "publish", status: "running", kind };
}

beforeEach(() => {
  vi.clearAllMocks();
  db.getStoreConnectionById.mockResolvedValue({ id: STORE });
  db.updateSizingRun.mockResolvedValue(undefined);
  startCatalogBackfill.mockResolvedValue({ enqueued: 0 });
  awaitingOwnProject.mockReset().mockResolvedValue(false);
});

describe("a sizing run's publish", () => {
  it.each(["setup", "delta"] as const)(
    "is handed back unstarted (%s) while the store still waits for its own Google project",
    async (kind) => {
      db.claimSizingRun.mockResolvedValue(publishRun(kind));
      awaitingOwnProject.mockResolvedValue(true);

      const result = await claimAndAdvanceSizingRun({ id: "run-1", connectionId: STORE, stage: "publish" });

      expect(result.outcome).toBe("skipped");
      expect(db.updateSizingRun).toHaveBeenCalledWith("run-1", { status: "pending" });
      // Nothing published, and the run is not marked done with nothing in it.
      expect(startCatalogBackfill).not.toHaveBeenCalled();
      expect(runDeltaPublish).not.toHaveBeenCalled();
      expect(db.updateCatalogSyncState).not.toHaveBeenCalled();
      expect(db.updateSizingRun).not.toHaveBeenCalledWith("run-1", expect.objectContaining({ status: "complete" }));
    },
  );

  it("publishes as before once the store has a project", async () => {
    db.claimSizingRun.mockResolvedValue(publishRun("setup"));

    await claimAndAdvanceSizingRun({ id: "run-1", connectionId: STORE, stage: "publish" });

    expect(awaitingOwnProject).toHaveBeenCalledWith(STORE);
    expect(startCatalogBackfill).toHaveBeenCalledWith({ id: STORE });
  });
});
