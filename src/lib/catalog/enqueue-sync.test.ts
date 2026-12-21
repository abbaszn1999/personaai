import { beforeEach, describe, expect, it, vi } from "vitest";
import type { RawCatalogProduct } from "./sync-types";
import type { StoreConnectionRow } from "@/lib/db/store-connections";
import type { StoreCategory } from "@/modules/store/types";

const enqueueCatalogMessages = vi.fn(async (messages: unknown[]) => messages.length);
const updateCatalogSyncState = vi.fn(async () => true);
const listWooCatalogPage = vi.fn();
/** Every product the store holds, for the walk's second pass (reads by id). */
const storeProducts = new Map<string, RawCatalogProduct>();
const listWooProductsByIds = vi.fn(async (_url: string, _user: string, _pass: string, ids: string[]) =>
  ids.flatMap((id) => (storeProducts.has(id) ? [storeProducts.get(id)!] : [])),
);

vi.mock("@/lib/db/catalog-queue", () => ({
  enqueueCatalogMessages: (...args: unknown[]) => enqueueCatalogMessages(...(args as [unknown[]])),
}));

const loadSourceHashes = vi.fn();
vi.mock("@/lib/db/catalog-source-hashes", () => ({
  loadSourceHashes: (...args: unknown[]) => loadSourceHashes(...args),
}));

vi.mock("@/lib/db/sizing-runs", () => ({
  getAcsPublishStampId: async () => "run-1",
}));

vi.mock("@/lib/db/store-connections", () => ({
  updateCatalogSyncState: () => updateCatalogSyncState(),
}));

const syncHoldActive = vi.fn(async () => false);
const detectNewProducts = vi.fn();
vi.mock("@/lib/sync/detect", () => ({
  syncHoldActive: () => syncHoldActive(),
  detectNewProducts: (...args: unknown[]) => detectNewProducts(...args),
  loadKnownProductIds: async () => new Set<string>(),
}));
const listHeldSyncProductIds = vi.fn(async (): Promise<Set<string> | null> => new Set());
const markSyncProductsRemoved = vi.fn(async () => undefined);
vi.mock("@/lib/db/sync-new-products", () => ({
  listHeldSyncProductIds: () => listHeldSyncProductIds(),
  markSyncProductsRemoved: (...args: unknown[]) => markSyncProductsRemoved(...(args as [])),
}));

vi.mock("@/lib/woocommerce/client", () => ({
  listWooCatalogPage: (...args: unknown[]) => listWooCatalogPage(...args),
  listWooProductsByIds: (...args: unknown[]) => listWooProductsByIds(...(args as [string, string, string, string[]])),
  fetchWooStoreCurrency: async () => "USD",
  normalizeWordPressUrl: (url: string) => `https://${url}`,
}));

vi.mock("@/lib/shopify/client", () => ({
  listShopifyCatalogPage: vi.fn(),
  getShopifyAccessToken: vi.fn(),
  normalizeShopifyDomain: (url: string) => url,
}));

vi.mock("@/lib/utils/crypto", () => ({
  decodeCredentials: () => ({ wpUsername: "u", wpAppPassword: "p" }),
}));

// No real delay: the walk pauses between pages to be polite to a merchant's store, which would
// otherwise make this suite wait for nothing.
vi.mock("./timeout", () => ({ sleep: async () => {} }));

const { enqueueCatalogSync } = await import("./enqueue-sync");
const { computeSourceHash, sourceConfigKey } = await import("./source-hash");

function product(id: string, sourceCategoryIds: string[] = []): RawCatalogProduct {
  return {
    externalId: id,
    productGroupId: id,
    sku: null,
    title: `Product ${id}`,
    description: null,
    brand: null,
    rawCategories: [],
    sourceCategoryIds,
    price: 10,
    currency: "USD",
    inStock: true,
    productUrl: null,
    imageUrl: null,
    images: [],
    variantOptions: {},
    customFields: {},
    updatedAt: null,
    variants: [],
  };
}

function categories(): StoreCategory[] {
  return [
    { id: "1", name: "Clothing", productCount: 0, parentId: null },
    { id: "2", name: "Dresses", productCount: 5, parentId: "1" },
    { id: "9", name: "Homeware", productCount: 400, parentId: null },
  ];
}

function connection(overrides: Partial<StoreConnectionRow> = {}): StoreConnectionRow {
  return {
    id: "conn-1",
    platform: "wordpress",
    storeUrl: "shop.example.com",
    apiKeyEncrypted: "enc",
    categories: categories(),
    selectedCategoryIds: ["1"],
    catalogPendingCategoryIds: [],
    ...overrides,
  } as StoreConnectionRow;
}

/**
 * Serves products keyed by category id, unioned across whatever ids the fetch asked for and
 * deduplicated — which is what WooCommerce's comma-separated `category` filter actually does.
 */
function pagesByCategory(pages: Record<string, RawCatalogProduct[]>) {
  storeProducts.clear();
  for (const list of Object.values(pages)) for (const product of list) storeProducts.set(product.externalId, product);
  listWooCatalogPage.mockImplementation(async (_url, _user, _pass, options) => {
    const seen = new Map<string, RawCatalogProduct>();
    for (const id of options.categoryIds as string[]) {
      for (const product of pages[id] ?? []) seen.set(product.externalId, product);
    }
    return { products: [...seen.values()], hasMore: false };
  });
}

/** The category id sets the walk actually asked the store for. */
function requestedGroups() {
  return listWooCatalogPage.mock.calls.map((call) => (call[3].categoryIds as string[]).join(","));
}

function enqueuedMessages() {
  return enqueueCatalogMessages.mock.calls.flatMap((call) => call[0] as Array<{ product: RawCatalogProduct; sourceCategoryIds: string[] }>);
}

beforeEach(() => {
  vi.clearAllMocks();
  listWooProductsByIds.mockImplementation(async (_url, _user, _pass, ids: string[]) =>
    ids.flatMap((id) => (storeProducts.has(id) ? [storeProducts.get(id)!] : [])),
  );
  enqueueCatalogMessages.mockImplementation(async (messages: unknown[]) => messages.length);
});

describe("enqueueCatalogSync", () => {
  it("asks only for the selected category and its descendants, never the rest of the store", async () => {
    pagesByCategory({ "1": [product("a", ["1"])], "2": [product("b", ["2"])], "9": [product("z", ["9"])] });

    const result = await enqueueCatalogSync(connection());

    // One request covering the subtree, and Homeware ("9") nowhere in it.
    expect(requestedGroups()).toEqual(["1,2"]);
    expect(enqueuedMessages().map((m) => m.product.externalId).sort()).toEqual(["a", "b"]);
    expect(result.enqueued).toBe(2);
  });

  it("enqueues a product filed on both a parent and its child only once", async () => {
    // The cost guarantee. Stores routinely file a product on "Women" and "Women > Clothing" both,
    // and one message per appearance would enrich and embed the same product twice.
    pagesByCategory({ "1": [product("dup", ["1", "2"])], "2": [product("dup", ["1", "2"])] });

    const result = await enqueueCatalogSync(connection());

    expect(enqueuedMessages()).toHaveLength(1);
    // Both recorded, because deselecting one must leave the product covered by the other.
    expect(enqueuedMessages()[0].sourceCategoryIds.sort()).toEqual(["1", "2"]);
    expect(result.duplicates).toBe(0);
  });

  it("counts a product as duplicate when separate groups both return it", async () => {
    // Chunking splits a large expansion across requests, so the same product can legitimately
    // arrive twice. It still has to be enqueued once.
    const wide: StoreCategory[] = [
      { id: "1", name: "Clothing", productCount: 0, parentId: null },
      ...Array.from({ length: 45 }, (_, i) => ({
        id: `c${i}`,
        name: `Child ${i}`,
        productCount: 1,
        parentId: "1",
      })),
    ];
    const shared = product("shared", ["1"]);
    listWooCatalogPage.mockImplementation(async () => ({ products: [shared], hasMore: false }));
    storeProducts.clear();
    storeProducts.set("shared", shared);

    const result = await enqueueCatalogSync(connection({ categories: wide, selectedCategoryIds: ["1"] }));

    // 46 terms chunked at 40 means two requests, both returning the same product.
    expect(requestedGroups()).toHaveLength(2);
    expect(enqueuedMessages()).toHaveLength(1);
    expect(result.duplicates).toBe(1);
  });

  it("records the walked category even when the product does not report it", async () => {
    // Shopify caps how many collections a product reports, so a product in more collections than
    // that comes back from a collection it appears not to belong to. Trusting the payload alone
    // would index it and then treat it as out of scope, making it invisible. Only safe for a
    // single-category request, where the match is unambiguous.
    pagesByCategory({ "1": [product("p", ["77", "88"])] });

    await enqueueCatalogSync(connection({ selectedCategoryIds: ["1"], categories: [categories()[0]] }));

    expect(requestedGroups()).toEqual(["1"]);
    expect(enqueuedMessages()[0].sourceCategoryIds.sort()).toEqual(["1", "77", "88"]);
  });

  it("does not invent membership for a multi-category request", async () => {
    // "b" is only in category 2. Claiming it for category 1 as well would keep it alive through a
    // deselection of 2 that should have removed it.
    pagesByCategory({ "1": [product("a", ["1"])], "2": [product("b", ["2"])] });

    await enqueueCatalogSync(connection());

    const b = enqueuedMessages().find((m) => m.product.externalId === "b")!;
    expect(b.sourceCategoryIds).toEqual(["2"]);
  });

  it("enqueues nothing when no category is selected", async () => {
    pagesByCategory({ "1": [product("a", ["1"])] });

    const result = await enqueueCatalogSync(connection({ selectedCategoryIds: [] }));

    expect(listWooCatalogPage).not.toHaveBeenCalled();
    expect(result.enqueued).toBe(0);
  });

  // Production: holding a 54,000-product store whole before enqueueing (~13 KB a product) would
  // run the server out of memory. The first pass holds ids; products are read and enqueued a slice
  // at a time.
  it("reads products a slice at a time and enqueues each slice before reading the next", async () => {
    const many = Array.from({ length: 700 }, (_, index) => product(`p${index}`, ["1"]));
    pagesByCategory({ "1": many });
    const events: string[] = [];
    listWooProductsByIds.mockImplementation(async (_url, _user, _pass, ids: string[]) => {
      events.push(`read:${ids.length}`);
      return ids.map((id) => storeProducts.get(id)!);
    });
    enqueueCatalogMessages.mockImplementation(async (messages: unknown[]) => {
      events.push(`enqueue:${messages.length}`);
      return messages.length;
    });

    const result = await enqueueCatalogSync(connection({ categories: [categories()[0]] }));

    expect(result.enqueued).toBe(700);
    // Each 300-product slice goes to the queue in calls of 50 before the next slice is read.
    expect(events).toEqual([
      "read:100", "read:100", "read:100", "enqueue:50", "enqueue:50", "enqueue:50", "enqueue:50", "enqueue:50", "enqueue:50",
      "read:100", "read:100", "read:100", "enqueue:50", "enqueue:50", "enqueue:50", "enqueue:50", "enqueue:50", "enqueue:50",
      "read:100", "enqueue:50", "enqueue:50",
    ]);
  });

  it("walks ids without the per-product variation reads", async () => {
    pagesByCategory({ "1": [product("a", ["1"])] });

    await enqueueCatalogSync(connection());

    expect(listWooCatalogPage.mock.calls.every((call) => call[3].skipVariants === true)).toBe(true);
    expect(enqueuedMessages().map((m) => m.product.externalId)).toEqual(["a"]);
  });

  it("drops a product deleted between the id walk and the read instead of failing", async () => {
    pagesByCategory({ "1": [product("kept", ["1"]), product("deleted", ["1"])] });
    storeProducts.delete("deleted");

    const result = await enqueueCatalogSync(connection());

    expect(enqueuedMessages().map((m) => m.product.externalId)).toEqual(["kept"]);
    expect(result.enqueued).toBe(1);
  });

  it("walks only the named categories when given an increment", async () => {
    pagesByCategory({ "1": [product("a", ["1"])], "2": [product("b", ["2"])], "9": [product("z", ["9"])] });

    await enqueueCatalogSync(connection({ selectedCategoryIds: ["1", "9"] }), { onlyCategoryIds: ["9"] });

    expect(requestedGroups()).toEqual(["9"]);
  });
});

describe("enqueueCatalogSync — skipUnchanged", () => {
  const conn = connection();
  const hashOf = (p: RawCatalogProduct, categories: string[]) =>
    computeSourceHash(p, categories, sourceConfigKey(conn, "run-1"));

  it("enqueues only the products that differ from what was last written", async () => {
    const same = product("same", ["1"]);
    const edited = product("edited", ["1"]);
    pagesByCategory({ "1": [same, edited, product("new", ["1"])] });
    loadSourceHashes.mockResolvedValue(
      new Map([
        ["same", hashOf(same, ["1"])],
        ["edited", hashOf({ ...edited, price: 5 }, ["1"])],
      ]),
    );

    const result = await enqueueCatalogSync(conn, { skipUnchanged: true });

    expect(enqueuedMessages().map((m) => m.product.externalId).sort()).toEqual(["edited", "new"]);
    expect(result).toMatchObject({ enqueued: 2, unchanged: 1 });
  });

  it("enqueues everything again once the publish run has moved on", async () => {
    const same = product("same", ["1"]);
    pagesByCategory({ "1": [same] });
    loadSourceHashes.mockResolvedValue(
      new Map([["same", computeSourceHash(same, ["1"], sourceConfigKey(conn, "an-older-run"))]]),
    );

    await enqueueCatalogSync(conn, { skipUnchanged: true });

    expect(enqueuedMessages()).toHaveLength(1);
  });

  it("enqueues everything when the stored hashes cannot be read", async () => {
    pagesByCategory({ "1": [product("a", ["1"]), product("b", ["1"])] });
    loadSourceHashes.mockResolvedValue(null);

    const result = await enqueueCatalogSync(conn, { skipUnchanged: true });

    expect(result.enqueued).toBe(2);
  });

  it("never consults the stored hashes unless asked, so a publish writes everything", async () => {
    const same = product("same", ["1"]);
    pagesByCategory({ "1": [same] });
    loadSourceHashes.mockResolvedValue(new Map([["same", hashOf(same, ["1"])]]));

    const result = await enqueueCatalogSync(conn);

    expect(loadSourceHashes).not.toHaveBeenCalled();
    expect(result.enqueued).toBe(1);
  });
});

describe("enqueueCatalogSync — new products held for Sync", () => {
  const conn = connection();

  beforeEach(() => {
    loadSourceHashes.mockResolvedValue(new Map());
    syncHoldActive.mockResolvedValue(true);
  });

  it("keeps products new since the Setup publish, and those already waiting, out of the queue", async () => {
    pagesByCategory({ "1": [product("known", ["1"]), product("fresh", ["1"]), product("waiting", ["1"])] });
    detectNewProducts.mockResolvedValue({ recorded: 1, heldIds: new Set(["fresh"]) });
    listHeldSyncProductIds.mockResolvedValue(new Set(["waiting"]));

    const result = await enqueueCatalogSync(conn, { skipUnchanged: true });

    expect(enqueuedMessages().map((m) => m.product.externalId)).toEqual(["known"]);
    expect(result.enqueued).toBe(1);
    expect(detectNewProducts).toHaveBeenCalledWith(conn, expect.any(Array), "reconcile", expect.any(Set));
  });

  it("drops a waiting product a whole-selection walk no longer finds", async () => {
    pagesByCategory({ "1": [product("known", ["1"])] });
    detectNewProducts.mockResolvedValue({ recorded: 0, heldIds: new Set() });
    listHeldSyncProductIds.mockResolvedValue(new Set(["deleted"]));

    await enqueueCatalogSync(conn, { skipUnchanged: true });

    expect(markSyncProductsRemoved).toHaveBeenCalledWith("conn-1", ["deleted"]);
  });

  it("does not drop waiting products on a walk of only some categories", async () => {
    pagesByCategory({ "1": [product("known", ["1"])] });
    detectNewProducts.mockResolvedValue({ recorded: 0, heldIds: new Set() });
    listHeldSyncProductIds.mockResolvedValue(new Set(["elsewhere"]));

    await enqueueCatalogSync(conn, { skipUnchanged: true, onlyCategoryIds: ["1"] });

    expect(markSyncProductsRemoved).not.toHaveBeenCalled();
  });

  it("hands every product of a whole-selection walk over before anything is queued", async () => {
    pagesByCategory({ "1": [product("a", ["1"])], "2": [product("b", ["2"])] });
    detectNewProducts.mockResolvedValue({ recorded: 0, heldIds: new Set() });
    listHeldSyncProductIds.mockResolvedValue(new Set());
    const walked: string[][] = [];
    const queuedBefore: number[] = [];

    await enqueueCatalogSync(conn, {
      skipUnchanged: true,
      onWalked: async (ids) => {
        walked.push([...ids].sort());
        queuedBefore.push(enqueueCatalogMessages.mock.calls.length);
      },
    });

    expect(walked).toEqual([["a", "b"]]);
    expect(queuedBefore).toEqual([0]);
  });

  it("hands nothing over from a walk of only some categories, or of what changed lately", async () => {
    pagesByCategory({ "1": [product("a", ["1"])] });
    detectNewProducts.mockResolvedValue({ recorded: 0, heldIds: new Set() });
    listHeldSyncProductIds.mockResolvedValue(new Set());
    const onWalked = vi.fn(async () => undefined);

    await enqueueCatalogSync(conn, { skipUnchanged: true, onlyCategoryIds: ["1"], onWalked });
    await enqueueCatalogSync(conn, { skipUnchanged: true, updatedAfter: "2026-12-21T00:00:00.000Z", onWalked });

    expect(onWalked).not.toHaveBeenCalled();
  });

  it("holds nothing back before the first Setup publish", async () => {
    syncHoldActive.mockResolvedValue(false);
    pagesByCategory({ "1": [product("fresh", ["1"])] });

    await enqueueCatalogSync(conn, { skipUnchanged: true });

    expect(detectNewProducts).not.toHaveBeenCalled();
    expect(enqueuedMessages()).toHaveLength(1);
  });
});
