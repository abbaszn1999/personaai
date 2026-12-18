import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { StoreConnectionRow } from "@/lib/db/store-connections";
import type { RawCatalogProduct } from "./sync-types";

const listWooProductsByIds = vi.fn();
const listWooCatalogPage = vi.fn();
const listShopifyProductsByIds = vi.fn();
const listShopifyCatalogIdsPage = vi.fn();
const listShopifyCollectionStates = vi.fn();

vi.mock("@/lib/woocommerce/client", () => ({
  countWooCatalogProducts: vi.fn(),
  fetchWooStoreCurrency: vi.fn(async () => "AED"),
  listWooCatalogPage: (...args: unknown[]) => listWooCatalogPage(...args),
  listWooProductsByIds: (...args: unknown[]) => listWooProductsByIds(...args),
  normalizeWordPressUrl: (url: string) => `https://${url}`,
}));
vi.mock("@/lib/shopify/client", () => ({
  countShopifyCollectionProducts: vi.fn(),
  getShopifyAccessToken: vi.fn(async () => "token"),
  listShopifyCatalogPage: vi.fn(),
  listShopifyCatalogIdsPage: (...args: unknown[]) => listShopifyCatalogIdsPage(...args),
  listShopifyCollectionStates: (...args: unknown[]) => listShopifyCollectionStates(...args),
  listShopifyProductsByIds: (...args: unknown[]) => listShopifyProductsByIds(...args),
  normalizeShopifyDomain: (url: string) => url,
}));
vi.mock("@/lib/utils/crypto", () => ({
  decodeCredentials: () => ({ wpUsername: "u", wpAppPassword: "p", clientId: "id", clientSecret: "secret" }),
}));

const { createCatalogPager } = await import("./pager");

function connection(platform: "shopify" | "wordpress"): StoreConnectionRow {
  return {
    id: `conn-${platform}`,
    platform,
    storeUrl: "store.example",
    apiKeyEncrypted: "encoded",
    selectedCategoryIds: ["cat-1"],
    categories: [{ id: "cat-1", name: "Tops", productCount: 1 }],
    acsFieldMapping: { sources: {}, customAttributes: [], optionRoles: {} },
    storeCurrency: null,
  } as unknown as StoreConnectionRow;
}

const echo = (ids: string[]) => ids.map((externalId) => ({ externalId }) as RawCatalogProduct);

describe("catalog pager fetchByIds", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    listWooProductsByIds.mockImplementation(async (_url, _user, _pass, ids: string[]) => echo(ids));
    listShopifyProductsByIds.mockImplementation(async (_domain, _token, ids: string[]) => echo(ids));
  });

  // WooCommerce answers at most 100 rows per `include` request; asking for 250 at once used to return
  // the first hundred and silently drop the rest.
  it("never asks WooCommerce for more ids than one response can hold", async () => {
    const pager = await createCatalogPager(connection("wordpress"));
    const ids = Array.from({ length: 250 }, (_, index) => `p-${index}`);

    const products = await pager!.fetchByIds(ids);

    expect(products).toHaveLength(250);
    expect(listWooProductsByIds.mock.calls.map((call) => (call[3] as string[]).length)).toEqual([100, 100, 50]);
    expect(listWooProductsByIds.mock.calls.every((call) => call[5] === "AED")).toBe(true);
  });

  it("splits Shopify reads the same way and de-duplicates the ids", async () => {
    const pager = await createCatalogPager(connection("shopify"));
    const ids = [...Array.from({ length: 150 }, (_, index) => `p-${index}`), "p-0"];

    const products = await pager!.fetchByIds(ids);

    expect(products).toHaveLength(150);
    expect(listShopifyProductsByIds).toHaveBeenCalledTimes(2);
  });

  it("waits out a throttled chunk and retries it instead of failing the whole read", async () => {
    const throttled = Object.assign(new Error("slow down"), { throttled: true, retryAfterMs: 1 });
    listShopifyProductsByIds
      .mockRejectedValueOnce(throttled)
      .mockImplementation(async (_domain, _token, ids: string[]) => echo(ids));
    const pager = await createCatalogPager(connection("shopify"));

    const products = await pager!.fetchByIds(["a", "b"]);

    expect(products.map((product) => product.externalId)).toEqual(["a", "b"]);
    expect(listShopifyProductsByIds).toHaveBeenCalledTimes(2);
  });

  // Production: Stage 5 failed with "Could not read the ACS sizing catalog." because five quick
  // retries at Shopify's 500ms estimate ran out while other readers kept the bucket empty.
  it("keeps backing off through a long throttle instead of failing the preview", async () => {
    vi.useFakeTimers();
    try {
      const throttled = Object.assign(new Error("slow down"), { throttled: true, retryAfterMs: 500 });
      for (let i = 0; i < 6; i += 1) listShopifyProductsByIds.mockRejectedValueOnce(throttled);
      const pager = await createCatalogPager(connection("shopify"));

      const read = pager!.fetchByIds(["a"]);
      await vi.advanceTimersByTimeAsync(60_000);

      await expect(read).resolves.toHaveLength(1);
      expect(listShopifyProductsByIds).toHaveBeenCalledTimes(7);
    } finally {
      vi.useRealTimers();
    }
  });

  it("gives up after about five minutes of throttling", async () => {
    vi.useFakeTimers();
    try {
      const throttled = Object.assign(new Error("slow down"), { throttled: true, retryAfterMs: 500 });
      listShopifyProductsByIds.mockRejectedValue(throttled);
      const pager = await createCatalogPager(connection("shopify"));

      const read = pager!.fetchByIds(["a"]);
      const settled = expect(read).rejects.toThrow("slow down");
      await vi.advanceTimersByTimeAsync(400_000);

      await settled;
      expect(listShopifyProductsByIds).toHaveBeenCalledTimes(20);
    } finally {
      vi.useRealTimers();
    }
  });

  it("surfaces a real failure rather than retrying it", async () => {
    listShopifyProductsByIds.mockRejectedValueOnce(new Error("forbidden"));
    const pager = await createCatalogPager(connection("shopify"));

    await expect(pager!.fetchByIds(["a"])).rejects.toThrow("forbidden");
    expect(listShopifyProductsByIds).toHaveBeenCalledTimes(1);
  });
});

describe("catalog pager fetchIdsPage", () => {
  beforeEach(() => vi.clearAllMocks());

  it("asks Shopify for one collection's ids at the given cursor and retries a throttle", async () => {
    const throttled = Object.assign(new Error("slow down"), { throttled: true, retryAfterMs: 1 });
    listShopifyCatalogIdsPage
      .mockRejectedValueOnce(throttled)
      .mockResolvedValueOnce({ ids: ["gid://shopify/Product/1"], nextCursor: "next" });
    const pager = await createCatalogPager(connection("shopify"), { updatedAfter: "2026-12-01T00:00:00Z" });

    vi.useFakeTimers();
    try {
      const page = pager!.fetchIdsPage(["cat-1"], "cursor-1");
      await vi.advanceTimersByTimeAsync(5_000);
      await expect(page).resolves.toEqual({ ids: ["gid://shopify/Product/1"], nextCursor: "next" });
    } finally {
      vi.useRealTimers();
    }
    expect(listShopifyCatalogIdsPage).toHaveBeenCalledTimes(2);
    expect(listShopifyCatalogIdsPage.mock.calls[1][2]).toEqual({
      categoryIds: ["cat-1"],
      cursor: "cursor-1",
      updatedAfter: "2026-12-01T00:00:00Z",
    });
  });
});

describe("catalog pager changedSince", () => {
  const SINCE = "2026-12-17T14:25:00.000Z";
  beforeEach(() => vi.clearAllMocks());

  it("asks Shopify for the whole store's changes in one listing, and says so", async () => {
    listShopifyCatalogIdsPage.mockResolvedValue({ ids: ["a"], nextCursor: "next" });
    const listing = (await createCatalogPager(connection("shopify")))!.changedSince(SINCE);

    expect(listing.wholeStore).toBe(true);
    expect(listing.groups).toHaveLength(1);
    expect(await listing.fetchIdsPage(listing.groups[0]!, "here")).toEqual({ ids: ["a"], nextCursor: "next" });
    expect(listShopifyCatalogIdsPage.mock.calls[0]![2]).toEqual({ updatedAfter: SINCE, cursor: "here" });
  });

  it("asks WooCommerce for the changes in the selection, without reading variations", async () => {
    listWooCatalogPage.mockResolvedValue({ products: echo(["7"]), hasMore: true });
    const listing = (await createCatalogPager(connection("wordpress")))!.changedSince(SINCE);

    expect(listing.wholeStore).toBe(false);
    expect(listing.groups).toEqual([["cat-1"]]);
    expect(await listing.fetchIdsPage(["cat-1"], null)).toEqual({ ids: ["7"], nextCursor: "2" });
    expect(listWooCatalogPage.mock.calls[0]![3]).toMatchObject({ categoryIds: ["cat-1"], page: 1, updatedAfter: SINCE, skipVariants: true });
  });
});

describe("catalog pager categoriesKey", () => {
  const ruled = { id: "cat-1", updatedAt: "2026-12-16T10:13:56Z", automatic: true, productsCount: 38 };
  const byHand = { id: "cat-2", updatedAt: "2026-11-02T08:00:00Z", automatic: false, productsCount: 12 };
  const both = { ...connection("shopify"), selectedCategoryIds: ["cat-1", "cat-2"] } as StoreConnectionRow;
  const keyOf = async (...states: object[]) => {
    listShopifyCollectionStates.mockResolvedValueOnce(states);
    return (await createCatalogPager(both))!.categoriesKey();
  };
  beforeEach(() => vi.clearAllMocks());

  it("asks Shopify about the selected collections only", async () => {
    await keyOf(ruled, byHand);
    expect([...listShopifyCollectionStates.mock.calls[0]![2]].sort()).toEqual(["cat-1", "cat-2"]);
  });

  it("stays the same while nothing about the collections changed, in whatever order Shopify answers", async () => {
    expect(await keyOf(byHand, ruled)).toBe(await keyOf(ruled, byHand));
  });

  it.each([
    ["a collection's rules were edited", { ...ruled, updatedAt: "2026-12-18T09:00:00Z" }, byHand],
    ["a product was added to one filled by hand", ruled, { ...byHand, productsCount: 13 }],
    ["one filled by hand was edited", ruled, { ...byHand, updatedAt: "2026-12-18T09:00:00Z" }],
    ["a collection was deleted", ruled, null],
  ])("changes when %s", async (_why, first, second) => {
    expect(await keyOf(...[first, second].filter(Boolean) as object[])).not.toBe(await keyOf(ruled, byHand));
  });

  // A rule-filled collection's count follows the products, and an edited product reports itself: counting
  // would read everything each time a product that meets a rule is sold out or comes back.
  it("does not change with the count of a collection filled by rules", async () => {
    expect(await keyOf({ ...ruled, productsCount: 37 }, byHand)).toBe(await keyOf(ruled, byHand));
  });

  it("fails rather than watch nothing when Shopify knows none of the selected collections", async () => {
    await expect(keyOf()).rejects.toThrow("none of the 2 selected collections");
  });

  it("has nothing to watch in WooCommerce, where filing a product elsewhere is an edit of the product", async () => {
    expect(await (await createCatalogPager(connection("wordpress")))!.categoriesKey()).toBe("");
  });
});

// Production: one "Internal error" from Shopify ended the sync of 54,000 products after 17 seconds, and the
// store then waited an hour for the next.
describe("a store's own hiccups", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    listShopifyCatalogIdsPage.mockReset();
    vi.useFakeTimers();
  });
  afterEach(() => vi.useRealTimers());

  const internalError = () => Object.assign(new Error("Internal error. Looks like something went wrong on our end."), { status: 200, transient: true });
  const hiccups = {
    "Shopify's internal error": internalError,
    "a 502": () => Object.assign(new Error("Shopify GraphQL request failed (502)"), { status: 502 }),
    "a dropped connection": () => new TypeError("fetch failed", { cause: Object.assign(new Error("socket"), { code: "ECONNRESET" }) }),
  };

  it.each(Object.entries(hiccups))("outlasts %s", async (_name, hiccup) => {
    listShopifyCatalogIdsPage.mockRejectedValueOnce(hiccup()).mockRejectedValueOnce(hiccup()).mockResolvedValue({ ids: ["a"], nextCursor: null });
    const pager = await createCatalogPager(connection("shopify"));
    const read = pager!.fetchIdsPage(["cat-1"], null);
    await vi.advanceTimersByTimeAsync(5_000);
    await expect(read).resolves.toEqual({ ids: ["a"], nextCursor: null });
  });

  it("gives up within seconds on a store that is really down", async () => {
    listShopifyCatalogIdsPage.mockImplementation(async () => {
      throw internalError();
    });
    const pager = await createCatalogPager(connection("shopify"));
    const settled = expect(pager!.fetchIdsPage(["cat-1"], null)).rejects.toThrow("Internal error");
    await vi.advanceTimersByTimeAsync(9_000);
    await settled;
    expect(listShopifyCatalogIdsPage).toHaveBeenCalledTimes(4);
  });

  it("does not ask again when the store refuses", async () => {
    listShopifyCatalogIdsPage.mockRejectedValue(Object.assign(new Error("forbidden"), { status: 403 }));
    const pager = await createCatalogPager(connection("shopify"));
    await expect(pager!.fetchIdsPage(["cat-1"], null)).rejects.toThrow("forbidden");
    expect(listShopifyCatalogIdsPage).toHaveBeenCalledTimes(1);
  });
});
