import type { CatalogQueueMessage } from "@/lib/db/catalog-queue";
import { loadSourceHashesOf } from "@/lib/db/catalog-source-hashes";
import { listSyncRechecks } from "@/lib/db/catalog-sync-state";
import { getAcsPublishStampId } from "@/lib/db/sizing-runs";
import type { StoreConnectionRow } from "@/lib/db/store-connections";
import { listHeldSyncProductIds } from "@/lib/db/sync-new-products";
import { detectNewProducts, loadKnownProductIdsAmong, newProductsAmong, syncHoldActive } from "@/lib/sync/detect";
import { expandCategorySelection } from "./category-scope";
import { readCatalogSlices, walkCatalogIds, type FoundInSlice } from "./enqueue-sync";
import { createCatalogPager } from "./pager";
import { changedAmong, sourceConfigKey } from "./source-hash";
import type { RawCatalogProduct } from "./sync-types";

export interface ChangedCheck {
  /** Every product the store reported, in the selection or not. */
  listed: ReadonlySet<string>;
  /** Looked at because their last write was given up on, whatever the store reported. */
  rechecked: readonly string[];
  unchanged: number;
}

export interface ChangedCheckOptions {
  /** Puts new products in the merchant's Sync list, as the full read does. Off when only taking notes. */
  record: boolean;
  onFound: (found: FoundInSlice) => void | Promise<void>;
}

/**
 * The quick half of the hourly sync: asks the store what changed since a moment and looks at those
 * products only, deciding about each exactly as the full read does (`enqueueCatalogSync`).
 *
 * What it cannot see is whatever the store does not count as a change to the product. The daily full read
 * is for that.
 */
export async function checkChangedProducts(
  connection: StoreConnectionRow,
  since: string,
  options: ChangedCheckOptions,
): Promise<ChangedCheck> {
  const pager = await createCatalogPager(connection);
  if (!pager) return { listed: new Set(), rechecked: [], unchanged: 0 };

  const listing = pager.changedSince(since);
  const [walk, rechecked] = await Promise.all([walkCatalogIds(listing), listSyncRechecks(connection.id)]);
  const listed = new Set(walk.order);
  for (const id of rechecked) if (!listed.has(id)) walk.order.push(id);
  if (walk.order.length === 0) return { listed, rechecked, unchanged: 0 };

  const [publishId, holding] = await Promise.all([getAcsPublishStampId(connection.id), syncHoldActive(connection.id)]);
  const waiting = holding ? await listHeldSyncProductIds(connection.id) : null;
  const configKey = sourceConfigKey(connection, publishId);
  const scope = new Set(expandCategorySelection(connection.selectedCategoryIds, connection.categories));

  let unchanged = 0;
  for await (const read of readCatalogSlices(connection.id, pager, walk)) {
    // A listing of the selection is taken at its word, as the full read takes it.
    const slice = read.filter((message) =>
      listed.has(message.product.externalId) && !listing.wholeStore ? true : belongs(message, scope));
    const ids = slice.map((message) => message.product.externalId);

    let fresh = new Set<string>();
    if (holding) {
      const known = await loadKnownProductIdsAmong(connection.id, ids);
      if (known) {
        fresh = options.record
          ? (await detectNewProducts(connection, slice, "reconcile", known))?.heldIds ?? fresh
          : new Set(newProductsAmong(slice, known).map((message) => message.product.externalId));
      }
    }
    const here = slice.filter(({ product }) => !fresh.has(product.externalId) && !waiting?.has(product.externalId));
    const changed = changedAmong(here, await loadSourceHashesOf(connection.id, ids), configKey);
    unchanged += here.length - changed.length;
    await options.onFound({ changed, fresh: slice.filter(({ product }) => fresh.has(product.externalId)) });
  }
  return { listed, rechecked, unchanged };
}

/** See `CatalogPager.categoriesKey`. */
export async function readCategoriesKey(connection: StoreConnectionRow): Promise<string> {
  const pager = await createCatalogPager(connection);
  return pager ? pager.categoriesKey() : "";
}

/** Of the given products, the ones still on sale in the selection, as they are now. */
export async function readStillOnSale(connection: StoreConnectionRow, externalIds: readonly string[]): Promise<RawCatalogProduct[]> {
  const pager = externalIds.length > 0 ? await createCatalogPager(connection) : null;
  if (!pager) return [];
  const scope = new Set(expandCategorySelection(connection.selectedCategoryIds, connection.categories));
  const products = await pager.fetchByIds(externalIds);
  return products.filter((product) => belongs({ product, sourceCategoryIds: product.sourceCategoryIds }, scope));
}

/** In one of the selected categories, and on sale. */
function belongs(
  { product, sourceCategoryIds }: Pick<CatalogQueueMessage, "product" | "sourceCategoryIds">,
  scope: ReadonlySet<string>,
): boolean {
  const status = product.customFields["field.status"];
  if (status && !/^(active|publish)$/i.test(status)) return false;
  return sourceCategoryIds.some((id) => scope.has(id));
}
