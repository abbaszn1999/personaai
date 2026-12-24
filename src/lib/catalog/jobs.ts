import { startCatalogBackfill } from "./enqueue-sync";
import { awaitingOwnProject } from "./acs/routing";
import { listConnectionsBySyncStatus } from "@/lib/db/store-connections";

export interface EnqueuePassResult {
  connectionId: string;
  enqueued: number;
}

/**
 * Starts the catalog walk for every store waiting on one.
 *
 * Shared by the `pg_cron` route and the in-process worker so both drivers make identical
 * decisions — in particular which categories a `pending` store still owes, which is subtle
 * enough that two copies would drift.
 */
export async function runCatalogEnqueuePass(): Promise<EnqueuePassResult[]> {
  const pending = await listConnectionsBySyncStatus("pending");
  const started: EnqueuePassResult[] = [];

  // Sequential rather than parallel: each walk hammers one merchant's store API, and running
  // several at once turns a background job into a plausible source of rate limits on stores
  // that are also serving live shoppers.
  for (const connection of pending) {
    try {
      // A store still waiting for its own Google project stays pending, and starts on the first pass
      // after the stock keeper hands it one: there is no other project its catalog may go to.
      if (await awaitingOwnProject(connection.id)) continue;

      // A non-empty pending list means the merchant added categories to a catalog that is
      // already indexed, so only those need walking. Empty means the first index of a fresh
      // selection, where the whole selection is the work.
      const onlyCategoryIds = connection.catalogPendingCategoryIds.length
        ? connection.catalogPendingCategoryIds
        : undefined;

      const result = await startCatalogBackfill(connection, { onlyCategoryIds });
      started.push({ connectionId: connection.id, enqueued: result.enqueued });
    } catch (err) {
      console.error("[catalog jobs] enqueue failed for", connection.id, err);
    }
  }

  return started;
}
