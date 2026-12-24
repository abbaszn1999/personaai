import { indexProductIfInScope } from "@/lib/catalog/index-product";
import { applyShopifyOrderTopic } from "@/lib/attribution/apply-shopify-order";
import { markAcsProductOutOfStock } from "@/lib/catalog/acs/sync";
import { getStoreConnectionsByStoreUrl } from "@/lib/db/store-connections";
import { markPathConfigStale } from "@/lib/catalog/path-config/rebuild";
import { noteStoreProductChanged } from "@/lib/catalog/catalog-change";
import { mapShopifyWebhookProduct, normalizeShopifyDomain } from "@/lib/shopify/client";
import { decodeCredentials } from "@/lib/utils/crypto";
import { markSyncProductsRemoved } from "@/lib/db/sync-new-products";
import { verifyHmacSignature } from "@/lib/utils/internal-auth";
import { scheduleWebhookWork } from "@/lib/catalog/webhook-work";
import { awaitingOwnProject } from "@/lib/catalog/acs/routing";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Product create/update/delete from a merchant's Shopify store.
 *
 * The signature is checked against the **raw body text**, before any parsing. Verifying a
 * re-serialised object instead is the classic way to break this: `JSON.parse` followed by
 * `JSON.stringify` reorders keys and drops whitespace, so the bytes no longer match what
 * Shopify signed and every legitimate delivery fails.
 */
export async function POST(request: Request) {
  const rawBody = await request.text();

  const shopDomain = request.headers.get("x-shopify-shop-domain");
  const topic = request.headers.get("x-shopify-topic") ?? "";
  const signature = request.headers.get("x-shopify-hmac-sha256");

  if (!shopDomain) {
    return Response.json({ error: "Missing shop domain" }, { status: 400 });
  }

  const candidates = (await getStoreConnectionsByStoreUrl(shopDomain)).filter((row) => row.apiKeyEncrypted);
  if (candidates.length === 0) {
    // A 200 on purpose. Shopify retries non-2xx for days, and a webhook for a store that is
    // no longer connected here will never start succeeding.
    return Response.json({ ignored: "unknown store" });
  }

  // Webhooks registered through the Admin API are signed with the app's own client secret,
  // which is already stored as part of the connection's credentials.
  const connection = candidates.find((row) => {
    const { clientSecret } = decodeCredentials(row.apiKeyEncrypted!);
    return Boolean(clientSecret) && verifyHmacSignature(rawBody, signature, clientSecret!);
  });
  if (!connection) {
    return Response.json({ error: "Invalid signature" }, { status: 401 });
  }

  let payload: unknown;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return Response.json({ error: "Invalid JSON" }, { status: 400 });
  }

  try {
    // Sales attribution. Handled before the product topics so an order payload is never mistaken for
    // a product and fed to the catalog mapper.
    if (topic.startsWith("orders/") || topic.startsWith("refunds/")) {
      await applyShopifyOrderTopic(connection, topic, payload);
      return Response.json({ handled: topic });
    }

    // A store still waiting for its own Google project has nothing there to change yet: its first
    // publish, which starts once it has one, carries every product as it is then.
    if (await awaitingOwnProject(connection.id).catch(() => false)) {
      return Response.json({ ignored: "waiting for its Google project" });
    }

    // Product work is answered at once and done in the background, a few at a time per store
    // (see `webhook-work.ts`): a bulk edit's thousand webhooks, each worked inline, took the
    // database down, and each ran past Shopify's timeout so Shopify sent it again.
    if (topic === "products/delete") {
      const id = (payload as { id?: number }).id;
      if (!id) {
        scheduleWebhookWork(connection.id, "path-config", () => markPathConfigStale(connection.id));
        return Response.json({ deleted: true });
      }
      const externalId = `gid://shopify/Product/${id}`;
      noteStoreProductChanged(connection.id, externalId);
      scheduleWebhookWork(connection.id, externalId, async () => {
        // Downgraded rather than removed — Google's own guidance is that deleting an ACS product
        // invalidates the user-event history tied to its id (see `markAcsProductOutOfStock`).
        await markSyncProductsRemoved(connection.id, [externalId]);
        await markAcsProductOutOfStock(connection.id, externalId);
        await markPathConfigStale(connection.id);
      });
      return Response.json({ deleted: true, queued: true });
    }

    const product = mapShopifyWebhookProduct(payload, normalizeShopifyDomain(connection.storeUrl));
    if (!product) return Response.json({ ignored: "unmappable payload" });

    noteStoreProductChanged(connection.id, product.externalId);
    scheduleWebhookWork(connection.id, product.externalId, async () => {
      await indexProductIfInScope(connection, product);
      await markPathConfigStale(connection.id);
    });
    return Response.json({ queued: true });
  } catch (err) {
    console.error("[webhooks/shopify]", err);
    // 500 so Shopify retries — a transient Gemini failure should not silently drop the update.
    return Response.json({ error: "Processing failed" }, { status: 500 });
  }
}
