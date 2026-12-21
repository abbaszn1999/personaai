import { enqueueCatalogMessages, type CatalogQueueMessage } from "@/lib/db/catalog-queue";
import { updateCatalogSyncState, type StoreConnectionRow } from "@/lib/db/store-connections";
import { createCatalogPager, type CatalogPager } from "./pager";
import { sleep } from "./timeout";
import { changedAmong, sourceConfigKey, type ChangedProduct } from "./source-hash";
import { loadSourceHashes } from "@/lib/db/catalog-source-hashes";
import { getAcsPublishStampId } from "@/lib/db/sizing-runs";
import { listHeldSyncProductIds, markSyncProductsRemoved } from "@/lib/db/sync-new-products";
import { detectNewProducts, loadKnownProductIds, syncHoldActive } from "@/lib/sync/detect";

/** Enqueue in chunks rather than one message per round trip — 20,000 individual inserts is
 *  the difference between a sync that finishes in a minute and one that takes an hour. */
// ~13 KB a product, so 50 is under 1 MB a call. 200 (2.6 MB) timed out on a busy database.
const ENQUEUE_CHUNK = 50;

/** Ceiling on pages walked per category group, so a misconfigured cursor can't loop forever
 *  against a merchant's store. At 250/page this covers a 250,000-product group. */
const MAX_PAGES = 1000;

/** Courtesy pause between pages. Neither platform's limits are hit at this rate, and a
 *  background job has no reason to compete with live shopper traffic for the same budget. */
const PAGE_DELAY_MS = 250;

export interface EnqueueResult {
  enqueued: number;
  pages: number;
  /** Products seen in more than one selected category. Enqueued once; counted here because it is
   *  the difference between the merchant's category totals and the real indexing cost. */
  duplicates: number;
  /** Products left out because they match what was last written. Only set when `skipUnchanged` ran. */
  unchanged?: number;
}

export interface EnqueueOptions {
  updatedAfter?: string;
  /** Restrict to these of the merchant's categories rather than the whole selection. Used when a
   *  merchant adds a category to an already-indexed catalog, so the pass costs only the addition
   *  instead of re-walking everything. Ids are expanded to their descendants either way. */
  onlyCategoryIds?: readonly string[];
  /**
   * Leave out products that are exactly as they were when last written to ACS, so a re-walk only
   * pays for what actually changed. For the hourly reconcile: a publish or backfill sets out to
   * write the whole catalog and must not use it. Falls back to enqueueing everything whenever the
   * stored hashes cannot be read.
   */
  skipUnchanged?: boolean;
  /** Told slice by slice what a `skipUnchanged` walk found. */
  onFound?: (found: FoundInSlice) => void;
  /**
   * Given every product id in the selection, once the walk has read the whole of it: only on a walk of
   * the whole selection (no `onlyCategoryIds`, no `updatedAfter`) that reached the end of every
   * category. Before anything is enqueued, so that a failure in it fails the walk.
   */
  onWalked?: (walkedIds: ReadonlySet<string>) => Promise<void>;
}

export interface FoundInSlice {
  /** Differs from what was last written. */
  changed: ChangedProduct[];
  /** New to the store since Setup published: waits for the merchant's Sync. */
  fresh: CatalogQueueMessage[];
}

/**
 * Walks the selected slice of a merchant's catalog and puts one message per product on the
 * enrichment queue.
 *
 * Scoped to the merchant's chosen categories rather than the whole store. Enrichment and
 * embedding are billed per product, so on a large catalog where only a few categories are in
 * scope, a full walk charges for the entire store to index a fraction of it.
 *
 * Enqueue and process stay separate steps: enrichment is slow, paid, and fails independently, so
 * doing it inline here would mean one Gemini blip costs the whole walk rather than one message.
 */
export async function enqueueCatalogSync(
  connection: StoreConnectionRow,
  options: EnqueueOptions = {}
): Promise<EnqueueResult> {
  const pager = await createCatalogPager(connection, options);

  // A null pager means nothing is in scope. Refusing to fall back to a full walk is the point: an
  // empty selection means the merchant has not chosen yet, and treating that as "index everything"
  // is exactly the runaway cost this is built to prevent.
  if (!pager) {
    return { enqueued: 0, pages: 0, duplicates: 0 };
  }

  let stored: Map<string, string> | null = null;
  let configKey = "";
  let holdNew: HoldFilter | undefined;
  let dropGone: ((walkedIds: ReadonlySet<string>) => Promise<void>) | undefined;
  if (options.skipUnchanged) {
    const [hashes, publishId] = await Promise.all([loadSourceHashes(connection.id), getAcsPublishStampId(connection.id)]);
    stored = hashes;
    configKey = sourceConfigKey(connection, publishId);
    // The reconcile is where a product missed by its webhook is found. One new since Setup
    // published waits for Sync like a webhook's would, and one already waiting stays out of ACS.
    if (await syncHoldActive(connection.id)) {
      // Loaded once for the whole walk; each slice is checked against them.
      let lookups: Promise<[Set<string> | null, Set<string> | null]> | undefined;
      const load = () =>
        (lookups ??= Promise.all([loadKnownProductIds(connection.id), listHeldSyncProductIds(connection.id)]));
      holdNew = async (messages) => {
        const [known, waiting] = await load();
        const detected = await detectNewProducts(
          connection,
          messages.map((message) => ({ product: message.product, sourceCategoryIds: message.sourceCategoryIds })),
          "reconcile",
          known,
        );
        const fresh = detected?.heldIds ?? new Set<string>();
        return { fresh, held: new Set([...fresh, ...(waiting ?? [])]) };
      };
      // A whole-selection walk is also the proof a waiting product is still sold: one it did
      // not reach was deleted or left the selected categories without a webhook saying so.
      if (!options.onlyCategoryIds && !options.updatedAfter) {
        dropGone = async (walkedIds) => {
          const [, waiting] = await load();
          if (!waiting) return;
          const gone = [...waiting].filter((id) => !walkedIds.has(id));
          if (gone.length > 0) await markSyncProductsRemoved(connection.id, gone);
        };
      }
    }
  }

  const walk = await walkCatalogIds(pager);
  if (dropGone) await dropGone(new Set(walk.order));
  if (options.onWalked && walk.complete && !options.onlyCategoryIds && !options.updatedAfter) {
    await options.onWalked(new Set(walk.order));
  }

  let enqueued = 0;
  let unchangedCount = 0;
  for await (const slice of readCatalogSlices(connection.id, pager, walk)) {
    const { fresh, held } = holdNew ? await holdNew(slice) : NOTHING_HELD;
    const all = held.size > 0 ? slice.filter((message) => !held.has(message.product.externalId)) : slice;
    let messages = all;
    if (options.skipUnchanged) {
      const changed = changedAmong(all, stored, configKey);
      messages = changed.map((product) => product.message);
      unchangedCount += all.length - messages.length;
      options.onFound?.({ changed, fresh: slice.filter((message) => fresh.has(message.product.externalId)) });
    }
    for (let i = 0; i < messages.length; i += ENQUEUE_CHUNK) {
      enqueued += await enqueueCatalogMessages(messages.slice(i, i + ENQUEUE_CHUNK));
    }
  }

  const result: EnqueueResult = { enqueued, pages: walk.pages, duplicates: walk.duplicates };
  return stored ? { ...result, unchanged: unchangedCount } : result;
}

interface HeldInSlice {
  fresh: ReadonlySet<string>;
  /** `fresh` and the ones already waiting for Sync. */
  held: ReadonlySet<string>;
}
type HoldFilter = (messages: CatalogQueueMessage[]) => Promise<HeldInSlice>;
const NOTHING_HELD: HeldInSlice = { fresh: new Set(), held: new Set() };

/** Products read from the store per step of a walk's second pass. Three of the pager's parallel
 *  100-id reads; at ~13 KB a product, about 4 MB held at a time whatever the store's size. */
const READ_SLICE = 300;

/** The ids a walk found, in walk order, and the categories the walk itself attributes to each. */
export interface CatalogIdWalk {
  order: string[];
  walkedCategories: Map<string, Set<string>>;
  pages: number;
  duplicates: number;
  /** False when a category was cut off at `MAX_PAGES`: the ids are then not the whole selection. */
  complete: boolean;
}

/**
 * First pass of a walk: every in-scope product id once, with each single-category group it was
 * found under (see `membership`). Only ids are held, so a 54,000-product store costs a few
 * megabytes here instead of the ~700 MB its full products would.
 */
export async function walkCatalogIds(pager: Pick<CatalogPager, "groups" | "fetchIdsPage">): Promise<CatalogIdWalk> {
  const walkedCategories = new Map<string, Set<string>>();
  const order: string[] = [];
  let pages = 0;
  let duplicates = 0;
  let complete = true;

  for (const group of pager.groups) {
    let cursor: string | null = null;

    for (let page = 0; ; page++) {
      if (page >= MAX_PAGES) {
        complete = false;
        break;
      }
      const result = await pager.fetchIdsPage(group, cursor);
      pages += 1;

      for (const id of result.ids) {
        let categories = walkedCategories.get(id);
        if (categories) duplicates += 1;
        else {
          categories = new Set();
          walkedCategories.set(id, categories);
          order.push(id);
        }
        if (group.length === 1) categories.add(group[0]);
      }

      if (!result.nextCursor) break;
      cursor = result.nextCursor;
      await sleep(PAGE_DELAY_MS);
    }
  }

  return { order, walkedCategories, pages, duplicates, complete };
}

/**
 * Second pass: the walked products read by id, a slice at a time, each with every category it was
 * found under plus the ones it reports itself — the same membership a single buffered walk gave.
 * A product deleted between the passes is simply not returned.
 */
export async function* readCatalogSlices(
  connectionId: string,
  pager: CatalogPager,
  walk: CatalogIdWalk,
): AsyncGenerator<CatalogQueueMessage[]> {
  for (let start = 0; start < walk.order.length; start += READ_SLICE) {
    const products = await pager.fetchByIds(walk.order.slice(start, start + READ_SLICE));
    yield products.map((product) => ({
      connectionId,
      product,
      sourceCategoryIds: [
        ...new Set([...(product.sourceCategoryIds ?? []), ...(walk.walkedCategories.get(product.externalId) ?? [])]),
      ],
    }));
  }
}

/**
 * Runs the scoped catalog walk for one connection and puts the result on the queue.
 *
 * The status flip to `indexing` happens before the walk, not after. Retrieval reads that flag to
 * decide whether to fall back to live store search, and claiming it up front is also what stops a
 * second scheduled run from starting the same walk while this one is mid-flight.
 */
export async function startCatalogBackfill(
  connection: StoreConnectionRow,
  options: EnqueueOptions = {}
): Promise<EnqueueResult> {
  await updateCatalogSyncState(connection.id, { status: "indexing", progress: 0, total: 0 });

  try {
    const result = await enqueueCatalogSync(connection, options);
    await updateCatalogSyncState(connection.id, { total: result.enqueued });

    // Cleared only after the walk succeeded. Clearing up front would lose the list if the walk
    // died partway, leaving categories the merchant selected silently never indexed.
    if (connection.catalogPendingCategoryIds.length > 0) {
      await updateCatalogSyncState(connection.id, { pendingCategoryIds: [] });
    }

    return result;
  } catch (err) {
    console.error("[catalog startCatalogBackfill]", connection.id, err);
    await updateCatalogSyncState(connection.id, { status: "error" });
    throw err;
  }
}
