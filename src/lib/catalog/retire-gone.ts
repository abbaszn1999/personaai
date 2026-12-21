import { listInStockMirrorProductIds } from "./acs/mirror";
import { markAcsProductOutOfStock } from "./acs/sync";
import type { StoreConnectionRow } from "@/lib/db/store-connections";

/** Products taken out of stock side by side. */
const RETIRE_CONCURRENCY = 10;
/** More than this many gone at once (or this share of what the store has in stock, if larger) is not
 *  taken on a sync's word: a store that answered with part of its catalog must not empty its shelf in
 *  ACS. The store's next publish retires them, and the log says so. */
const RETIRE_AT_MOST = 50;
const RETIRE_AT_MOST_SHARE = 0.1;

/**
 * Takes out of stock in ACS every product of the store's that ACS still shows in stock but that a walk
 * of the whole selection did not find: deleted in the store, or moved out of the selected categories,
 * with the store's notice of it lost. Only a publish did this before, so such a product stayed in front
 * of shoppers until the merchant published again.
 *
 * `walkedIds` are the store's own product ids, as the walk read them. Nothing happens when the store's
 * copy of the catalog is not trusted, since that copy is what says what ACS holds. Taking a product out
 * of stock forgets its stored fingerprint, so one that comes back is written again by the next sync.
 */
export async function retireGoneProducts(connection: StoreConnectionRow, walkedIds: ReadonlySet<string>): Promise<number> {
  const inStock = await listInStockMirrorProductIds(connection.id);
  if (!inStock) {
    console.log(`[catalog retire] ${connection.id}: the catalog copy is not trusted, nothing is retired this time`);
    return 0;
  }
  const prefix = `${connection.id}_`;
  const gone = inStock
    .filter((acsId) => acsId.startsWith(prefix))
    .map((acsId) => acsId.slice(prefix.length))
    .filter((externalId) => externalId && !walkedIds.has(externalId));
  if (gone.length === 0) return 0;

  const limit = Math.max(RETIRE_AT_MOST, Math.ceil(inStock.length * RETIRE_AT_MOST_SHARE));
  if (gone.length > limit) {
    console.warn(
      `[catalog retire] ${connection.id}: ${gone.length} of ${inStock.length} products in stock were not found in the store; ` +
        `more than ${limit} at once is left for the next publish`,
    );
    return 0;
  }

  for (let i = 0; i < gone.length; i += RETIRE_CONCURRENCY) {
    await Promise.all(gone.slice(i, i + RETIRE_CONCURRENCY).map((externalId) => markAcsProductOutOfStock(connection.id, externalId)));
  }
  console.log(`[catalog retire] ${connection.id}: ${gone.length} product(s) no longer in the store taken out of stock`);
  return gone.length;
}
