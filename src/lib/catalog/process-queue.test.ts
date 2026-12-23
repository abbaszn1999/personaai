import { beforeEach, describe, expect, it, vi } from "vitest";
import type { QueuedMessage } from "@/lib/db/catalog-queue";
import type { RawCatalogProduct } from "./sync-types";

process.env.NEXT_PUBLIC_SUPABASE_URL ??= "https://test.supabase.co";
process.env.SUPABASE_SECRET_KEY ??= "test-key";

const readCatalogMessages = vi.fn();
const readCatalogMessagesForConnection = vi.fn();
const ackCatalogMessages = vi.fn();
const archiveCatalogMessages = vi.fn();
const getCatalogQueueDepth = vi.fn();
const getCatalogQueueDepthForConnection = vi.fn();
const saveSourceHashes = vi.fn();
const addSyncRechecks = vi.fn();

vi.mock("@/lib/db/catalog-source-hashes", () => ({
  saveSourceHashes: (...args: unknown[]) => saveSourceHashes(...args),
}));

vi.mock("@/lib/db/catalog-sync-state", () => ({
  addSyncRechecks: (...args: unknown[]) => addSyncRechecks(...args),
}));

vi.mock("@/lib/db/catalog-queue", () => ({
  getCatalogQueueDepthForConnection: (...args: unknown[]) => getCatalogQueueDepthForConnection(...args),
  readCatalogMessages: (...args: unknown[]) => readCatalogMessages(...args),
  readCatalogMessagesForConnection: (...args: unknown[]) => readCatalogMessagesForConnection(...args),
  ackCatalogMessages: (...args: unknown[]) => ackCatalogMessages(...args),
  archiveCatalogMessages: (...args: unknown[]) => archiveCatalogMessages(...args),
  getCatalogQueueDepth: () => getCatalogQueueDepth(),
}));

const syncProductsToAcs = vi.fn();

vi.mock("@/lib/catalog/acs/sync", () => ({
  syncProductsToAcs: (...args: unknown[]) => syncProductsToAcs(...args),
}));

const deleteProduct = vi.fn();
vi.mock("@/lib/catalog/acs/client", () => ({
  deleteProduct: (...args: unknown[]) => deleteProduct(...args),
  listProducts: vi.fn(),
}));

const getStoreConnectionById = vi.fn();
const updateCatalogSyncState = vi.fn();
const listConnectionsBySyncStatus = vi.fn();

vi.mock("@/lib/db/store-connections", () => ({
  getStoreConnectionById: (...args: unknown[]) => getStoreConnectionById(...args),
  updateCatalogSyncState: (...args: unknown[]) => updateCatalogSyncState(...args),
  listConnectionsBySyncStatus: (...args: unknown[]) => listConnectionsBySyncStatus(...args),
}));

const getActiveSizingRun = vi.fn(
  async (connectionId: string): Promise<{ id: string; stage: string } | null> => {
    void connectionId;
    return null;
  },
);
const listActivePublishingSizingRuns = vi.fn(async () => [] as Array<{
  id: string;
  connectionId: string;
  stage: string;
  status: string;
}>);
const updateSizingRun = vi.fn(async (runId: string, patch: unknown) => {
  void runId;
  void patch;
  return null;
});
const retireStaleAcsProducts = vi.fn(async (connectionId: string, runId: string) => {
  void connectionId;
  void runId;
  return 0;
});
vi.mock("@/lib/catalog/acs/catalog-reads", () => ({
  retireStaleAcsProducts: (connectionId: string, runId: string) => retireStaleAcsProducts(connectionId, runId),
}));
const getAcsPublishStampId = vi.fn<(connectionId: string) => Promise<string | null>>(async () => "publish-run-1");
vi.mock("@/lib/db/sizing-runs", () => ({
  getAcsPublishStampId: (connectionId: string) => getAcsPublishStampId(connectionId),
  getActiveSizingRun: (connectionId: string) => getActiveSizingRun(connectionId),
  listActivePublishingSizingRuns: () => listActivePublishingSizingRuns(),
  updateSizingRun: (runId: string, patch: unknown) => updateSizingRun(runId, patch),
}));

const loadSizingResolutionContext = vi.fn();
vi.mock("@/lib/sizing/product-chart", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  loadSizingResolutionContext: (...args: unknown[]) => loadSizingResolutionContext(...args),
}));

const { drainCatalogQueue, mergeSourceCategories, settleFinishedRuns } = await import("./process-queue");

const CONNECTION_ID = "11111111-1111-1111-1111-111111111111";

const connection = {
  id: CONNECTION_ID,
  platform: "shopify",
  status: "connected",
  selectedCategoryIds: ["10"],
  categories: [{ id: "10", name: "Men", productCount: 5, parentId: null }],
  personaTaxonomyScope: {
    configured: true,
    enabledDeptIds: ["men"],
    enabledLeafKeys: ["men:top:shirt"],
    customLeaves: [],
    customCategories: [],
  },
  personaCategoryMap: {
    "10": { status: "mapped", departmentId: "men", categoryId: "top", subCategory: "shirt" },
  },
  catalogSyncTotal: 10,
  catalogSyncProgress: 0,
  catalogSyncStatus: "indexing",
};

function product(externalId: string): RawCatalogProduct {
  return {
    externalId,
    productGroupId: externalId,
    sku: externalId,
    title: "Relaxed Fit Linen Shirt",
    description: "Breathable linen.",
    brand: "Aria",
    rawCategories: ["Shirts"],
    sourceCategoryIds: ["10"],
    price: 68,
    currency: "USD",
    inStock: true,
    productUrl: "https://store.example.com/p",
    imageUrl: "https://cdn.example.com/p.webp",
    images: [],
    variantOptions: {},
    customFields: {},
    updatedAt: null,
    variants: [],
  };
}

function message(msgId: number, externalId: string, readCount = 1): QueuedMessage {
  return {
    msgId,
    readCount,
    body: { connectionId: CONNECTION_ID, product: product(externalId), sourceCategoryIds: ["10"] },
  } as unknown as QueuedMessage;
}

/** One batch of work, then an empty read so the drain loop terminates. */
function queueOnce(messages: QueuedMessage[]) {
  readCatalogMessages.mockResolvedValueOnce(messages).mockResolvedValue([]);
}

beforeEach(() => {
  vi.restoreAllMocks();
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});

  readCatalogMessages.mockReset();
  readCatalogMessagesForConnection.mockReset().mockResolvedValue([]);
  ackCatalogMessages.mockReset().mockResolvedValue(undefined);
  archiveCatalogMessages.mockReset().mockResolvedValue(undefined);
  getCatalogQueueDepth.mockReset().mockResolvedValue(0);
  getCatalogQueueDepthForConnection.mockReset().mockResolvedValue(0);
  saveSourceHashes.mockReset().mockResolvedValue(undefined);
  syncProductsToAcs.mockReset().mockResolvedValue(true);
  deleteProduct.mockReset().mockResolvedValue(true);
  getStoreConnectionById.mockReset().mockResolvedValue(connection);
  updateCatalogSyncState.mockReset().mockResolvedValue(true);
  listConnectionsBySyncStatus.mockReset().mockResolvedValue([]);
  getActiveSizingRun.mockReset().mockResolvedValue(null);
  listActivePublishingSizingRuns.mockReset().mockResolvedValue([]);
  updateSizingRun.mockReset().mockResolvedValue(null);
});

describe("drainCatalogQueue — Persona mapping boundary", () => {
  it("imports only the resolved Persona category path", async () => {
    queueOnce([message(1, "p-1")]);
    await drainCatalogQueue();

    const imported = syncProductsToAcs.mock.calls[0][0] as { categoryPaths: string[][] }[];
    expect(imported[0].categoryPaths).toEqual([["persona", "men", "top", "shirt"]]);
    expect(imported[0]).not.toHaveProperty("sourceCategoryIds");
  });

  it("acknowledges an unmapped product without importing or retrying it", async () => {
    getStoreConnectionById.mockResolvedValue({ ...connection, personaCategoryMap: {} });
    queueOnce([message(1, "p-1")]);

    const result = await drainCatalogQueue();

    expect(syncProductsToAcs).toHaveBeenCalledWith([]);
    expect(ackCatalogMessages).toHaveBeenCalledWith([1]);
    expect(result).toMatchObject({ indexed: 0, failed: 0 });
  });
});

describe("drainCatalogQueue — source hashes", () => {
  it("remembers what a confirmed import wrote, keyed by the product", async () => {
    queueOnce([message(1, "p-1")]);
    await drainCatalogQueue();

    expect(saveSourceHashes).toHaveBeenCalledOnce();
    const [connectionId, entries] = saveSourceHashes.mock.calls[0] as [string, Array<{ externalId: string; hash: string }>];
    expect(connectionId).toBe(CONNECTION_ID);
    expect(entries).toEqual([{ externalId: "p-1", hash: expect.stringMatching(/^[0-9a-f]{64}$/) }]);
  });

  it("retries a batch whose size charts could not be read instead of publishing it without them", async () => {
    getStoreConnectionById.mockResolvedValue({
      ...connection,
      sizingBrandMapping: { version: 1, aliases: {}, privateAliases: {}, observed: {} },
      storeSizeSettings: { default: "Alpha", overrides: {} },
    });
    loadSizingResolutionContext.mockRejectedValue(new Error("Could not read size charts: statement timeout"));
    queueOnce([message(1, "p-1")]);

    await drainCatalogQueue();

    expect(syncProductsToAcs).not.toHaveBeenCalled();
    expect(saveSourceHashes).not.toHaveBeenCalled();
    // Neither acknowledged nor retired: it stays on the queue and comes back after the visibility timeout.
    expect(ackCatalogMessages.mock.calls.flatMap((call) => call[0] as number[])).not.toContain(1);
    expect(archiveCatalogMessages.mock.calls.flatMap((call) => call[0] as number[])).not.toContain(1);
  });

  it("retries a batch whose publish id could not be read instead of writing it with none", async () => {
    getAcsPublishStampId.mockRejectedValueOnce(new Error("could not read the store's publish id: statement timeout"));
    queueOnce([message(1, "p-1")]);

    await drainCatalogQueue();

    expect(syncProductsToAcs).not.toHaveBeenCalled();
    expect(saveSourceHashes).not.toHaveBeenCalled();
    expect(ackCatalogMessages.mock.calls.flatMap((call) => call[0] as number[])).not.toContain(1);
    expect(archiveCatalogMessages.mock.calls.flatMap((call) => call[0] as number[])).not.toContain(1);
  });

  // Nothing of it changes in the store, so the sync would never hear of it again.
  it("has the next sync look again at a product whose write it gives up on", async () => {
    const order: string[] = [];
    addSyncRechecks.mockImplementation(async (products: unknown[]) => void (products.length > 0 && order.push("noted")));
    archiveCatalogMessages.mockImplementation(async (ids: number[]) => void (ids.length > 0 && order.push("given up")));
    syncProductsToAcs.mockResolvedValue(false);
    queueOnce([message(1, "tries-left", 2), message(2, "last-try", 4)]);

    await drainCatalogQueue();

    expect(addSyncRechecks.mock.calls.flatMap((call) => call[0] as unknown[])).toEqual([{ connectionId: CONNECTION_ID, externalId: "last-try" }]);
    expect(archiveCatalogMessages.mock.calls.flatMap((call) => call[0] as number[])).toEqual([2]);
    expect(order).toEqual(["noted", "given up"]);
  });

  it("remembers nothing when the import failed", async () => {
    syncProductsToAcs.mockResolvedValue(false);
    queueOnce([message(1, "p-1")]);
    await drainCatalogQueue();

    expect(saveSourceHashes).not.toHaveBeenCalled();
  });

  it("does not remember a product that was excluded for having no mapped path", async () => {
    getStoreConnectionById.mockResolvedValue({ ...connection, personaCategoryMap: {} });
    queueOnce([message(1, "p-1")]);
    await drainCatalogQueue();

    expect(saveSourceHashes).not.toHaveBeenCalled();
  });
});

describe("drainCatalogQueue — completion boundary", () => {
  it("keeps the catalog indexing at the numeric total until the queue is empty", async () => {
    getCatalogQueueDepth.mockResolvedValue(1);
    queueOnce(Array.from({ length: 10 }, (_, index) => message(index + 1, `p-${index + 1}`)));

    await drainCatalogQueue();

    expect(readCatalogMessages).toHaveBeenCalledWith(10, 900);
    expect(updateCatalogSyncState).toHaveBeenCalledWith(CONNECTION_ID, {
      progress: 10,
      status: "indexing",
    });
    expect(updateCatalogSyncState).not.toHaveBeenCalledWith(
      CONNECTION_ID,
      expect.objectContaining({ status: "ready" }),
    );
  });
});

describe("drainCatalogQueue — one store at a time", () => {
  it("takes only that store's products off the queue, and reports that store's work left", async () => {
    readCatalogMessagesForConnection.mockResolvedValueOnce([message(1, "p-1")]).mockResolvedValue([]);
    getCatalogQueueDepthForConnection.mockResolvedValue(7);
    getCatalogQueueDepth.mockResolvedValue(5_000);

    const result = await drainCatalogQueue(CONNECTION_ID);

    expect(readCatalogMessagesForConnection).toHaveBeenCalledWith(CONNECTION_ID, 10, 900);
    expect(readCatalogMessages).not.toHaveBeenCalled();
    expect(ackCatalogMessages).toHaveBeenCalledWith([1]);
    expect(result.remaining).toBe(7);
  });

  it("still reads the whole queue when no store is given", async () => {
    queueOnce([message(1, "p-1")]);
    await drainCatalogQueue();
    expect(readCatalogMessages).toHaveBeenCalled();
    expect(readCatalogMessagesForConnection).not.toHaveBeenCalled();
  });
});

describe("drainCatalogQueue — progress before the walk knows its total", () => {
  it("counts products written while the walk is still enqueueing", async () => {
    getStoreConnectionById.mockResolvedValue({ ...connection, catalogSyncTotal: 0, catalogSyncProgress: 40 });
    getCatalogQueueDepth.mockResolvedValue(1);
    queueOnce(Array.from({ length: 10 }, (_, index) => message(index + 1, `p-${index + 1}`)));

    await drainCatalogQueue();

    expect(updateCatalogSyncState).toHaveBeenCalledWith(CONNECTION_ID, { progress: 50, status: "indexing" });
  });
});

describe("drainCatalogQueue — disconnect races", () => {
  it("does not import a batch when the connection is removed during preparation", async () => {
    getStoreConnectionById
      .mockResolvedValueOnce(connection)
      .mockResolvedValueOnce(null);
    queueOnce([message(1, "p-1")]);

    const result = await drainCatalogQueue();

    expect(syncProductsToAcs).not.toHaveBeenCalled();
    expect(ackCatalogMessages).toHaveBeenCalledWith([1]);
    expect(result).toMatchObject({ indexed: 0, orphaned: 1 });
  });

  it("removes products imported in the final disconnect race window", async () => {
    getStoreConnectionById
      .mockResolvedValueOnce(connection)
      .mockResolvedValueOnce(connection)
      .mockResolvedValueOnce(null);
    queueOnce([message(1, "p-1")]);

    const result = await drainCatalogQueue();

    expect(syncProductsToAcs).toHaveBeenCalledOnce();
    expect(deleteProduct).toHaveBeenCalledWith(`${CONNECTION_ID}_p-1`);
    expect(result).toMatchObject({ indexed: 0, orphaned: 1 });
  });
});

describe("drainCatalogQueue — Start from scratch", () => {
  const resetting = {
    ...connection,
    setupReset: { status: "running", startedAt: new Date().toISOString(), leaseUntil: null },
  };

  it("drops a batch claimed before the reset purged the queue", async () => {
    getStoreConnectionById.mockResolvedValue(resetting);
    queueOnce([message(1, "p-1")]);

    const result = await drainCatalogQueue();

    expect(syncProductsToAcs).not.toHaveBeenCalled();
    expect(result).toMatchObject({ indexed: 0, orphaned: 1 });
  });

  it("drops a prepared batch when the reset starts before it is written", async () => {
    getStoreConnectionById.mockResolvedValueOnce(connection).mockResolvedValueOnce(resetting);
    queueOnce([message(1, "p-1")]);

    const result = await drainCatalogQueue();

    expect(syncProductsToAcs).not.toHaveBeenCalled();
    expect(result).toMatchObject({ indexed: 0, orphaned: 1 });
  });
});

describe("mergeSourceCategories", () => {
  it("keeps categories from both sides without duplicating", () => {
    expect(mergeSourceCategories(["10", "20"], ["20", "30"]).sort()).toEqual(["10", "20", "30"]);
  });
});

/**
 * A run used to end only by its counter reaching its total, so anything that left the count short
 * — a retired product, an orphaned message, two batches racing on the same increment — stranded it
 * in `indexing` permanently. That state is not cosmetic: a catalog is searchable only at `ready`.
 */
describe("settleFinishedRuns", () => {
  function stranded(patch: Record<string, unknown> = {}) {
    return { ...connection, catalogSyncProgress: 5967, catalogSyncTotal: 6026, ...patch };
  }

  it("finishes a run the queue has no work left for, short count and all", async () => {
    listConnectionsBySyncStatus.mockResolvedValue([stranded()]);
    getCatalogQueueDepthForConnection.mockResolvedValue(0);

    await expect(settleFinishedRuns()).resolves.toBe(1);
    expect(updateCatalogSyncState).toHaveBeenCalledWith(CONNECTION_ID, { status: "ready" });
  });

  it("persists Stage 5 completion only after its sizing publish settles successfully", async () => {
    listConnectionsBySyncStatus.mockResolvedValue([stranded()]);
    listActivePublishingSizingRuns.mockResolvedValue([{
      id: "run-1",
      connectionId: CONNECTION_ID,
      stage: "publish",
      status: "running",
    }]);

    await settleFinishedRuns();

    expect(updateSizingRun).toHaveBeenCalledWith("run-1", expect.objectContaining({
      status: "complete",
      phaseDone: 5967,
      phaseTotal: 6026,
      publishedAt: expect.any(String),
      error: null,
    }));
    expect(retireStaleAcsProducts).toHaveBeenCalledWith(CONNECTION_ID, "run-1");
  });

  it("recovers a publish run stranded after its catalog was already marked ready", async () => {
    listConnectionsBySyncStatus.mockResolvedValue([]);
    listActivePublishingSizingRuns.mockResolvedValue([{
      id: "run-1",
      connectionId: CONNECTION_ID,
      stage: "publish",
      status: "running",
    }]);
    getStoreConnectionById.mockResolvedValue(stranded({
      catalogSyncStatus: "ready",
      catalogSyncProgress: 6026,
    }));

    await expect(settleFinishedRuns()).resolves.toBe(1);
    expect(updateCatalogSyncState).not.toHaveBeenCalled();
    expect(updateSizingRun).toHaveBeenCalledWith("run-1", expect.objectContaining({
      status: "complete",
      publishedAt: expect.any(String),
    }));
  });

  it("does not complete a pending republish from the previous catalog's ready state", async () => {
    listConnectionsBySyncStatus.mockResolvedValue([]);
    listActivePublishingSizingRuns.mockResolvedValue([{
      id: "run-1",
      connectionId: CONNECTION_ID,
      stage: "publish",
      status: "pending",
    }]);
    getStoreConnectionById.mockResolvedValue(stranded({
      catalogSyncStatus: "ready",
      catalogSyncProgress: 6026,
    }));

    await expect(settleFinishedRuns()).resolves.toBe(0);
    expect(getStoreConnectionById).not.toHaveBeenCalled();
    expect(updateSizingRun).not.toHaveBeenCalled();
  });

  it("leaves the count alone, so the shortfall stays visible", async () => {
    listConnectionsBySyncStatus.mockResolvedValue([stranded()]);

    await settleFinishedRuns();

    // Rounding progress up to the total would report 59 products as searchable that aren't.
    expect(updateCatalogSyncState).not.toHaveBeenCalledWith(CONNECTION_ID, expect.objectContaining({ progress: 6026 }));
  });

  it("calls a run that indexed nothing a failure, not a small success", async () => {
    listConnectionsBySyncStatus.mockResolvedValue([stranded({ catalogSyncProgress: 0 })]);

    await settleFinishedRuns();

    expect(updateCatalogSyncState).toHaveBeenCalledWith(CONNECTION_ID, { status: "error" });
  });

  it("waits while the store's own queue still holds work", async () => {
    listConnectionsBySyncStatus.mockResolvedValue([stranded()]);
    getCatalogQueueDepthForConnection.mockResolvedValue(41);

    await expect(settleFinishedRuns()).resolves.toBe(0);
    expect(updateCatalogSyncState).not.toHaveBeenCalled();
  });

  it("does not conclude a run whose queue depth cannot be read", async () => {
    listConnectionsBySyncStatus.mockResolvedValue([stranded()]);
    getCatalogQueueDepthForConnection.mockResolvedValue(null);

    await expect(settleFinishedRuns()).resolves.toBe(0);
    expect(updateCatalogSyncState).not.toHaveBeenCalled();
  });

  it("settles a store whose own work is done while another store's backlog is still queued", async () => {
    const other = { ...stranded(), id: "22222222-2222-2222-2222-222222222222" };
    listConnectionsBySyncStatus.mockResolvedValue([stranded(), other]);
    getCatalogQueueDepth.mockResolvedValue(5000);
    getCatalogQueueDepthForConnection.mockImplementation(async (id: string) => (id === other.id ? 5000 : 0));

    await expect(settleFinishedRuns()).resolves.toBe(1);
    expect(updateCatalogSyncState).toHaveBeenCalledWith(CONNECTION_ID, { status: "ready" });
    expect(updateCatalogSyncState).not.toHaveBeenCalledWith(other.id, expect.anything());
  });

  it("does not conclude a walk that hasn't enqueued yet", async () => {
    // `indexing` is claimed before the walk starts and the total recorded only once it ends, so
    // an empty queue here means the work is still coming, not that it is done.
    listConnectionsBySyncStatus.mockResolvedValue([stranded({ catalogSyncTotal: 0, catalogSyncProgress: 0 })]);

    await expect(settleFinishedRuns()).resolves.toBe(0);
    expect(updateCatalogSyncState).not.toHaveBeenCalled();
    // Cheap enough to skip the depth read entirely when nothing could be concluded anyway.
    expect(getCatalogQueueDepthForConnection).not.toHaveBeenCalled();
  });

  it("leaves the run open when the status write fails, so the next pass retries", async () => {
    listConnectionsBySyncStatus.mockResolvedValue([stranded()]);
    updateCatalogSyncState.mockResolvedValue(false);

    await expect(settleFinishedRuns()).resolves.toBe(0);
  });

  it("runs at the end of a drain that emptied the queue", async () => {
    listConnectionsBySyncStatus.mockResolvedValue([stranded()]);
    queueOnce([]);

    await drainCatalogQueue();

    expect(updateCatalogSyncState).toHaveBeenCalledWith(CONNECTION_ID, { status: "ready" });
  });
});

describe("drainCatalogQueue — parallel lanes", () => {
  it("drains several batches at once", async () => {
    let inFlight = 0;
    let peak = 0;
    syncProductsToAcs.mockImplementation(async () => {
      inFlight += 1;
      peak = Math.max(peak, inFlight);
      await new Promise((resolve) => setTimeout(resolve, 5));
      inFlight -= 1;
      return true;
    });
    readCatalogMessages
      .mockResolvedValueOnce([message(1, "p-1")])
      .mockResolvedValueOnce([message(2, "p-2")])
      .mockResolvedValueOnce([message(3, "p-3")])
      .mockResolvedValue([]);

    const result = await drainCatalogQueue();

    expect(peak).toBe(3);
    expect(result).toMatchObject({ claimed: 3, indexed: 3 });
  });

  it("keeps every lane's progress when lanes finish batches for one store together", async () => {
    // The row as stored: each write lands on it and each read sees the last write.
    let stored = { ...connection, catalogSyncProgress: 0 };
    getStoreConnectionById.mockImplementation(async () => stored);
    updateCatalogSyncState.mockImplementation(async (_id: string, patch: { progress?: number }) => {
      if (patch.progress !== undefined) stored = { ...stored, catalogSyncProgress: patch.progress };
      return true;
    });
    readCatalogMessages
      .mockResolvedValueOnce([message(1, "p-1"), message(2, "p-2")])
      .mockResolvedValueOnce([message(3, "p-3"), message(4, "p-4"), message(5, "p-5")])
      .mockResolvedValue([]);

    await drainCatalogQueue();

    // Each lane adding its count to the value it read at the start of its batch would end at 3.
    expect(stored.catalogSyncProgress).toBe(5);
  });
});
