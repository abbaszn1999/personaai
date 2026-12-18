import { afterEach, describe, expect, it, vi } from "vitest";
import {
  getShopifyCollections,
  getShopifyVendors,
  listShopifyCatalogIdsPage,
  listShopifyCatalogPage,
  listShopifyCollectionStates,
  listShopifyCollectionTitles,
  mapShopifyWebhookProduct,
  resolveShopifyCartVariantId,
} from "./client";

afterEach(() => {
  vi.unstubAllGlobals();
});

/**
 * Covers `toShopifyBuiltInFields` through the one exported entry point that exercises it — the
 * webhook mapper takes Shopify's REST product shape, which is what a real store's product webhook
 * actually delivers.
 */
describe("mapShopifyWebhookProduct", () => {
  const domain = "test-store.myshopify.com";
  const basePayload = {
    id: 900,
    title: "Relaxed Fit Linen Shirt",
  };

  it("surfaces tags and the first variant's compare-at price as field.* custom columns", () => {
    const product = mapShopifyWebhookProduct(
      {
        ...basePayload,
        tags: "Sale, New In, ",
        variants: [{ id: 1, price: "68.00", compare_at_price: "78.00" }],
      },
      domain
    );

    expect(product?.customFields).toEqual({
      "field.tags": "Sale, New In",
      "field.compare_at_price": "78.00",
    });
  });

  it("omits a built-in field entirely rather than writing an empty column when the store has nothing to say", () => {
    const product = mapShopifyWebhookProduct(basePayload, domain);
    expect(product?.customFields).toEqual({});
  });

  it("omits compare-at price when it is null, without dropping tags", () => {
    const product = mapShopifyWebhookProduct(
      { ...basePayload, tags: "Sale", variants: [{ id: 1, price: "68.00", compare_at_price: null }] },
      domain
    );

    expect(product?.customFields).toEqual({ "field.tags": "Sale" });
  });
});

describe("Shopify Admin GraphQL 2026-07 compatibility", () => {
  it("computes throttle recovery from the rejected query's requested cost", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({
      errors: [{ message: "Throttled", extensions: { code: "THROTTLED" } }],
      extensions: {
        cost: {
          requestedQueryCost: 100,
          throttleStatus: { currentlyAvailable: 50, maximumAvailable: 1000, restoreRate: 50 },
        },
      },
    })));

    await expect(
      listShopifyCatalogPage("store.myshopify.com", "token", { pageSize: 5 }),
    ).rejects.toMatchObject({
      throttled: true,
      retryAfterMs: 1000,
    });
  });

  it.each([
    { name: "its internal error, sent with a 200", status: 200, body: { errors: [{ message: "Internal error. Looks like something went wrong on our end.", extensions: { code: "INTERNAL_SERVER_ERROR" } }] }, transient: true },
    { name: "a 502 page", status: 502, body: "<html>Bad gateway</html>", transient: true },
    { name: "a query it rejects", status: 200, body: { errors: [{ message: "Field 'x' doesn't exist", extensions: { code: "undefinedField" } }] }, transient: false },
    { name: "a refused token", status: 401, body: { errors: "[API] Invalid API key" }, transient: false },
  ])("says whether asking again is worth it: $name", async ({ status, body, transient }) => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(typeof body === "string" ? body : JSON.stringify(body), { status })));
    await expect(listShopifyCatalogIdsPage("shop.myshopify.com", "token", {})).rejects.toMatchObject({ name: "ShopifyApiError", transient, throttled: false });
  });

  it("loads collection counts in paginated GraphQL responses without per-collection REST calls", async () => {
    const fetchMock = vi.fn(async (_url: string, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body)) as {
        query: string;
        variables: { after: string | null };
      };
      expect(body.query).toContain("productsCount { count }");
      expect(body.query).toContain("ruleSet { appliedDisjunctively }");

      const secondPage = body.variables.after === "page-2";
      return Response.json({
        data: {
          collections: {
            nodes: secondPage
              ? [{
                  legacyResourceId: "3",
                  title: "Sale",
                  handle: "sale",
                  productsCount: { count: 91 },
                  ruleSet: { appliedDisjunctively: true },
                }]
              : [
                  {
                    legacyResourceId: "1",
                    title: "Women",
                    handle: "women",
                    productsCount: { count: 1200 },
                    ruleSet: null,
                  },
                  {
                    legacyResourceId: "2",
                    title: "New In",
                    handle: "new-in",
                    productsCount: { count: 204 },
                    ruleSet: { appliedDisjunctively: false },
                  },
                ],
            pageInfo: secondPage
              ? { hasNextPage: false, endCursor: null }
              : { hasNextPage: true, endCursor: "page-2" },
          },
        },
      });
    });
    vi.stubGlobal("fetch", fetchMock);

    await expect(getShopifyCollections("store.myshopify.com", "token")).resolves.toEqual([
      { id: "1", name: "Women", handle: "women", collectionType: "custom", productCount: 1200 },
      { id: "2", name: "New In", handle: "new-in", collectionType: "smart", productCount: 204 },
      { id: "3", name: "Sale", handle: "sale", collectionType: "smart", productCount: 91 },
    ]);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("reads only active product titles of a collection for AI matching", async () => {
    const fetchMock = vi.fn(async (_url: string, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body)) as { query: string; variables: Record<string, unknown> };
      expect(body.query).toContain("nodes { title status }");
      expect(body.query).not.toContain("variants");
      expect(body.variables).toEqual({ id: "gid://shopify/Collection/42", first: 30 });
      return Response.json({
        data: {
          collection: {
            products: {
              nodes: [
                { title: "Linen Shirt", status: "ACTIVE" },
                { title: "Old Draft", status: "DRAFT" },
                { title: null, status: "ACTIVE" },
              ],
            },
          },
        },
      });
    });
    vi.stubGlobal("fetch", fetchMock);

    await expect(listShopifyCollectionTitles("store.myshopify.com", "token", "42", 30)).resolves.toEqual(["Linen Shirt"]);
  });

  it("reads product vendors without the unsupported after argument", async () => {
    const fetchMock = vi.fn(async (_url: string, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body)) as { query: string; variables: Record<string, unknown> };
      expect(body.query).toContain("productVendors(first: 250)");
      expect(body.query).not.toContain("after:");
      expect(body.variables).toEqual({});
      return Response.json({
        data: { shop: { productVendors: { edges: [{ node: "Nike" }, { node: "Local Label" }] } } },
      });
    });
    vi.stubGlobal("fetch", fetchMock);

    await expect(getShopifyVendors("store.myshopify.com", "token")).resolves.toEqual(["Nike", "Local Label"]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("reads variant weight from inventoryItem.measurement instead of removed variant fields", async () => {
    const fetchMock = vi.fn(async (_url: string, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body)) as { query: string };
      expect(body.query).toContain("inventoryItem");
      expect(body.query).toContain("weight { value unit }");
      expect(body.query).not.toMatch(/selectedOptions \{ name value \}\s+weight\s+weightUnit/);

      return Response.json({
        data: {
          products: {
            nodes: [{
              id: "gid://shopify/Product/1",
              handle: "linen-shirt",
              title: "Linen Shirt",
              descriptionHtml: "",
              vendor: "Acme",
              productType: "Shirts",
              status: "ACTIVE",
              createdAt: "2026-01-01T00:00:00Z",
              updatedAt: "2026-01-02T00:00:00Z",
              publishedAt: "2026-01-01T00:00:00Z",
              onlineStoreUrl: null,
              templateSuffix: null,
              totalInventory: 4,
              seo: { title: null, description: null },
              tags: [],
              featuredImage: null,
              images: { nodes: [] },
              priceRangeV2: { minVariantPrice: { amount: "49.00", currencyCode: "USD" } },
              variants: {
                nodes: [{
                  id: "gid://shopify/ProductVariant/2",
                  title: "Medium",
                  sku: "SHIRT-M",
                  barcode: null,
                  price: "49.00",
                  compareAtPrice: null,
                  availableForSale: true,
                  inventoryQuantity: 4,
                  image: null,
                  selectedOptions: [{ name: "Size", value: "M" }],
                  inventoryItem: { measurement: { weight: { value: 0.4, unit: "KILOGRAMS" } } },
                }],
              },
              collections: { nodes: [] },
            }],
            pageInfo: { hasNextPage: false, endCursor: null },
          },
        },
      });
    });
    vi.stubGlobal("fetch", fetchMock);

    const page = await listShopifyCatalogPage("store.myshopify.com", "token", { pageSize: 1 });

    expect(page.products[0]?.variants[0]).toEqual(
      expect.objectContaining({ weight: 0.4, weightUnit: "KILOGRAMS" })
    );
  });
});

describe("listShopifyCollectionStates", () => {
  it("asks 250 collections at a time, and leaves out the ones that are gone", async () => {
    const fetchMock = vi.fn(async (_url: string, init?: RequestInit) => {
      const ids = (JSON.parse(String(init?.body)).variables as { ids: string[] }).ids;
      return Response.json({
        data: {
          nodes: ids.map((gid, index) => {
            const id = gid.split("/").pop()!;
            if (id === "7") return null;
            return { legacyResourceId: id, updatedAt: `2026-12-${String(10 + (index % 9)).padStart(2, "0")}T08:00:00Z`, ruleSet: index % 2 ? null : { appliedDisjunctively: false }, productsCount: { count: index } };
          }),
        },
      });
    });
    vi.stubGlobal("fetch", fetchMock);
    const ids = Array.from({ length: 300 }, (_, index) => String(index));

    const states = await listShopifyCollectionStates("shop.myshopify.com", "token", ids);

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect((JSON.parse(String(fetchMock.mock.calls[0]![1]!.body)).variables as { ids: string[] }).ids).toHaveLength(250);
    expect(states).toHaveLength(299);
    expect(states.find((state) => state.id === "7")).toBeUndefined();
    expect(states[0]).toEqual({ id: "0", updatedAt: "2026-12-10T08:00:00Z", automatic: true, productsCount: 0 });
    expect(states[1]).toMatchObject({ id: "1", automatic: false, productsCount: 1 });
  });

  it("fails rather than answer for collections it could not ask about", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ errors: [{ message: "Internal error. Looks like something went wrong on our end." }] })));
    await expect(listShopifyCollectionStates("shop.myshopify.com", "token", ["1"])).rejects.toThrow("Internal error");
  });
});

describe("resolveShopifyCartVariantId", () => {
  const product = {
    id: 7,
    options: [
      { name: "Color", position: 1 },
      { name: "Size", position: 2 },
    ],
    variants: [
      { id: 101, option1: "White", option2: "M", inventory_quantity: 4 },
      { id: 102, option1: "Navy", option2: "S", inventory_quantity: 2 },
      { id: 103, option1: "Navy", option2: "M", inventory_quantity: 0 },
      { id: 104, option1: "Navy", option2: "L", inventory_quantity: 3 },
    ],
  };

  const resolve = (sizes: string[], colors: string[] = []) => {
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ product })));
    return resolveShopifyCartVariantId("store.myshopify.com", "token", "gid://shopify/Product/7", sizes, colors);
  };

  it("adds the shopper's fitting size in the colour they asked for", async () => {
    await expect(resolve(["M", "L"], ["NAVY"])).resolves.toBe(104);
  });

  it("adds the best fitting size in any colour when the shopper named none", async () => {
    await expect(resolve(["M", "L"])).resolves.toBe(101);
  });

  it("refuses with the size and colour rather than add another colour", async () => {
    await expect(resolve(["M"], ["Navy"])).rejects.toMatchObject({
      status: 409,
      message: "Size M in Navy just sold out for this item.",
    });
  });
});
