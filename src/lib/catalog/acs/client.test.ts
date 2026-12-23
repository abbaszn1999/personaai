import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  acquireImportSlot,
  deleteProduct,
  getProduct,
  importProducts,
  listProducts,
  patchProduct,
  resetImportSlotsForTests,
  searchProducts,
} from "./client";
import type { AcsProduct } from "./types";
import { createSessionMeter, type SessionMeter } from "@/lib/billing/session-meter";
import { ACS_SEARCH_NANOS } from "@/lib/billing/pricing";

const auth = vi.hoisted(() => ({ getAcsAccessToken: vi.fn(() => Promise.resolve("test-token")) }));
vi.mock("./auth", () => ({ getAcsAccessToken: auth.getAcsAccessToken }));
// The catalog copy is kept in the database, not in ACS: without this, its writes went through the
// mocked fetch below (counted as ACS calls) or to whatever database the environment named.
vi.mock("./mirror", () => ({
  mirrorImported: vi.fn(async () => undefined),
  mirrorUntrusted: vi.fn(async () => undefined),
  mirrorAvailability: vi.fn(async () => undefined),
  mirrorDeleted: vi.fn(async () => undefined),
}));

const CONNECTION_ID = "11111111-1111-1111-1111-111111111111";
const originalProjectId = process.env.ACS_PROJECT_ID;

function mockFetch() {
  return vi.spyOn(global, "fetch").mockResolvedValue(new Response(JSON.stringify({ results: [] }), { status: 200 }));
}

function bodyOf(fetchSpy: ReturnType<typeof mockFetch>): Record<string, unknown> {
  return JSON.parse(String(fetchSpy.mock.calls[0][1]?.body));
}

describe("searchProducts request body", () => {
  beforeEach(() => {
    process.env.ACS_PROJECT_ID = "test-project";
  });

  afterEach(() => {
    if (originalProjectId) process.env.ACS_PROJECT_ID = originalProjectId;
    else delete process.env.ACS_PROJECT_ID;
    vi.restoreAllMocks();
  });

  it("always asks for automatic query expansion", async () => {
    const fetchSpy = mockFetch();

    await searchProducts({ connectionId: CONNECTION_ID, categoryScope: ["424"], visitorId: "v1", query: "black jacket" });

    // ACS defaults this to DISABLED, which makes a query strictly conjunctive: every extra word
    // narrows, and one word missing from the catalog empties the result set. Retrieval sends a
    // written description rather than a keyword phrase, so the default returns nothing for
    // essentially every real query. Measured on a live catalog, a descriptive paragraph went from
    // 0 results to 54 with this set.
    expect(bodyOf(fetchSpy).queryExpansionSpec).toEqual({ condition: "AUTO", pinUnexpandedResults: true });
  });

  it("pins unexpanded results so widening only ever adds to the tail", async () => {
    const fetchSpy = mockFetch();

    await searchProducts({ connectionId: CONNECTION_ID, categoryScope: ["424"], visitorId: "v1", query: "black jacket" });

    // Without pinning, a query with good exact matches can have them reordered below expanded
    // ones — expansion would then cost precision on the queries that were already working.
    const spec = bodyOf(fetchSpy).queryExpansionSpec as { pinUnexpandedResults: boolean };
    expect(spec.pinUnexpandedResults).toBe(true);
  });

  it("still sends both isolation clauses alongside the expansion spec", async () => {
    const fetchSpy = mockFetch();

    await searchProducts({ connectionId: CONNECTION_ID, categoryScope: ["424", "441"], visitorId: "v1" });

    const filter = String(bodyOf(fetchSpy).filter);
    expect(filter).toContain(`attributes.merchant_id: ANY("${CONNECTION_ID}")`);
    expect(filter).toContain('categories: ANY("424","441")');
  });
});

describe("single-product resource paths", () => {
  const shopifyId = `${CONNECTION_ID}_gid://shopify/Product/10313039249650`;
  const encodedId = encodeURIComponent(shopifyId);

  beforeEach(() => {
    process.env.ACS_PROJECT_ID = "test-project";
  });

  afterEach(() => {
    if (originalProjectId) process.env.ACS_PROJECT_ID = originalProjectId;
    else delete process.env.ACS_PROJECT_ID;
    vi.restoreAllMocks();
  });

  it.each([
    ["get", () => getProduct(shopifyId)],
    ["patch", () => patchProduct({ id: shopifyId, availability: "OUT_OF_STOCK" }, ["availability"])],
    ["delete", () => deleteProduct(shopifyId)],
  ])("URL-encodes a Shopify GID for %s", async (_operation, request) => {
    const fetchSpy = mockFetch();

    await request();

    const url = String(fetchSpy.mock.calls[0][0]);
    expect(url).toContain(`/products/${encodedId}`);
    expect(url).not.toContain("gid://");
  });

  it("lists a product's variants with ProductService's own filter, encoded in the query", async () => {
    const fetchSpy = mockFetch();

    await listProducts(undefined, { readMask: "id", filter: `primary_product_id = "${shopifyId}"` });

    const url = new URL(String(fetchSpy.mock.calls[0][0]));
    expect(url.pathname).toMatch(/\/branches\/0\/products$/);
    expect(url.searchParams.get("filter")).toBe(`primary_product_id = "${shopifyId}"`);
    expect(url.searchParams.get("readMask")).toBe("id");
  });
});

function json(body: unknown, status = 200, headers?: HeadersInit): Response {
  return new Response(JSON.stringify(body), { status, headers });
}

function search() {
  return searchProducts({ connectionId: CONNECTION_ID, categoryScope: ["424"], visitorId: "v1", query: "q" });
}

describe("acsFetch retries", () => {
  beforeEach(() => {
    process.env.ACS_PROJECT_ID = "test-project";
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    if (originalProjectId) process.env.ACS_PROJECT_ID = originalProjectId;
    else delete process.env.ACS_PROJECT_ID;
    vi.restoreAllMocks();
  });

  it("retries a throttled request instead of surfacing the 429", async () => {
    const fetchSpy = vi
      .spyOn(global, "fetch")
      .mockResolvedValueOnce(json({ error: "quota" }, 429))
      .mockResolvedValue(json({ results: [] }));

    const pending = search();
    await vi.runAllTimersAsync();
    await pending;

    // The caller that most needs this is the backfill's category read: it cannot tell a throttled
    // read from a product that does not exist, and acts destructively on the difference.
    expect(fetchSpy).toHaveBeenCalledTimes(2);
  });

  it("gives up after a bounded number of attempts rather than retrying forever", async () => {
    // A fresh Response per call: a body can only be read once.
    const fetchSpy = vi.spyOn(global, "fetch").mockImplementation(() => Promise.resolve(json({ error: "quota" }, 429)));

    const rejection = expect(search()).rejects.toThrow(/429/);
    await vi.runAllTimersAsync();
    await rejection;

    expect(fetchSpy).toHaveBeenCalledTimes(4);
  });

  it("honours a Retry-After header over its own backoff", async () => {
    vi.spyOn(global, "fetch")
      .mockResolvedValueOnce(json({ error: "quota" }, 429, { "retry-after": "5" }))
      .mockResolvedValue(json({ results: [] }));
    const sleepSpy = vi.spyOn(global, "setTimeout");

    const pending = search();
    await vi.runAllTimersAsync();
    await pending;

    expect(sleepSpy).toHaveBeenCalledWith(expect.any(Function), 5000);
  });

  it("does not retry a request the server rejected on its merits", async () => {
    const fetchSpy = vi.spyOn(global, "fetch").mockResolvedValue(json({ error: "bad filter" }, 400));

    const rejection = expect(search()).rejects.toThrow(/400/);
    await vi.runAllTimersAsync();
    await rejection;

    expect(fetchSpy).toHaveBeenCalledTimes(1);
  });

  it("resends a delete whose connection dropped, since deleting twice changes nothing", async () => {
    const fetchSpy = vi
      .spyOn(global, "fetch")
      .mockRejectedValueOnce(new TypeError("fetch failed"))
      .mockResolvedValue(json({}));

    const pending = deleteProduct(`${CONNECTION_ID}_a`);
    await vi.runAllTimersAsync();

    await expect(pending).resolves.toBe(true);
    expect(fetchSpy).toHaveBeenCalledTimes(2);
  });

  it("does not resend a write whose connection dropped, since it may have landed", async () => {
    const fetchSpy = vi.spyOn(global, "fetch").mockRejectedValue(new TypeError("fetch failed"));

    const rejection = expect(patchProduct({ id: `${CONNECTION_ID}_a`, availability: "OUT_OF_STOCK" })).rejects.toThrow("fetch failed");
    await vi.runAllTimersAsync();
    await rejection;

    expect(fetchSpy).toHaveBeenCalledTimes(1);
  });

  it("retries any request whose access token could not be fetched, since nothing reached ACS", async () => {
    auth.getAcsAccessToken.mockRejectedValueOnce(new Error("Client network socket disconnected"));
    const fetchSpy = vi.spyOn(global, "fetch").mockResolvedValue(json({}));

    const pending = patchProduct({ id: `${CONNECTION_ID}_a`, availability: "OUT_OF_STOCK" });
    await vi.runAllTimersAsync();

    await expect(pending).resolves.toBeUndefined();
    expect(fetchSpy).toHaveBeenCalledTimes(1);
  });

  it("resends a search whose connection dropped, since a search only reads", async () => {
    const fetchSpy = vi
      .spyOn(global, "fetch")
      .mockRejectedValueOnce(new TypeError("fetch failed"))
      .mockResolvedValue(json({ results: [] }));

    const pending = search();
    await vi.runAllTimersAsync();

    await expect(pending).resolves.toEqual({ results: [] });
    expect(fetchSpy).toHaveBeenCalledTimes(2);
  });
});

describe("search charges", () => {
  const meteredSearch = (meter: SessionMeter, visitorId = "v1") =>
    searchProducts({ connectionId: CONNECTION_ID, categoryScope: ["424"], visitorId, query: "q", meter });

  beforeEach(() => {
    process.env.ACS_PROJECT_ID = "test-project";
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    if (originalProjectId) process.env.ACS_PROJECT_ID = originalProjectId;
    else delete process.env.ACS_PROJECT_ID;
    vi.restoreAllMocks();
  });

  it("charges one unit for a search that answered", async () => {
    mockFetch();
    const meter = createSessionMeter();

    await meteredSearch(meter);

    expect(meter.acsSearches).toBe(1);
    expect(meter.nanos).toBe(ACS_SEARCH_NANOS);
  });

  it("charges both runs of a search whose first attempt dropped on the way back", async () => {
    vi.spyOn(global, "fetch")
      .mockRejectedValueOnce(new DOMException("The operation timed out.", "TimeoutError"))
      .mockResolvedValue(json({ results: [] }));
    const meter = createSessionMeter();

    const pending = meteredSearch(meter);
    await vi.runAllTimersAsync();
    await pending;

    expect(meter.acsSearches).toBe(2);
  });

  it("charges a search that timed out on every attempt, since Google may have run each one", async () => {
    vi.spyOn(global, "fetch").mockRejectedValue(new DOMException("The operation timed out.", "TimeoutError"));
    const meter = createSessionMeter();

    const rejection = expect(meteredSearch(meter)).rejects.toThrow(/timed out/);
    await vi.runAllTimersAsync();
    await rejection;

    expect(meter.acsSearches).toBe(2);
  });

  it("does not charge attempts Google rejected", async () => {
    vi.spyOn(global, "fetch")
      .mockResolvedValueOnce(json({ error: "quota" }, 429))
      .mockResolvedValue(json({ results: [] }));
    const meter = createSessionMeter();

    const pending = meteredSearch(meter);
    await vi.runAllTimersAsync();
    await pending;

    expect(meter.acsSearches).toBe(1);
  });

  it("never charges a system visitor", async () => {
    mockFetch();
    const meter = createSessionMeter();

    await meteredSearch(meter, "system:probe");

    expect(meter.acsSearches).toBe(0);
    expect(meter.nanos).toBe(0);
  });
});

describe("importProducts", () => {
  const products = [{ id: "p-1", title: "Shirt", categories: ["Men"] }] as AcsProduct[];

  beforeEach(() => {
    process.env.ACS_PROJECT_ID = "test-project";
    vi.useFakeTimers();
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.useRealTimers();
    if (originalProjectId) process.env.ACS_PROJECT_ID = originalProjectId;
    else delete process.env.ACS_PROJECT_ID;
    vi.restoreAllMocks();
  });

  it("polls the import operation until it reports done", async () => {
    const fetchSpy = vi
      .spyOn(global, "fetch")
      .mockResolvedValueOnce(json({ name: "projects/p/operations/1", done: false }))
      .mockResolvedValueOnce(json({ name: "projects/p/operations/1", done: false }))
      .mockResolvedValue(json({ name: "projects/p/operations/1", done: true, response: {} }));

    const pending = importProducts(products);
    await vi.runAllTimersAsync();
    await pending;

    expect(fetchSpy).toHaveBeenCalledTimes(3);
    expect(String(fetchSpy.mock.calls[1][0])).toContain("projects/p/operations/1");
  });

  it("throws when the operation finishes in error, so the batch is not counted as indexed", async () => {
    vi.spyOn(global, "fetch").mockResolvedValue(
      json({ name: "projects/p/operations/1", done: true, error: { message: "invalid product" } })
    );

    // Accepting the initial 202 was what let catalog_sync_progress report a full count over an
    // index that had taken nothing.
    const rejection = expect(importProducts(products)).rejects.toThrow(/invalid product/);
    await vi.runAllTimersAsync();
    await rejection;
  });

  it("logs per-product rejections without failing the batch they arrived with", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(global, "fetch").mockResolvedValue(
      json({
        name: "projects/p/operations/1",
        done: true,
        response: { errorSamples: [{ message: "missing title" }] },
      })
    );

    const pending = importProducts(products);
    await vi.runAllTimersAsync();
    await pending;

    // ACS already indexed the rest of the batch; failing here would retry and eventually discard
    // hundreds of good products because of one malformed one.
    expect(errorSpy).toHaveBeenCalledWith(expect.stringContaining("rejected 1 product(s)"), ["missing title"]);
  });
});

describe("acquireImportSlot", () => {
  const originalLimit = process.env.ACS_IMPORTS_PER_MINUTE;

  beforeEach(() => {
    vi.useFakeTimers();
    resetImportSlotsForTests();
    process.env.ACS_IMPORTS_PER_MINUTE = "2";
  });

  afterEach(() => {
    vi.useRealTimers();
    resetImportSlotsForTests();
    if (originalProjectId) process.env.ACS_PROJECT_ID = originalProjectId;
    else delete process.env.ACS_PROJECT_ID;
    if (originalLimit) process.env.ACS_IMPORTS_PER_MINUTE = originalLimit;
    else delete process.env.ACS_IMPORTS_PER_MINUTE;
  });

  it("holds the call past the per-minute ceiling until the oldest one leaves the window", async () => {
    const granted: number[] = [];
    void acquireImportSlot().then(() => granted.push(1));
    void acquireImportSlot().then(() => granted.push(2));
    void acquireImportSlot().then(() => granted.push(3));

    await vi.advanceTimersByTimeAsync(0);
    expect(granted).toEqual([1, 2]);

    await vi.advanceTimersByTimeAsync(59_999);
    expect(granted).toEqual([1, 2]);

    await vi.advanceTimersByTimeAsync(1);
    expect(granted).toEqual([1, 2, 3]);
  });

  it("takes every import call through the ceiling", async () => {
    process.env.ACS_PROJECT_ID = "test-project";
    process.env.ACS_IMPORTS_PER_MINUTE = "1";
    const fetchSpy = vi
      .spyOn(global, "fetch")
      .mockImplementation(async () => json({ name: "projects/p/operations/1", done: true, response: {} }));
    const products = Array.from({ length: 150 }, (_, index) => ({
      id: `p-${index}`,
      title: "Shirt",
      categories: ["Men"],
    })) as AcsProduct[];

    const pending = importProducts(products);
    await vi.advanceTimersByTimeAsync(0);
    // 150 documents are two import calls; the second waits for the next minute.
    expect(fetchSpy).toHaveBeenCalledTimes(1);

    await vi.advanceTimersByTimeAsync(60_000);
    await pending;
    expect(fetchSpy).toHaveBeenCalledTimes(2);
    vi.restoreAllMocks();
  });
});
