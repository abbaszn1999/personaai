import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { QueuedMessage } from "@/lib/db/catalog-queue";
import type { RawCatalogProduct, RawCatalogVariant } from "./sync-types";

/**
 * A publish of a realistic catalog through the real queue, sync and ACS client code, with only the
 * network and database simulated. ACS answers the way production measured: an import call takes
 * about 1.3 s from send to "done", and the project allows 100 import calls a minute (more is
 * answered 429). It checks that every product lands, that the import ceiling holds under parallel
 * lanes, and that import calls go out nearly full.
 */

process.env.NEXT_PUBLIC_SUPABASE_URL ??= "https://test.supabase.co";
process.env.SUPABASE_SECRET_KEY ??= "test-key";

const CONNECTION_ID = "22222222-2222-2222-2222-222222222222";
const GOOGLE_IMPORTS_PER_MINUTE = 100;

// ─── Simulated queue and connection row ──────────────────────────────────────
let queue: QueuedMessage[] = [];
let claimed = 0;
let acked = 0;
let archived = 0;
let stored: Record<string, unknown> = {};

vi.mock("@/lib/db/catalog-queue", () => ({
  readCatalogMessages: async (quantity: number) => {
    const batch = queue.splice(0, quantity);
    claimed += batch.length;
    return batch;
  },
  ackCatalogMessages: async (ids: number[]) => {
    acked += ids.length;
    claimed -= ids.length;
  },
  archiveCatalogMessages: async (ids: number[]) => {
    archived += ids.length;
    claimed -= ids.length;
  },
  getCatalogQueueDepth: async () => queue.length + claimed,
  getCatalogQueueDepthForConnection: async () => queue.length + claimed,
}));
vi.mock("@/lib/db/catalog-source-hashes", () => ({ saveSourceHashes: async () => undefined }));
vi.mock("@/lib/db/store-connections", () => ({
  getStoreConnectionById: async () => ({ ...stored }),
  updateCatalogSyncState: async (_id: string, patch: { progress?: number; status?: string }) => {
    if (patch.progress !== undefined) stored.catalogSyncProgress = patch.progress;
    if (patch.status !== undefined) stored.catalogSyncStatus = patch.status;
    return true;
  },
  listConnectionsBySyncStatus: async () => [],
}));
vi.mock("@/lib/db/sizing-runs", () => ({
  getAcsPublishStampId: async () => "publish-run-sim",
  getActiveSizingRun: async () => null,
  listActivePublishingSizingRuns: async () => [],
  updateSizingRun: async () => null,
}));
vi.mock("@/lib/catalog/acs/catalog-reads", () => ({
  retireStaleAcsProducts: async () => 0,
  getAcsProductSourceCategoryIds: async () => [],
  getAcsVariantIds: async () => [],
  markAcsProductOutOfStockIfExists: async () => false,
}));
vi.mock("@/lib/catalog/acs/mirror", () => ({
  mirrorImported: async () => undefined,
  mirrorUntrusted: async () => undefined,
  mirrorAvailability: async () => undefined,
  mirrorDeleted: async () => undefined,
  mirroredIds: async () => null,
}));
vi.mock("@/lib/catalog/acs/auth", () => ({ getAcsAccessToken: async () => "token" }));

// ─── Simulated ACS ───────────────────────────────────────────────────────────
interface ImportCall {
  at: number;
  documents: number;
}
let importCalls: ImportCall[] = [];
let rejected429 = 0;
const operations = new Map<string, number>();

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status });
}

async function fakeAcs(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const url = String(input);
  if (url.endsWith("/products:import")) {
    await delay(300);
    const now = Date.now();
    const recent = importCalls.filter((call) => now - call.at < 60_000).length;
    if (recent >= GOOGLE_IMPORTS_PER_MINUTE) {
      rejected429 += 1;
      return json({ error: "RESOURCE_EXHAUSTED" }, 429);
    }
    const body = JSON.parse(String(init?.body)) as { inputConfig: { productInlineSource: { products: unknown[] } } };
    importCalls.push({ at: now, documents: body.inputConfig.productInlineSource.products.length });
    const name = `projects/p/operations/${importCalls.length}`;
    operations.set(name, now + 1_000);
    return json({ name, done: false });
  }
  const operation = [...operations.keys()].find((name) => url.endsWith(name));
  if (operation) {
    await delay(50);
    return Date.now() >= operations.get(operation)!
      ? json({ name: operation, done: true, response: {} })
      : json({ name: operation, done: false });
  }
  // Attribute registration and anything else the write path touches.
  await delay(50);
  return json({});
}

// ─── Catalog ─────────────────────────────────────────────────────────────────
const SIZES = ["XS", "S", "M", "L", "XL", "XXL"];

function variant(parent: string, size: string): RawCatalogVariant {
  return {
    externalId: `${parent}-${size}`,
    sku: `${parent}-${size}`,
    barcode: null,
    title: size,
    price: 40,
    compareAtPrice: null,
    currency: "USD",
    inStock: true,
    inventoryQuantity: 3,
    imageUrl: "https://cdn.example.com/p.webp",
    selectedOptions: { Size: size },
    weight: null,
    weightUnit: null,
    productUrl: null,
    customFields: {},
  };
}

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
    price: 40,
    currency: "USD",
    inStock: true,
    productUrl: "https://store.example.com/p",
    imageUrl: "https://cdn.example.com/p.webp",
    images: [],
    variantOptions: { Size: SIZES.map((size) => ({ id: size, label: size })) },
    customFields: {},
    updatedAt: null,
    variants: SIZES.map((size) => variant(externalId, size)),
  } as RawCatalogProduct;
}

function enqueue(parents: number): void {
  queue = Array.from({ length: parents }, (_, index) => ({
    msgId: index + 1,
    readCount: 1,
    body: { connectionId: CONNECTION_ID, product: product(`p-${index + 1}`), sourceCategoryIds: ["10"] },
  })) as unknown as QueuedMessage[];
  stored = {
    id: CONNECTION_ID,
    platform: "shopify",
    status: "connected",
    selectedCategoryIds: ["10"],
    categories: [{ id: "10", name: "Men", productCount: parents, parentId: null }],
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
    catalogSyncTotal: parents,
    catalogSyncProgress: 0,
    catalogSyncStatus: "indexing",
  };
}

const { drainCatalogQueue } = await import("./process-queue");
const { resetImportSlotsForTests } = await import("./acs/client");

/** Drains until the queue is empty, the way the worker loop calls `drainCatalogQueue` again. */
async function publish(): Promise<{ seconds: number; failed: number }> {
  const started = Date.now();
  let failed = 0;
  while (queue.length + claimed > 0) {
    let done = false;
    const pass = drainCatalogQueue().then((result) => {
      failed += result.failed;
      done = true;
    });
    while (!done) await vi.advanceTimersByTimeAsync(100);
    await pass;
  }
  return { seconds: (Date.now() - started) / 1000, failed };
}

/** Set SIM_REPORT=1 to print what a run measured. */
function report(label: string, seconds: number, documents: number): void {
  if (!process.env.SIM_REPORT) return;
  process.stdout.write(
    `[sim] ${label}: ${documents} documents in ${importCalls.length} import calls (${(documents / importCalls.length).toFixed(1)} per call), ${seconds.toFixed(1)} s simulated, ${Math.round(documents / (seconds / 60))} documents/min, busiest minute ${busiestMinute()} calls, ${rejected429} quota errors
`,
  );
}

function busiestMinute(): number {
  let peak = 0;
  for (const call of importCalls) {
    peak = Math.max(peak, importCalls.filter((other) => other.at >= call.at && other.at - call.at < 60_000).length);
  }
  return peak;
}

beforeEach(() => {
  vi.useFakeTimers();
  process.env.ACS_PROJECT_ID = "test-project";
  // One process holding the whole project quota to itself. Production splits it across instances
  // (the default ceiling is the quota divided by the instance maximum); this measures what one
  // process does with a 60-a-minute share.
  process.env.ACS_IMPORTS_PER_MINUTE = "60";
  delete process.env.CATALOG_DRAIN_CONCURRENCY;
  resetImportSlotsForTests();
  importCalls = [];
  rejected429 = 0;
  operations.clear();
  claimed = 0;
  acked = 0;
  archived = 0;
  vi.spyOn(global, "fetch").mockImplementation(fakeAcs);
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "log").mockImplementation(() => {});
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("publish throughput (simulated ACS)", () => {
  it("writes a 450-product catalog completely, with full import calls and no quota errors", async () => {
    enqueue(450);

    const { seconds, failed } = await publish();
    const documents = importCalls.reduce((sum, call) => sum + call.documents, 0);

    report("450 products", seconds, documents);
    expect(failed).toBe(0);
    expect(archived).toBe(0);
    expect(acked).toBe(450);
    expect(stored.catalogSyncProgress).toBe(450);
    // One PRIMARY plus six sizes per product.
    expect(documents).toBe(450 * 7);
    expect(rejected429).toBe(0);
    expect(documents / importCalls.length).toBeGreaterThanOrEqual(90);
    expect(seconds).toBeLessThan(60);
  });

  it("holds the import ceiling across lanes on a large catalog, and still writes every product", async () => {
    enqueue(3_000);

    const { seconds, failed } = await publish();
    const documents = importCalls.reduce((sum, call) => sum + call.documents, 0);

    report("3,000 products", seconds, documents);
    expect(failed).toBe(0);
    expect(stored.catalogSyncProgress).toBe(3_000);
    expect(documents).toBe(3_000 * 7);
    expect(rejected429).toBe(0);
    expect(busiestMinute()).toBeLessThanOrEqual(60);
    // 21,000 documents in nearly full calls is about 215 calls: under four minutes at 60 a minute.
    expect(seconds).toBeLessThan(4 * 60);
    // Today's measured best is about 1,540 documents a minute.
    expect(documents / (seconds / 60)).toBeGreaterThan(1_540 * 3);
  }, 60_000);
});
