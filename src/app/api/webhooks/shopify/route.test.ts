import { beforeEach, describe, expect, it, vi } from "vitest";
import type { StoreConnectionRow } from "@/lib/db/store-connections";
import { POST } from "./route";

vi.mock("@/lib/catalog/index-product", () => ({ indexProductIfInScope: vi.fn() }));
vi.mock("@/lib/catalog/acs/sync", () => ({ markAcsProductOutOfStock: vi.fn() }));
vi.mock("@/lib/db/sync-new-products", () => ({ markSyncProductsRemoved: vi.fn() }));
vi.mock("@/lib/db/store-connections", () => ({ getStoreConnectionsByStoreUrl: vi.fn() }));
vi.mock("@/lib/catalog/path-config/rebuild", () => ({ markPathConfigStale: vi.fn() }));
vi.mock("@/lib/catalog/catalog-change", () => ({ noteStoreProductChanged: vi.fn() }));
vi.mock("@/lib/attribution/apply-shopify-order", () => ({ applyShopifyOrderTopic: vi.fn() }));
vi.mock("@/lib/shopify/client", () => ({
  mapShopifyWebhookProduct: vi.fn(),
  normalizeShopifyDomain: (value: string) => value,
}));
vi.mock("@/lib/utils/crypto", () => ({ decodeCredentials: vi.fn(() => ({ clientSecret: "secret" })) }));
vi.mock("@/lib/utils/internal-auth", () => ({ verifyHmacSignature: vi.fn(() => true) }));
const awaitingOwnProject = vi.hoisted(() => vi.fn<(connectionId: string) => Promise<boolean>>(async () => false));
vi.mock("@/lib/catalog/acs/routing", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/catalog/acs/routing")>()),
  awaitingOwnProject: (id: string) => awaitingOwnProject(id),
}));

import { indexProductIfInScope } from "@/lib/catalog/index-product";
import { markAcsProductOutOfStock } from "@/lib/catalog/acs/sync";
import { getStoreConnectionsByStoreUrl } from "@/lib/db/store-connections";
import { applyShopifyOrderTopic } from "@/lib/attribution/apply-shopify-order";
import { mapShopifyWebhookProduct } from "@/lib/shopify/client";
import { verifyHmacSignature } from "@/lib/utils/internal-auth";
import { markPathConfigStale } from "@/lib/catalog/path-config/rebuild";
import { webhookWorkIdle } from "@/lib/catalog/webhook-work";

const connection = {
  id: "connection-1",
  storeUrl: "shop.myshopify.com",
  apiKeyEncrypted: "encrypted",
} as unknown as StoreConnectionRow;

function delivery(topic: string, payload: unknown = { id: 1 }): Request {
  return new Request("http://localhost/api/webhooks/shopify", {
    method: "POST",
    headers: {
      "x-shopify-shop-domain": "shop.myshopify.com",
      "x-shopify-topic": topic,
      "x-shopify-hmac-sha256": "sig",
    },
    body: JSON.stringify(payload),
  });
}

describe("POST /api/webhooks/shopify", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getStoreConnectionsByStoreUrl).mockResolvedValue([connection]);
    vi.mocked(verifyHmacSignature).mockReturnValue(true);
    vi.mocked(mapShopifyWebhookProduct).mockReturnValue({ externalId: "gid://shopify/Product/1" } as never);
    vi.mocked(indexProductIfInScope).mockResolvedValue("indexed" as never);
    awaitingOwnProject.mockReset().mockResolvedValue(false);
  });

  it("leaves a store still waiting for its own Google project alone: its first publish carries every product", async () => {
    awaitingOwnProject.mockResolvedValue(true);

    const update = await POST(delivery("products/update"));
    const removal = await POST(delivery("products/delete"));
    await webhookWorkIdle("connection-1");

    expect(update.status).toBe(200);
    expect(await update.json()).toEqual({ ignored: "waiting for its Google project" });
    expect(removal.status).toBe(200);
    expect(indexProductIfInScope).not.toHaveBeenCalled();
    expect(markAcsProductOutOfStock).not.toHaveBeenCalled();
  });

  it("still records a waiting store's sales", async () => {
    awaitingOwnProject.mockResolvedValue(true);
    const response = await POST(delivery("orders/paid", { id: 99 }));
    expect(response.status).toBe(200);
    expect(applyShopifyOrderTopic).toHaveBeenCalledWith(connection, "orders/paid", { id: 99 });
  });

  it.each(["orders/paid", "orders/cancelled", "refunds/create"])(
    "routes %s to sales attribution and never to the catalog",
    async (topic) => {
      const response = await POST(delivery(topic, { id: 99 }));

      expect(response.status).toBe(200);
      expect(applyShopifyOrderTopic).toHaveBeenCalledWith(connection, topic, { id: 99 });
      expect(mapShopifyWebhookProduct).not.toHaveBeenCalled();
      expect(indexProductIfInScope).not.toHaveBeenCalled();
    },
  );

  it("returns 500 when attribution fails so Shopify retries the delivery", async () => {
    vi.mocked(applyShopifyOrderTopic).mockRejectedValue(new Error("db down"));
    vi.spyOn(console, "error").mockImplementation(() => undefined);

    const response = await POST(delivery("orders/paid"));

    expect(response.status).toBe(500);
  });

  it("still indexes product updates, in the background after answering", async () => {
    const response = await POST(delivery("products/update"));

    expect(response.status).toBe(200);
    await webhookWorkIdle("connection-1");
    expect(indexProductIfInScope).toHaveBeenCalled();
    expect(markPathConfigStale).toHaveBeenCalledWith("connection-1");
    expect(applyShopifyOrderTopic).not.toHaveBeenCalled();
  });

  it("answers Shopify before the product work finishes", async () => {
    let finish!: () => void;
    vi.mocked(indexProductIfInScope).mockReturnValue(new Promise((resolve) => { finish = () => resolve("indexed" as never); }));

    const response = await POST(delivery("products/update"));

    expect(response.status).toBe(200);
    expect(markPathConfigStale).not.toHaveBeenCalled();
    finish();
    await webhookWorkIdle("connection-1");
    expect(markPathConfigStale).toHaveBeenCalled();
  });

  it("processes a burst a few at a time and writes a repeatedly updated product once, with its latest payload", async () => {
    let active = 0;
    let peak = 0;
    const seen: string[] = [];
    vi.mocked(indexProductIfInScope).mockImplementation(async (_connection, product) => {
      active += 1;
      peak = Math.max(peak, active);
      await new Promise((resolve) => setTimeout(resolve, 2));
      seen.push((product as { externalId: string; title: string }).title);
      active -= 1;
      return "indexed" as never;
    });
    let n = 0;
    vi.mocked(mapShopifyWebhookProduct).mockImplementation((payload) => {
      const { id, v } = payload as { id: number; v: number };
      n += 1;
      return { externalId: `gid://shopify/Product/${id}`, title: `${id}@${v}` } as never;
    });

    const deliveries = [];
    for (let id = 1; id <= 6; id++) deliveries.push(POST(delivery("products/update", { id, v: 1 })));
    // Product 6 is edited twice more before its turn comes.
    deliveries.push(POST(delivery("products/update", { id: 6, v: 2 })));
    deliveries.push(POST(delivery("products/update", { id: 6, v: 3 })));
    await Promise.all(deliveries);
    await webhookWorkIdle("connection-1");

    expect(n).toBe(8);
    expect(peak).toBeLessThanOrEqual(2);
    expect(seen.filter((title) => title.startsWith("6@"))).toEqual(["6@3"]);
    expect(seen).toHaveLength(6);
  });

  it("still downgrades deleted products instead of removing them", async () => {
    await POST(delivery("products/delete", { id: 7 }));
    await webhookWorkIdle("connection-1");

    expect(markAcsProductOutOfStock).toHaveBeenCalledWith("connection-1", "gid://shopify/Product/7");
  });

  it("rejects a delivery with a bad signature before touching anything", async () => {
    vi.mocked(verifyHmacSignature).mockReturnValue(false);

    const response = await POST(delivery("orders/paid"));

    expect(response.status).toBe(401);
    expect(applyShopifyOrderTopic).not.toHaveBeenCalled();
  });
});
