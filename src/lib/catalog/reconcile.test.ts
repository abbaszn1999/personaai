import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { CatalogSyncState } from "@/lib/db/catalog-sync-state";
import type { StoreConnectionRow } from "@/lib/db/store-connections";
import type { ChangedCheckOptions } from "./changed-products";
import type { EnqueueOptions, FoundInSlice } from "./enqueue-sync";
import type { SyncComparison } from "./sync-comparison";

/** How a store is read and what is remembered of it. That both ways of reading give the same result is
 *  `sync-equivalence.test.ts`. */
const NOW = Date.parse("2026-12-17T15:00:00.000Z");
const ago = (hours: number) => new Date(NOW - hours * 3_600_000).toISOString();

const loadCatalogSyncState = vi.fn<() => Promise<CatalogSyncState | null>>();
const saveCatalogSyncState = vi.fn<(id: string, patch: Partial<CatalogSyncState>) => Promise<void>>(async () => undefined);
const listSyncRechecks = vi.fn<() => Promise<string[]>>(async () => []);
const clearSyncRechecks = vi.fn<(id: string, ids: string[]) => Promise<void>>(async () => undefined);
const updateCatalogSyncState = vi.fn<(id: string, patch: unknown) => Promise<boolean>>(async () => true);
const enqueueCatalogMessages = vi.fn<(messages: unknown[]) => Promise<number>>(async (messages) => messages.length);
const enqueueCatalogSync = vi.fn<(connection: unknown, options: EnqueueOptions) => Promise<{ enqueued: number; unchanged: number }>>();
const checkChangedProducts = vi.fn<(connection: unknown, since: string, options: ChangedCheckOptions) => Promise<unknown>>();
const readCategoriesKey = vi.fn<() => Promise<string>>(async () => "categories-1");

vi.mock("@/lib/db/catalog-sync-state", () => ({
  loadCatalogSyncState: () => loadCatalogSyncState(),
  saveCatalogSyncState: (id: string, patch: Partial<CatalogSyncState>) => saveCatalogSyncState(id, patch),
  listSyncRechecks: () => listSyncRechecks(),
  clearSyncRechecks: (id: string, ids: string[]) => clearSyncRechecks(id, ids),
}));
vi.mock("@/lib/db/catalog-queue", () => ({ enqueueCatalogMessages: (messages: unknown[]) => enqueueCatalogMessages(messages) }));
const getPublishInProgress = vi.fn<() => Promise<{ id: string; updatedAt: string } | null>>(async () => null);
const getAcsPublishStampId = vi.fn<() => Promise<string | null>>(async () => "publish-1");
vi.mock("@/lib/db/sizing-runs", () => ({
  getAcsPublishStampId: () => getAcsPublishStampId(),
  getPublishInProgress: () => getPublishInProgress(),
}));
vi.mock("@/lib/db/store-connections", () => ({
  updateCatalogSyncState: (id: string, patch: unknown) => updateCatalogSyncState(id, patch),
  listConnectedStores: async () => [],
}));
vi.mock("@/lib/db/session-usage", () => ({ findBillingGaps: vi.fn() }));
vi.mock("./path-config/rebuild", () => ({ rebuildStalePathConfigs: vi.fn() }));
const retireGoneProducts = vi.fn<(connection: unknown, walkedIds: ReadonlySet<string>) => Promise<number>>(async () => 0);
vi.mock("./retire-gone", () => ({
  retireGoneProducts: (connection: unknown, walkedIds: ReadonlySet<string>) => retireGoneProducts(connection, walkedIds),
}));
vi.mock("./enqueue-sync", () => ({ enqueueCatalogSync: (connection: unknown, options: EnqueueOptions) => enqueueCatalogSync(connection, options) }));
vi.mock("./changed-products", () => ({
  checkChangedProducts: (connection: unknown, since: string, options: ChangedCheckOptions) => checkChangedProducts(connection, since, options),
  readCategoriesKey: () => readCategoriesKey(),
  readStillOnSale: async () => [],
}));

const { reconcileStore } = await import("./reconcile");

const store = { id: "s", catalogSyncStatus: "ready", catalogSyncTotal: 100, selectedCategoryIds: ["1"], categories: [] } as unknown as StoreConnectionRow;

function found(...ids: string[]): FoundInSlice {
  return {
    changed: ids.map((externalId) => ({
      message: { connectionId: "s", product: { externalId, title: externalId, updatedAt: ago(5) }, sourceCategoryIds: ["1"] },
      hash: `hash-${externalId}`,
      writtenBefore: true,
    })) as unknown as FoundInSlice["changed"],
    fresh: [],
  };
}

let settingsKey = "";
async function state(overrides: Partial<CatalogSyncState> = {}): Promise<CatalogSyncState> {
  return {
    mode: "quick", checkedAt: ago(1), fullReadAt: ago(5), settingsKey, categoriesKey: "categories-1", failures: 0, comparison: null,
    ...overrides,
  };
}
const saved = () => Object.assign({}, ...saveCatalogSyncState.mock.calls.map(([, patch]) => patch)) as Partial<CatalogSyncState>;
/** Notes as kept before `readAll` was counted, unless it is given. */
function notes(overrides: Partial<SyncComparison>): SyncComparison {
  return {
    firstRoundAt: ago(9), lastRoundAt: ago(1), rounds: 1, quickFailed: 0, changed: 0, found: 0, later: 0, missed: 0, extra: 0,
    different: 0, quickMs: 0, fullMs: 0, examples: [], awaiting: [], ...overrides,
  };
}

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ["Date"], now: NOW });
  vi.spyOn(console, "log").mockImplementation(() => {});
  vi.spyOn(console, "warn").mockImplementation(() => {});
  enqueueCatalogSync.mockImplementation(async (_connection, options) => {
    options.onFound?.(found("a", "b"));
    return { enqueued: 2, unchanged: 98 };
  });
  checkChangedProducts.mockImplementation(async (_connection, _since, options) => {
    await options.onFound(found("a"));
    return { listed: new Set(["a", "x"]), rechecked: ["r"], unchanged: 0 };
  });
  readCategoriesKey.mockResolvedValue("categories-1");
  getPublishInProgress.mockResolvedValue(null);
  getAcsPublishStampId.mockResolvedValue("publish-1");
  loadCatalogSyncState.mockResolvedValue(null);
  await reconcileStore(store);
  settingsKey = saved().settingsKey!;
  vi.clearAllMocks();
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("products the store no longer has", () => {
  it("are retired on a read of everything, and counted in what the hour did", async () => {
    enqueueCatalogSync.mockImplementation(async (_connection, options) => {
      await options.onWalked?.(new Set(["a", "b"]));
      return { enqueued: 0, unchanged: 2 };
    });
    retireGoneProducts.mockResolvedValue(3);
    loadCatalogSyncState.mockResolvedValue(await state({ mode: "full" }));

    expect(await reconcileStore(store)).toMatchObject({ read: "everything", retired: 3 });
    expect(retireGoneProducts).toHaveBeenCalledWith(store, new Set(["a", "b"]));
  });

  it("are left alone when only the changes are read", async () => {
    loadCatalogSyncState.mockResolvedValue(await state());

    expect(await reconcileStore(store)).toMatchObject({ read: "changes" });
    expect(retireGoneProducts).not.toHaveBeenCalled();
  });
});

describe("during a publish", () => {
  it("waits for the next hour, reading and writing nothing", async () => {
    getPublishInProgress.mockResolvedValue({ id: "publish-2", updatedAt: ago(0.1) });
    loadCatalogSyncState.mockResolvedValue(await state());

    expect(await reconcileStore(store)).toBeNull();
    expect(checkChangedProducts).not.toHaveBeenCalled();
    expect(enqueueCatalogSync).not.toHaveBeenCalled();
    expect(enqueueCatalogMessages).not.toHaveBeenCalled();
    expect(saveCatalogSyncState).not.toHaveBeenCalled();
  });

  it("is not held back by a publish that has not moved for six hours", async () => {
    getPublishInProgress.mockResolvedValue({ id: "publish-2", updatedAt: ago(7) });
    loadCatalogSyncState.mockResolvedValue(await state());

    expect(await reconcileStore(store)).toMatchObject({ read: "changes" });
  });

  // Read as no publish at all, every product's fingerprint would change: the whole catalog written that
  // hour, and again the next.
  it("fails the hour when the publish id cannot be read, rather than syncing without it", async () => {
    getAcsPublishStampId.mockRejectedValue(new Error("could not read the store's publish id: timeout"));
    loadCatalogSyncState.mockResolvedValue(await state());

    await expect(reconcileStore(store)).rejects.toThrow("could not read the store's publish id");
    expect(checkChangedProducts).not.toHaveBeenCalled();
    expect(enqueueCatalogSync).not.toHaveBeenCalled();
    expect(enqueueCatalogMessages).not.toHaveBeenCalled();
    expect(saveCatalogSyncState).not.toHaveBeenCalledWith("s", expect.objectContaining({ settingsKey: expect.any(String) }));
  });

  it("fails the hour when it cannot tell whether the store is publishing", async () => {
    getPublishInProgress.mockRejectedValue(new Error("could not read the store's publish: timeout"));
    loadCatalogSyncState.mockResolvedValue(await state());

    await expect(reconcileStore(store)).rejects.toThrow("could not read the store's publish");
    expect(enqueueCatalogMessages).not.toHaveBeenCalled();
  });
});

describe("reading a store's changes", () => {
  it("asks from a little before the last check, and queues what changed", async () => {
    loadCatalogSyncState.mockResolvedValue(await state());
    expect(await reconcileStore(store)).toMatchObject({ read: "changes", reported: 2, enqueued: 1 });

    expect(enqueueCatalogSync).not.toHaveBeenCalled();
    expect(checkChangedProducts.mock.calls[0]![1]).toBe(new Date(NOW - 90 * 60_000).toISOString());
    expect(checkChangedProducts.mock.calls[0]![2].record).toBe(true);
    expect(enqueueCatalogMessages.mock.calls[0]![0]).toHaveLength(1);
    expect(updateCatalogSyncState).toHaveBeenCalledWith("s", { status: "indexing", total: 101 });
    expect(clearSyncRechecks).toHaveBeenCalledWith("s", ["r"]);
  });

  it("remembers when it began, not when it ended, and leaves the day of the full read alone", async () => {
    loadCatalogSyncState.mockResolvedValue(await state());
    checkChangedProducts.mockImplementation(async () => {
      vi.setSystemTime(NOW + 10 * 60_000);
      return { listed: new Set(), rechecked: [], unchanged: 0 };
    });
    await reconcileStore(store);
    expect(saved()).toMatchObject({ checkedAt: new Date(NOW).toISOString(), failures: 0 });
    expect(saved()).not.toHaveProperty("fullReadAt");
    expect(updateCatalogSyncState).not.toHaveBeenCalled();
  });

  it.each([
    { why: "first", patch: { checkedAt: null } },
    { why: "failed", patch: { failures: 1 } },
    { why: "settings changed", patch: { settingsKey: "another" } },
    { why: "categories changed", patch: { categoriesKey: "categories-0" } },
    { why: "categories changed", patch: { categoriesKey: null } },
    { why: "daily", patch: { fullReadAt: ago(24) } },
    { why: "daily", patch: { fullReadAt: null } },
    { why: "off", patch: { mode: "full" as const } },
  ])("reads everything instead: $why", async ({ why, patch }) => {
    loadCatalogSyncState.mockResolvedValue(await state(patch));
    expect(await reconcileStore(store)).toMatchObject({ read: "everything", why, enqueued: 2, unchanged: 98 });
    expect(checkChangedProducts).not.toHaveBeenCalled();
    expect(saved()).toMatchObject({ fullReadAt: new Date(NOW).toISOString(), failures: 0 });
  });

  it("looks at the categories before reading, and remembers them", async () => {
    loadCatalogSyncState.mockResolvedValue(await state({ categoriesKey: "categories-0" }));
    readCategoriesKey.mockImplementation(async () => {
      expect(enqueueCatalogSync).not.toHaveBeenCalled();
      return "categories-2";
    });
    expect(await reconcileStore(store)).toMatchObject({ read: "everything", why: "categories changed" });
    expect(saved()).toMatchObject({ categoriesKey: "categories-2", fullReadAt: new Date(NOW).toISOString() });
  });

  it("reads everything when the store cannot say how its categories are, and keeps what it knew of them", async () => {
    loadCatalogSyncState.mockResolvedValue(await state());
    readCategoriesKey.mockRejectedValue(new Error("Shopify is down"));
    expect(await reconcileStore(store)).toMatchObject({ read: "everything", why: "categories unread" });
    expect(saved()).not.toHaveProperty("categoriesKey");
  });

  it("does not ask about the categories of a store it reads whole every time", async () => {
    loadCatalogSyncState.mockResolvedValue(await state({ mode: "full" }));
    await reconcileStore(store);
    expect(readCategoriesKey).not.toHaveBeenCalled();
    expect(saved()).not.toHaveProperty("categoriesKey");
  });

  it("reads everything when nothing is known of the store, as before the migration", async () => {
    loadCatalogSyncState.mockResolvedValue(null);
    expect(await reconcileStore(store)).toMatchObject({ read: "everything", why: "state unreadable" });
  });

  it("notices a category added to the selection, though no product changed", async () => {
    loadCatalogSyncState.mockResolvedValue(await state());
    const widened = { ...store, selectedCategoryIds: ["1", "2"] } as StoreConnectionRow;
    expect(await reconcileStore(widened)).toMatchObject({ read: "everything", why: "settings changed" });
  });

  it("counts a failure and forgets nothing: the same stretch is due again", async () => {
    loadCatalogSyncState.mockResolvedValue(await state({ failures: 1, mode: "full" }));
    enqueueCatalogSync.mockRejectedValue(new Error("Shopify is down"));
    await expect(reconcileStore(store)).rejects.toThrow("Shopify is down");
    expect(saved()).toEqual({ failures: 2 });
    expect(clearSyncRechecks).not.toHaveBeenCalled();
  });

  it("does not touch a store that is still being published", async () => {
    expect(await reconcileStore({ ...store, catalogSyncStatus: "indexing" } as StoreConnectionRow)).toBeNull();
    expect(loadCatalogSyncState).not.toHaveBeenCalled();
  });
});

describe("side by side", () => {
  it("reads everything, and only notes what the changes would have given", async () => {
    loadCatalogSyncState.mockResolvedValue(await state({ mode: "compare" }));
    expect(await reconcileStore(store)).toMatchObject({ read: "everything", enqueued: 2 });

    expect(checkChangedProducts.mock.calls[0]![2].record).toBe(false);
    expect(enqueueCatalogMessages).not.toHaveBeenCalled();
    expect(saved().comparison).toMatchObject({ rounds: 1, changed: 2, found: 1, missed: 1, examples: [{ kind: "missed", id: "b" }] });
  });

  it("goes on with the work when the quick check fails", async () => {
    loadCatalogSyncState.mockResolvedValue(await state({ mode: "compare" }));
    checkChangedProducts.mockRejectedValue(new Error("no"));
    expect(await reconcileStore(store)).toMatchObject({ read: "everything", enqueued: 2 });
    expect(saved()).toMatchObject({ failures: 0, comparison: { rounds: 1, quickFailed: 1, missed: 0 } });
  });

  it.each([
    { why: "settings changed", patch: { settingsKey: "another" } },
    { why: "categories changed", patch: { categoriesKey: "categories-0" } },
    { why: "first", patch: { checkedAt: null } },
  ])("compares nothing when the quick sync would have read everything as well: $why", async ({ why, patch }) => {
    const awaiting = [{ kind: "missed" as const, at: ago(1), id: "w", title: "w", updatedAt: ago(1), writtenBefore: true }];
    const before = { ...(await state({ mode: "compare" })), ...patch };
    loadCatalogSyncState.mockResolvedValue({ ...before, comparison: before.checkedAt ? notes({ rounds: 3, readAll: { first: 1 }, awaiting }) : null });
    expect(await reconcileStore(store)).toMatchObject({ read: "everything", enqueued: 2 });
    expect(checkChangedProducts).not.toHaveBeenCalled();
    const expected = before.checkedAt ? { rounds: 4, readAll: { first: 1, [why]: 1 } } : { rounds: 1, readAll: { [why]: 1 } };
    expect(saved().comparison).toMatchObject({ ...expected, awaiting: [], missed: 0 });
  });

  it("counts the read-all rounds also in notes kept before they were counted", async () => {
    loadCatalogSyncState.mockResolvedValue(await state({ mode: "compare", categoriesKey: null, comparison: notes({ rounds: 8 }) }));
    await reconcileStore(store);
    expect(saved().comparison).toMatchObject({ rounds: 9, readAll: { "categories changed": 1 } });
  });
});
