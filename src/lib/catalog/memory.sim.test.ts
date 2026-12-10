/**
 * Memory simulation for a large store, run on demand: `SIM_MEMORY=1 NODE_OPTIONS=--expose-gc
 * npx vitest run src/lib/catalog/memory.sim.test.ts`.
 *
 * Production: a 53,914-product Shopify store (about 13 KB a product, 9–10 variants each) ran the
 * server out of memory (~1 GB) building the Stage 5 preview, and its publish walk held the whole
 * store too. This drives the real preview and walk code over a store of that size, with the store,
 * the database and sizing resolution faked, and checks what stays in memory.
 */
import { describe, expect, it, vi } from "vitest";
import type { RawCatalogProduct, RawCatalogVariant } from "./sync-types";
import type { StoreConnectionRow } from "@/lib/db/store-connections";

const RUN = process.env.SIM_MEMORY === "1";
const PRODUCTS = 54_000;
const SIZES = ["XS", "S", "M", "L", "XL", "XXL", "3XL", "4XL", "5XL", "6XL"];
const ids = Array.from({ length: PRODUCTS }, (_, index) => `gid://shopify/Product/${index + 1}`);

let peakHeap = 0;
const sample = () => {
  peakHeap = Math.max(peakHeap, process.memoryUsage().heapUsed);
};

function variant(parent: string, size: string): RawCatalogVariant {
  return {
    externalId: `${parent}/variant/${size}`,
    sku: `${parent.slice(22)}-${size}`,
    barcode: null,
    title: size,
    price: 40,
    compareAtPrice: null,
    currency: "AED",
    inStock: size !== "XS",
    inventoryQuantity: 3,
    imageUrl: "https://cdn.example.com/p.webp",
    selectedOptions: { Size: size },
    weight: null,
    weightUnit: null,
    productUrl: null,
    customFields: {},
  };
}

/** A fresh product per read, sized like the real store's (~13 KB held). */
function product(externalId: string): RawCatalogProduct {
  return {
    externalId,
    productGroupId: externalId,
    sku: externalId.slice(22),
    title: `Relaxed Fit Linen Shirt ${externalId.slice(22)}`,
    description: `Breathable linen ${externalId} `.repeat(120),
    brand: "Aria",
    rawCategories: ["Shirts"],
    sourceCategoryIds: ["10"],
    price: 40,
    currency: "AED",
    inStock: true,
    productUrl: "https://store.example.com/p",
    imageUrl: "https://cdn.example.com/p.webp",
    images: [{ url: "https://cdn.example.com/p.webp" }],
    variantOptions: { Size: SIZES.map((size) => ({ id: size, label: size })) },
    customFields: {},
    updatedAt: null,
    variants: SIZES.map((size) => variant(externalId, size)),
  } as unknown as RawCatalogProduct;
}

const pager = {
  groups: [["10"]],
  countProducts: async () => ({ total: PRODUCTS, exact: true }),
  fetchPage: async () => ({ products: [], nextCursor: null }),
  fetchIdsPage: async (_group: string[], cursor: string | null) => {
    const start = cursor ? Number(cursor) : 0;
    const end = Math.min(start + 250, PRODUCTS);
    return { ids: ids.slice(start, end), nextCursor: end < PRODUCTS ? String(end) : null };
  },
  fetchByIds: async (wanted: readonly string[]) => {
    sample();
    return wanted.map(product);
  },
};

vi.mock("@/lib/catalog/pager", () => ({ createCatalogPager: async () => pager }));
vi.mock("@/lib/cache/snapshot-store", () => ({
  loadSnapshot: async () => null,
  saveSnapshot: async () => undefined,
}));
vi.mock("@/lib/db/sizing-product-records", () => ({
  getSizingProductSnapshotMarker: async () => `${PRODUCTS}:first`,
  listSizingProductRecordsPage: async (_id: string, options: { offset: number; limit: number }) => ({
    records: ids.slice(options.offset, options.offset + options.limit).map((externalId) => ({ externalId })),
    total: PRODUCTS,
  }),
}));
vi.mock("@/lib/db/sizing-runs", () => ({
  getLatestSizingRun: async () => ({ id: "run-1" }),
  getAcsPublishStampId: async () => "run-1",
}));
vi.mock("@/lib/sizing/product-chart", () => ({
  RESOLVER_REVISION: 2,
  loadSizingResolutionContext: async () => ({
    brandMappingCurrent: true,
    brandTypes: new Map(),
    sharedCharts: [],
    privateCharts: [],
  }),
}));
vi.mock("@/lib/catalog/sizing-for-product", () => ({
  resolveRawProductSizing: () => ({
    sizing: null,
    resolution: { status: "no-chart", canonicalBrandKey: "aria", leafKey: "men:top:shirt" },
    input: { sizingCategory: "tops" },
  }),
}));
vi.mock("@/lib/catalog/index-product", () => ({
  resolveCategoryPaths: () => [["persona", "men", "top", "shirt"]],
  resolveGarmentCategory: () => ({ garmentCategory: "tops", garmentSubcategory: "shirt" }),
}));
let enqueued = 0;
vi.mock("@/lib/db/catalog-queue", () => ({
  enqueueCatalogMessages: async (messages: unknown[]) => {
    sample();
    enqueued += messages.length;
    return messages.length;
  },
}));
vi.mock("@/lib/db/store-connections", () => ({ updateCatalogSyncState: async () => true }));
vi.mock("./timeout", () => ({ sleep: async () => undefined }));
vi.mock("@/lib/supabase/server", () => ({ db: {} }));

const connection = {
  id: "5f0c2a24-00e6-4bbd-a05c-757fdc5eaa31",
  platform: "shopify",
  storeUrl: "large.myshopify.com",
  storeCurrency: "AED",
  categories: [{ id: "10", name: "Men", productCount: PRODUCTS, parentId: null }],
  selectedCategoryIds: ["10"],
  catalogPendingCategoryIds: [],
  personaTaxonomyScope: {},
  personaCategoryMap: {},
  acsFieldMapping: { sources: {}, customAttributes: [], optionRoles: {} },
  skuParentOverrides: {},
  storeSizeSettings: null,
  sizingBrandMapping: null,
} as unknown as StoreConnectionRow;

const MB = 1024 * 1024;
function settledHeap(): number {
  (globalThis as { gc?: () => void }).gc?.();
  return process.memoryUsage().heapUsed;
}

describe.skipIf(!RUN)(`memory with ${PRODUCTS.toLocaleString()} products`, () => {
  it("builds the Stage 5 preview and a page without holding the store", async () => {
    const { listGeneratedAcsStageFiveProducts, summarizeGeneratedSizing } = await import("./acs/stage-five-preview");
    const before = settledHeap();
    peakHeap = before;

    const started = Date.now();
    const summary = await summarizeGeneratedSizing(connection, { mode: "current" });
    const page = await listGeneratedAcsStageFiveProducts(connection, { offset: 250_000, limit: 25 });
    const after = settledHeap();

    console.log(
      `[memory sim] preview: ${summary.total} products, ${summary.variantCount} variants in ` +
        `${((Date.now() - started) / 1000).toFixed(1)}s; peak +${((peakHeap - before) / MB).toFixed(0)} MB, ` +
        `kept +${((after - before) / MB).toFixed(0)} MB; page rows ${page.rows.length} of ${page.total}`,
    );
    expect(summary).toMatchObject({ total: PRODUCTS, unresolved: PRODUCTS, variantCount: PRODUCTS * SIZES.length });
    expect(page.rows).toHaveLength(25);
    // Before: ~700 MB of products plus ~560,000 generated rows, past the ~1 GB limit.
    expect(after - before).toBeLessThan(150 * MB);
    expect(peakHeap - before).toBeLessThan(300 * MB);
  }, 600_000);

  it("walks the store for publish without holding it", async () => {
    const { enqueueCatalogSync } = await import("./enqueue-sync");
    const before = settledHeap();
    peakHeap = before;

    const result = await enqueueCatalogSync(connection);
    const after = settledHeap();

    console.log(
      `[memory sim] publish walk: ${result.enqueued} enqueued; peak +${((peakHeap - before) / MB).toFixed(0)} MB, ` +
        `kept +${((after - before) / MB).toFixed(0)} MB`,
    );
    expect(result.enqueued).toBe(PRODUCTS);
    expect(enqueued).toBe(PRODUCTS);
    expect(peakHeap - before).toBeLessThan(200 * MB);
  }, 600_000);
});
