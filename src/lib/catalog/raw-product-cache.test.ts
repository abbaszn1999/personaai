import { beforeEach, describe, expect, it, vi } from "vitest";
import type { StoreConnectionRow } from "@/lib/db/store-connections";
import type { RawCatalogProduct } from "./sync-types";

vi.mock("@/lib/cache/snapshot-store", () => ({
  loadSnapshot: vi.fn(async () => null),
  saveSnapshot: vi.fn(async () => undefined),
}));
vi.mock("./pager", () => ({ createCatalogPager: vi.fn() }));

const { forgetRawProducts, getRawProducts } = await import("./raw-product-cache");

const fetchByIds = vi.fn();
const pager = { fetchByIds } as never;

function connection(overrides: Partial<StoreConnectionRow> = {}): StoreConnectionRow {
  return {
    id: "conn",
    platform: "shopify",
    storeUrl: "store.myshopify.com",
    storeCurrency: null,
    acsFieldMapping: { sources: {}, customAttributes: [], optionRoles: {} },
    ...overrides,
  } as unknown as StoreConnectionRow;
}

describe("raw product cache", () => {
  beforeEach(() => {
    vi.useRealTimers();
    vi.clearAllMocks();
    (globalThis as Record<string, unknown> & { __personaRawProducts?: Map<string, unknown> })
      .__personaRawProducts?.clear();
    fetchByIds.mockImplementation(async (ids: string[]) =>
      ids.filter((id) => id !== "gone").map((externalId) => ({ externalId, title: externalId }) as RawCatalogProduct),
    );
  });

  it("reads only what it does not already hold", async () => {
    await getRawProducts(connection(), ["a", "b"], { maxAgeMs: 60_000, pager });
    const second = await getRawProducts(connection(), ["b", "c"], { maxAgeMs: 60_000, pager });

    expect(fetchByIds.mock.calls.map(([ids]) => ids)).toEqual([["a", "b"], ["c"]]);
    expect([...second.keys()]).toEqual(["b", "c"]);
  });

  it("re-reads products older than the caller allows", async () => {
    vi.useFakeTimers({ toFake: ["Date", "setTimeout", "clearTimeout"] });
    await getRawProducts(connection(), ["a"], { maxAgeMs: 60_000, pager });
    vi.advanceTimersByTime(61_000);
    await getRawProducts(connection(), ["a"], { maxAgeMs: 60_000, pager });

    expect(fetchByIds).toHaveBeenCalledTimes(2);
  });

  // Production: a 54,000-product preview threw the whole read away when one late request was
  // throttled out, so every retry started again from the first product.
  it("keeps what it read before a failure, so the next read resumes instead of starting over", async () => {
    const ids = Array.from({ length: 700 }, (_, index) => `p-${index}`);
    fetchByIds
      .mockImplementationOnce(async (slice: string[]) => slice.map((externalId) => ({ externalId }) as RawCatalogProduct))
      .mockImplementationOnce(async (slice: string[]) => slice.map((externalId) => ({ externalId }) as RawCatalogProduct))
      .mockRejectedValueOnce(Object.assign(new Error("throttled"), { throttled: true }));

    await expect(getRawProducts(connection(), ids, { maxAgeMs: 60_000, pager })).rejects.toThrow("throttled");
    const second = await getRawProducts(connection(), ids, { maxAgeMs: 60_000, pager });

    expect(fetchByIds.mock.calls.map(([slice]) => (slice as string[]).length)).toEqual([300, 300, 100, 100]);
    expect(fetchByIds.mock.calls[3][0]).toEqual(ids.slice(600));
    expect(second.size).toBe(700);
  });

  it("remembers a product the store no longer returns instead of asking again", async () => {
    const first = await getRawProducts(connection(), ["gone"], { maxAgeMs: 60_000, pager });
    await getRawProducts(connection(), ["gone"], { maxAgeMs: 60_000, pager });

    expect(first.size).toBe(0);
    expect(fetchByIds).toHaveBeenCalledTimes(1);
  });

  it("drops a product a webhook reported as changed", async () => {
    await getRawProducts(connection(), ["a"], { maxAgeMs: 60_000, pager });
    forgetRawProducts("conn", ["a"]);
    await getRawProducts(connection(), ["a"], { maxAgeMs: 60_000, pager });

    expect(fetchByIds).toHaveBeenCalledTimes(2);
  });

  it("starts over when a Stage 1 binding changes what a read returns", async () => {
    await getRawProducts(connection(), ["a"], { maxAgeMs: 60_000, pager });
    await getRawProducts(
      connection({
        acsFieldMapping: {
          sources: { sizeChartData: { kind: "meta", key: "metafield.custom.size_chart" } },
          customAttributes: [],
          optionRoles: {},
        } as never,
      }),
      ["a"],
      { maxAgeMs: 60_000, pager },
    );

    expect(fetchByIds).toHaveBeenCalledTimes(2);
  });
});
