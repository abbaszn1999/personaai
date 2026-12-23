import { db } from "@/lib/supabase/server";
import type { RawCatalogProduct } from "@/lib/catalog/sync-types";

/** One unit of indexing work. The full product payload rides along rather than just an id:
 *  re-fetching each product individually at drain time would turn a 20,000-SKU backfill into
 *  20,000 extra store API calls. The payload can go slightly stale between enqueue and drain,
 *  which reconciliation corrects. */
export interface CatalogQueueMessage {
  connectionId: string;
  product: RawCatalogProduct;
  /** Which of the merchant's categories this product was found under. Recorded on the row so a
   *  later deselection can tell whether any still-selected category covers it. */
  sourceCategoryIds: string[];
}

export interface QueuedMessage {
  msgId: number;
  /** How many times this message has been delivered. Used to give up on a product that fails
   *  repeatedly, instead of letting it retry forever and hold the run open. */
  readCount: number;
  body: CatalogQueueMessage;
}

/** Attempts per batch, and the first wait between them (doubling). A send that times out rolls back
 *  whole, so retrying cannot half-enqueue a batch. */
const ENQUEUE_ATTEMPTS = 5;
const ENQUEUE_RETRY_BASE_MS = 500;

/**
 * Enqueues one batch, retrying a database that is momentarily overloaded.
 *
 * Throws once every attempt has failed. It used to log and return 0, which let a publish carry on and
 * report success while the products of every failed batch were simply never written: a busy
 * database turned into a silently incomplete catalog.
 */
export async function enqueueCatalogMessages(messages: CatalogQueueMessage[]): Promise<number> {
  if (messages.length === 0) return 0;

  let lastError: unknown;
  for (let attempt = 0; attempt < ENQUEUE_ATTEMPTS; attempt++) {
    if (attempt > 0) {
      await new Promise((resolve) => setTimeout(resolve, ENQUEUE_RETRY_BASE_MS * 2 ** (attempt - 1)));
    }
    const { data, error } = await db.rpc("catalog_queue_send_batch", {
      payloads: messages.map((message) => message as unknown as Record<string, unknown>),
    });
    if (!error) return Array.isArray(data) ? data.length : 0;
    lastError = error;
    console.warn(`[db/catalog-queue enqueueCatalogMessages] attempt ${attempt + 1}/${ENQUEUE_ATTEMPTS} failed`, error);
  }

  console.error("[db/catalog-queue enqueueCatalogMessages] giving up", lastError);
  const message = lastError && typeof lastError === "object" && "message" in lastError
    ? String((lastError as { message: unknown }).message)
    : "unknown error";
  throw new Error(`Could not queue ${messages.length} product(s) for publishing: ${message}`);
}

/**
 * Claims a batch for processing. Messages become invisible for `visibilitySeconds` rather
 * than being removed, so a crashed or timed-out drain releases its batch back onto the queue
 * automatically instead of losing it.
 */
export async function readCatalogMessages(quantity: number, visibilitySeconds: number): Promise<QueuedMessage[]> {
  const { data, error } = await db.rpc("catalog_queue_read", {
    qty: quantity,
    visibility_seconds: visibilitySeconds,
  });

  if (error) {
    console.error("[db/catalog-queue readCatalogMessages]", error);
    return [];
  }

  return ((data as Array<Record<string, unknown>>) ?? []).map((row) => ({
    msgId: Number(row.msg_id),
    readCount: Number(row.read_ct ?? 0),
    body: row.message as unknown as CatalogQueueMessage,
  }));
}

/** `readCatalogMessages` for one store only, so a store's publish takes its own products off the queue
 *  without waiting behind another store's catalog. */
export async function readCatalogMessagesForConnection(
  connectionId: string,
  quantity: number,
  visibilitySeconds: number,
): Promise<QueuedMessage[]> {
  const { data, error } = await db.rpc("catalog_queue_read_for_connection", {
    p_connection_id: connectionId,
    qty: quantity,
    visibility_seconds: visibilitySeconds,
  });

  if (error) {
    console.error("[db/catalog-queue readCatalogMessagesForConnection]", connectionId, error);
    return [];
  }

  return ((data as Array<Record<string, unknown>>) ?? []).map((row) => ({
    msgId: Number(row.msg_id),
    readCount: Number(row.read_ct ?? 0),
    body: row.message as unknown as CatalogQueueMessage,
  }));
}

/** The stores with products waiting to be claimed, and how many. Null when it cannot be read. */
export async function listWaitingQueueConnections(): Promise<Array<{ connectionId: string; waiting: number }> | null> {
  const { data, error } = await db.rpc("catalog_queue_waiting_connections");
  if (error) {
    console.error("[db/catalog-queue listWaitingQueueConnections]", error);
    return null;
  }
  return ((data as Array<Record<string, unknown>>) ?? [])
    .filter((row) => typeof row.connection_id === "string" && row.connection_id.length > 0)
    .map((row) => ({ connectionId: String(row.connection_id), waiting: Number(row.waiting ?? 0) }));
}

export async function ackCatalogMessages(msgIds: number[]): Promise<void> {
  if (msgIds.length === 0) return;
  const { error } = await db.rpc("catalog_queue_delete", { msg_ids: msgIds });
  if (error) console.error("[db/catalog-queue ackCatalogMessages]", error);
}

/** Retires a message that has failed too many times. Archived rather than deleted so the
 *  failure is still inspectable. */
export async function archiveCatalogMessages(msgIds: number[]): Promise<void> {
  if (msgIds.length === 0) return;
  const { error } = await db.rpc("catalog_queue_archive", { msg_ids: msgIds });
  if (error) console.error("[db/catalog-queue archiveCatalogMessages]", error);
}

/**
 * Drops every queued message belonging to a connection. Called when a store is disconnected,
 * since its pending indexing work can no longer land anywhere and would otherwise be enriched
 * and embedded at full cost before failing.
 */
export async function purgeConnectionFromQueue(connectionId: string): Promise<number> {
  const { data, error } = await db.rpc("catalog_queue_purge_connection", {
    p_connection_id: connectionId,
  });

  if (error) {
    console.error("[db/catalog-queue purgeConnectionFromQueue]", error);
    return 0;
  }

  return Number(data ?? 0);
}

export async function getCatalogQueueDepth(): Promise<number> {
  const { data, error } = await db.rpc("catalog_queue_depth");

  if (error) {
    console.error("[db/catalog-queue getCatalogQueueDepth]", error);
    return 0;
  }

  return Number(data ?? 0);
}

/**
 * How much indexing work one connection still has queued, claimed-but-unacknowledged messages
 * included. Unlike `getCatalogQueueDepth` this ignores every other store's work, so a store can be
 * judged finished while a large backfill for someone else is still draining.
 *
 * Returns null when it cannot be read: callers must not treat that as "empty", or a database
 * hiccup would conclude a run that still has work queued.
 */
export async function getCatalogQueueDepthForConnection(connectionId: string): Promise<number | null> {
  const { data, error } = await db.rpc("catalog_queue_depth_for_connection", {
    p_connection_id: connectionId,
  });

  if (error) {
    console.error("[db/catalog-queue getCatalogQueueDepthForConnection]", error);
    return null;
  }

  return Number(data ?? 0);
}
