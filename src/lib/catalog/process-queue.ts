import {
  ackCatalogMessages,
  archiveCatalogMessages,
  getCatalogQueueDepth,
  getCatalogQueueDepthForConnection,
  readCatalogMessages,
  readCatalogMessagesForConnection,
  type QueuedMessage,
} from "@/lib/db/catalog-queue";
import { syncProductsToAcs } from "@/lib/catalog/acs/sync";
import { deleteProduct } from "@/lib/catalog/acs/client";
import { buildAcsProductId } from "@/lib/catalog/acs/isolation";
import { clearAcsStageFiveCache } from "@/lib/catalog/acs/stage-five-listing";
import { scheduleRebuildPersonaPathConfig } from "@/lib/catalog/path-config/rebuild";
import type { MapProductInput } from "@/lib/catalog/acs/map-product";
import {
  getStoreConnectionById,
  listConnectionsBySyncStatus,
  updateCatalogSyncState,
  type StoreConnectionRow,
} from "@/lib/db/store-connections";
import { resolveCategoryPaths, resolveGarmentCategory } from "./index-product";
import { loadSizingResolutionContext } from "@/lib/sizing/product-chart";
import { sizingForRawProduct } from "./sizing-for-product";
import { computeSourceHash, sourceConfigKey } from "./source-hash";
import { saveSourceHashes } from "@/lib/db/catalog-source-hashes";
import { addSyncRechecks } from "@/lib/db/catalog-sync-state";
import { retireStaleAcsProducts } from "@/lib/catalog/acs/catalog-reads";
import { markAllPendingSyncProductsPublished } from "@/lib/db/sync-new-products";
import { setupResetPending } from "@/lib/catalog/setup-reset-state";
import { trackBackgroundWork } from "@/lib/runtime/background-work";
import {
  getAcsPublishStampId,
  getActiveSizingRun,
  listActivePublishingSizingRuns,
  updateSizingRun,
} from "@/lib/db/sizing-runs";

/**
 * A batch is sized by the ACS documents it will write, not by a fixed count of parents.
 *
 * `importProducts` sends at most 100 documents per call, and every call costs the same against
 * ACS's per-minute import quota and about a second of waiting, however full it is. A batch's last
 * call is usually partly empty, so a fixed 20 parents (about 130 documents for clothing: one full
 * call and one nearly empty one) spent close to half its calls on very little. Claiming parents in
 * small steps until the batch holds about `BATCH_TARGET_DOCUMENTS` leaves one partial call in ten.
 * It also keeps a batch of parents with hundreds of variants each from growing past the target:
 * the claim stops at the first step that reaches it.
 */
const BATCH_TARGET_DOCUMENTS = 1_000;
const CLAIM_STEP = 10;
const BATCH_MAX_PARENTS = 150;

/** The documents one queued product will write: its PRIMARY plus a VARIANT per variant. */
function estimatedDocuments(message: QueuedMessage): number {
  return 1 + (message.body.product?.variants?.length ?? 0);
}

/**
 * How long a claimed batch stays hidden from other readers.
 *
 * Must outlast the batch's imports, or an overlapping lane claims and imports the same parents
 * again. A batch's import calls also wait for slots under the per-minute import ceiling (see
 * `acquireImportSlot`), which several lanes share, so this allows for a full batch of parents with
 * many variants each arriving while the ceiling is saturated.
 */
const VISIBILITY_SECONDS = 900;

/**
 * Batches drained at once by one invocation.
 *
 * Each batch is a run of sequential import calls, and a lane spends most of its time waiting on
 * ACS to finish one. Several lanes keep the import quota busy instead. Different lanes always hold
 * different parents (a claimed message is invisible to every other reader), and a parent's PRIMARY
 * and VARIANT documents stay in one lane, in order. `acquireImportSlot` keeps the lanes together
 * under the import quota, so raising this adds no 429s, only parallelism up to that ceiling.
 */
const DEFAULT_DRAIN_CONCURRENCY = 3;

function drainConcurrency(): number {
  const configured = Number(process.env.CATALOG_DRAIN_CONCURRENCY);
  return Number.isInteger(configured) && configured > 0 ? configured : DEFAULT_DRAIN_CONCURRENCY;
}

/** In-flight `source_category_ids` lookups per batch (see `fetchExistingAcsSourceCategoryIds`).
 *  These are plain ACS reads, not paid model calls, so this is sized for round-trip parallelism
 *  rather than any external quota. */
/** After this many deliveries a message is archived rather than retried. Without a ceiling, a
 *  product that always fails — ACS rejecting its mapped shape, say — retries forever and the
 *  run never reports complete. */
const MAX_ATTEMPTS = 4;

export interface DrainResult {
  claimed: number;
  indexed: number;
  failed: number;
  remaining: number;
  batches: number;
  /** Messages dropped because the connection they belonged to no longer exists. */
  orphaned: number;
}

/** How long one invocation keeps claiming batches before returning, kept under the route's
 *  own `maxDuration` so it finishes deliberately rather than being cut off mid-batch. */
const DRAIN_BUDGET_MS = 240_000;

/**
 * Drains one batch off the ACS import queue: resolve paths, map, import, acknowledge.
 *
 * This queue exists purely for chunking now — there is no per-product Gemini call left to
 * throttle or bill for, since ACS does its own retrieval/ranking server-side and needs no
 * fused description/embedding computed at index time. It is kept anyway (rather than importing
 * inline from the walk) because a single request importing tens of thousands of products would
 * still risk the route's own `maxDuration`, and because claimed messages staying invisible to
 * other readers is what lets overlapping invocations of this route work on disjoint batches
 * instead of duplicating each other.
 *
 * Ordering matters. A message is only acknowledged after its import is confirmed, so a crash
 * anywhere in between leaves the message on the queue to be retried rather than losing the
 * product silently.
 *
 * With a store given, only that store's products are taken off the queue: each store publishes into
 * its own Google project at that project's speed, so it need not wait behind another store's catalog.
 */
export async function drainCatalogQueue(connectionId?: string): Promise<DrainResult> {
  const deadline = Date.now() + DRAIN_BUDGET_MS;
  const total: DrainResult = { claimed: 0, indexed: 0, failed: 0, remaining: 0, batches: 0, orphaned: 0 };

  // Keep claiming batches until the queue empties or the budget runs out. One batch per
  // invocation would make a 20,000-product backfill take far longer than it needs to at any
  // sane schedule; because claimed messages are invisible to other readers, parallel lanes and
  // overlapping invocations of this route work on disjoint batches rather than duplicating each
  // other.
  const lane = async () => {
    while (Date.now() < deadline) {
      const batch = await drainOneBatch(connectionId);

      total.claimed += batch.claimed;
      total.indexed += batch.indexed;
      total.failed += batch.failed;
      total.orphaned += batch.orphaned;
      total.remaining = batch.remaining;
      total.batches += 1;

      // A store's empty queue is what ends its run, not a counter reaching its target — see
      // `settleFinishedRuns`. Checked after every batch rather than once the whole queue is empty,
      // so a store finishes when its own work does even while other stores' work keeps draining.
      // Done here rather than in each caller so the in-process worker and the `pg_cron` route
      // conclude runs identically.
      if (batch.claimed > 0) await settleFinishedRuns();

      // This lane found nothing to claim; the others finish what they already hold.
      if (batch.claimed === 0) break;
    }
  };
  await Promise.all(Array.from({ length: drainConcurrency() }, lane));

  // The last claim found nothing, so nothing above has looked at a run that finished while the
  // queue was already empty (a reconcile that enqueued nothing, a recovery after a restart).
  await settleFinishedRuns();

  return total;
}

/**
 * Concludes any run whose work is finished but whose counter never reached its total.
 *
 * Completion used to be read off `progress >= total`, which quietly made an exact count a
 * precondition for a run ever ending. It is not one. A product retired after `MAX_ATTEMPTS`, a
 * message orphaned by a disconnected store, and two batches racing on the same read-modify-write
 * of `progress` all leave the count permanently short. The run then sat in `indexing` forever,
 * which is worse than a stuck progress bar: a catalog counts as searchable only at `ready`, so a
 * run stranded one product short locked the agent out of every product that *did* index.
 *
 * The store's own queue emptying is the real terminal condition, so that is what this reads. Depth
 * counts claimed-but-unacknowledged messages too, so zero means this store has no work left. Other
 * stores' work does not matter: the queue is shared, and one store's backlog must not hold another
 * store's run open.
 */
export function settleFinishedRuns(): Promise<number> {
  // Lanes finish batches at the same moment, and two passes settling one store at once would each
  // complete its run and each start the stale-document sweep. One pass runs at a time; a call that
  // arrives during one gets a fresh pass straight after it, so nothing that finished meanwhile is
  // missed.
  if (settling) {
    settleAgain = true;
    return settling;
  }
  settling = (async () => {
    let settled = 0;
    do {
      settleAgain = false;
      settled += await settleFinishedRunsOnce();
    } while (settleAgain);
    return settled;
  })().finally(() => {
    settling = null;
  });
  return settling;
}

let settling: Promise<number> | null = null;
let settleAgain = false;

/** Runs whose queued work may be over, with the store each belongs to. */
async function listSettleCandidates() {
  const [running, publishingRuns] = await Promise.all([
    listConnectionsBySyncStatus("indexing"),
    listActivePublishingSizingRuns(),
  ]);
  // Defensive even though the DB reader already returns only `running`: a `pending` publish has
  // not called startCatalogBackfill yet and must never inherit an earlier catalog's `ready` state.
  const startedPublishingRuns = publishingRuns.filter((run) => run.status === "running");
  const publishingByConnection = new Map(startedPublishingRuns.map((run) => [run.connectionId, run]));
  const connectionsById = new Map(running.map((connection) => [connection.id, connection]));

  // Recovery path: a process can stop after writing the catalog's `ready` state but before writing
  // the sizing run's completion. Do not scan every ready connection on every idle tick — only fetch
  // connections that currently have an active publish run and were not already found as indexing.
  await Promise.all(
    startedPublishingRuns.map(async (run) => {
      if (connectionsById.has(run.connectionId)) return;
      const connection = await getStoreConnectionById(run.connectionId);
      if (connection?.catalogSyncStatus === "ready") connectionsById.set(connection.id, connection);
    }),
  );

  // `startCatalogBackfill` claims `indexing` before it walks and records the total only once the
  // walk has enqueued everything, so a zero total means work is still to come and an empty queue
  // says nothing about it yet.
  const candidates = [...connectionsById.values()].filter(
    (connection) => connection.catalogSyncTotal > 0,
  );
  return { candidates, publishingByConnection };
}

/** True while some store's run is open although its walk is over, so an empty queue means it can be
 *  concluded. What tells the dispatcher to start the publish job with nothing left to publish. */
export async function hasRunsToSettle(): Promise<boolean> {
  return (await listSettleCandidates()).candidates.length > 0;
}

async function settleFinishedRunsOnce(): Promise<number> {
  const { candidates, publishingByConnection } = await listSettleCandidates();
  if (candidates.length === 0) return 0;

  // Each store is judged on its own queued work. The shared queue holds every merchant's messages,
  // so waiting for it to empty let one store's large backfill — or one message stuck retrying —
  // keep every other store in `indexing` and its publish unfinished.
  const depths = await Promise.all(
    candidates.map((connection) => getCatalogQueueDepthForConnection(connection.id)),
  );
  const finishable = candidates.filter((_, index) => depths[index] === 0);
  if (finishable.length === 0) return 0;

  let settled = 0;

  for (const connection of finishable) {
    // Progress is left as it stands rather than rounded up to the total. "5,967 products
    // searchable" is the truth, and the gap to the total is the only way anyone would notice the
    // shortfall at all. A run that indexed nothing has nothing to search, which is a failure
    // rather than a small one.
    const status = connection.catalogSyncProgress > 0 ? "ready" : "error";

    const statusWritten =
      connection.catalogSyncStatus === status ||
      await updateCatalogSyncState(connection.id, { status });
    if (statusWritten) settled += 1;
    const sizingRun = statusWritten ? publishingByConnection.get(connection.id) : null;
    if (sizingRun?.stage === "publish") {
      await updateSizingRun(sizingRun.id, status === "ready"
        ? {
            status: "complete",
            phaseDone: connection.catalogSyncProgress,
            phaseTotal: connection.catalogSyncTotal,
            publishedAt: new Date().toISOString(),
            error: null,
          }
        : {
            status: "failed",
            phaseDone: connection.catalogSyncProgress,
            phaseTotal: connection.catalogSyncTotal,
            error: "The sizing-aware catalog publish indexed no products.",
          });
      if (status === "ready") {
        clearAcsStageFiveCache(connection.id);
        await markAllPendingSyncProductsPublished(connection.id, sizingRun.id);
        // Everything this publish wrote carries its run id; whatever still carries another one was
        // written by an earlier catalog and is no longer part of this one. Not awaited: it pages the
        // shared ACS catalog, which must not hold up settling the other connections.
        trackBackgroundWork(
          retireStaleAcsProducts(connection.id, sizingRun.id)
            .then(() => clearAcsStageFiveCache(connection.id))
            .catch((error) =>
              console.error("[catalog process-queue] retireStaleAcsProducts", connection.id, error),
            ),
        );
      }
    }
    if (statusWritten && status === "ready") scheduleRebuildPersonaPathConfig(connection.id);

    const summary =
      `[catalog process-queue] settled ${connection.id} as ${status}: ` +
      `${connection.catalogSyncProgress} of ${connection.catalogSyncTotal} indexed, queue empty`;
    if (status === "error") console.error(summary);
    else console.warn(summary);
  }

  return settled;
}

/** What is left on the queue: one store's work when draining for one store, else everyone's. */
async function remainingDepth(connectionId: string | undefined): Promise<number> {
  if (!connectionId) return getCatalogQueueDepth();
  return (await getCatalogQueueDepthForConnection(connectionId)) ?? 0;
}

async function drainOneBatch(connectionId?: string): Promise<Omit<DrainResult, "batches">> {
  const messages: QueuedMessage[] = [];
  let documents = 0;
  while (messages.length < BATCH_MAX_PARENTS && documents < BATCH_TARGET_DOCUMENTS) {
    const quantity = Math.min(CLAIM_STEP, BATCH_MAX_PARENTS - messages.length);
    const step = connectionId
      ? await readCatalogMessagesForConnection(connectionId, quantity, VISIBILITY_SECONDS)
      : await readCatalogMessages(quantity, VISIBILITY_SECONDS);
    if (step.length === 0) break;
    messages.push(...step);
    documents += step.reduce((sum, message) => sum + estimatedDocuments(message), 0);
  }

  if (messages.length === 0) {
    return { claimed: 0, indexed: 0, failed: 0, remaining: await remainingDepth(connectionId), orphaned: 0 };
  }

  const byConnection = new Map<string, QueuedMessage[]>();
  for (const message of messages) {
    const bucket = byConnection.get(message.body.connectionId) ?? [];
    bucket.push(message);
    byConnection.set(message.body.connectionId, bucket);
  }

  let indexed = 0;
  let failed = 0;
  let orphaned = 0;
  const done: number[] = [];
  const giveUp: QueuedMessage[] = [];

  for (const [connectionId, batch] of byConnection) {
    const outcomes = await processConnectionBatch(connectionId, batch);

    for (const [index, outcome] of outcomes.entries()) {
      const message = batch[index];

      if (outcome === "orphaned") {
        orphaned += 1;
        done.push(message.msgId);
        continue;
      }

      if (outcome === "excluded") {
        done.push(message.msgId);
        continue;
      }

      if (outcome === "failed") {
        failed += 1;
        // Leave it on the queue to retry after the visibility timeout — unless it has already
        // had its chances, in which case it is retired so the run can finish.
        if (message.readCount >= MAX_ATTEMPTS) giveUp.push(message);
        continue;
      }

      indexed += 1;
      done.push(message.msgId);
    }
  }

  await ackCatalogMessages(done);
  // The store never reports these as changed, so the next sync has to be told to look at them again.
  await addSyncRechecks(giveUp.map(({ body }) => ({ connectionId: body.connectionId, externalId: body.product.externalId })));
  await archiveCatalogMessages(giveUp.map((message) => message.msgId));

  return { claimed: messages.length, indexed, failed, remaining: await remainingDepth(connectionId), orphaned };
}

type ItemOutcome = "indexed" | "failed" | "orphaned" | "excluded";

async function processConnectionBatch(connectionId: string, batch: QueuedMessage[]): Promise<ItemOutcome[]> {
  // A message can outlive the connection that enqueued it: disconnecting a store cascades its
  // catalog rows away, but the queue is shared across merchants and keeps whatever was already
  // enqueued for it. Checking first is what keeps that cheap.
  const connection = await getStoreConnectionById(connectionId);
  if (!connection || connection.status !== "connected") {
    console.warn(`[catalog process-queue] dropping ${batch.length} message(s) for inactive connection ${connectionId}`);
    return batch.map(() => "orphaned");
  }
  // Start from scratch purges the queue, but a batch claimed just before that still arrives here;
  // writing it would put back products the reset is removing.
  if (setupResetPending(connection.setupReset)) {
    console.warn(`[catalog process-queue] dropping ${batch.length} message(s) for ${connectionId}: Start from scratch is running`);
    return batch.map(() => "orphaned");
  }

  let sizingContext: Awaited<ReturnType<typeof loadSizingResolutionContext>> | null = null;
  if (connection.sizingBrandMapping && connection.storeSizeSettings) {
    try {
      sizingContext = await loadSizingResolutionContext(connection);
    } catch (error) {
      // The charts could not be read (a database under load times out). Writing the batch anyway
      // would publish every product with no size chart; it waits and is retried instead, and the
      // hourly reconcile picks up anything that runs out of attempts (no hash is saved for it).
      console.error(`[catalog process-queue] sizing unavailable for ${connectionId}, retrying ${batch.length} later`, error);
      return batch.map(() => "failed");
    }
  }
  let publishId: string | null;
  try {
    publishId = await getAcsPublishStampId(connectionId);
  } catch (error) {
    // Written without it, the batch would carry no publish id, and the publish settling next would
    // take it for leftovers. It waits and is retried, as when the charts cannot be read.
    console.error(`[catalog process-queue] publish id unavailable for ${connectionId}, retrying ${batch.length} later`, error);
    return batch.map(() => "failed");
  }
  const prepared = batch.map((message) => {
    const sourceCategoryIds = message.body.sourceCategoryIds ?? [];
    const rawWithMembership = { ...message.body.product, sourceCategoryIds };
    const categoryPaths = resolveCategoryPaths(
      rawWithMembership,
      connection
    );
    if (categoryPaths.length === 0) return { message, input: null };
    const { garmentCategory, garmentSubcategory } = resolveGarmentCategory(message.body.product);

    const input: MapProductInput = {
      raw: message.body.product,
      connectionId,
      categoryPaths,
      garmentCategory,
      garmentSubcategory,
      // The backfill is the path that actually populates the index, so omitting this would make a
      // merchant's Stage 1 reassignment purely cosmetic — correct in the preview, absent from search.
      fieldMapping: connection.acsFieldMapping,
      sizing: sizingContext ? sizingForRawProduct(rawWithMembership, connection, sizingContext) : null,
      publishId,
    };

    return { message, input };
  });

  const importable = prepared.filter((entry): entry is { message: QueuedMessage; input: MapProductInput } => entry.input !== null);

  const skipped = prepared.length - importable.length;
  if (skipped > 0) {
    console.warn(`[catalog process-queue] excluded ${skipped} product(s) for ${connectionId}: no mapped Persona path`);
  }

  // Disconnect marks the row inactive before sweeping ACS. Re-check after preparation so a
  // batch claimed just before that transition cannot recreate products after the sweep.
  const current = await getStoreConnectionById(connectionId);
  if (!current || current.status !== "connected" || setupResetPending(current.setupReset)) {
    console.warn(`[catalog process-queue] dropping ${batch.length} prepared message(s) for ${connectionId}: inactive or being reset`);
    return batch.map(() => "orphaned");
  }

  const written = await syncProductsToAcs(importable.map((entry) => entry.input));

  // A disconnect can land in the narrow interval between the pre-import check and the write.
  // In that case this worker owns the race and removes exactly the products it just recreated.
  const afterWrite = await getStoreConnectionById(connectionId);
  if (!afterWrite || afterWrite.status !== "connected") {
    if (written) {
      await Promise.all(
        importable.map((entry) => deleteProduct(buildAcsProductId(connectionId, entry.input.raw.externalId)))
      );
    }
    return batch.map(() => "orphaned");
  }

  // What was just written, remembered so the hourly reconcile can skip it while it stays unchanged.
  // Only after a confirmed write: a hash saved ahead of a failed import would make the reconcile
  // believe ACS holds something it does not.
  if (written && importable.length > 0) {
    const configKey = sourceConfigKey(connection, publishId);
    await saveSourceHashes(
      connectionId,
      importable.map(({ message, input }) => ({
        externalId: input.raw.externalId,
        hash: computeSourceHash(message.body.product, message.body.sourceCategoryIds ?? [], configKey),
      })),
    );
  }

  const outcomes: ItemOutcome[] = prepared.map((entry) =>
    entry.input === null ? "excluded" : written ? "indexed" : "failed"
  );
  await reportProgress(connection, written ? importable.length : 0);
  return outcomes;
}

/**
 * Keeps `source_category_ids` current for a product whose categories span more than one walk.
 *
 * Without this, a product first indexed under one category and later found under a second keeps
 * only the second, because each ACS import replaces the whole product document rather than
 * merging fields. Deselecting the second category later would then remove a product the first
 * still covers.
 */
export function mergeSourceCategories(existing: string[], incoming: string[]): string[] {
  const merged = new Set(existing);
  for (const id of incoming) merged.add(id);
  return [...merged];
}

/**
 * Reports progress as a running count against the total this connection's walk enqueued.
 *
 * Derived from what this batch actually wrote, added to whatever the row already recorded,
 * rather than an absolute recount — there is no local table left to recount against, and ACS
 * has no cheap "how many of this merchant's products exist" read the way a `count(*)` was. The
 * cost is that an overlapping retry of the same batch (a claimed-but-not-yet-acked message whose
 * visibility timeout expired) can double-count once; the UI-facing progress bar tolerates that
 * far better than a stalled backfill would.
 */
function reportProgress(batchConnection: StoreConnectionRow, indexedDelta: number): Promise<void> {
  if (indexedDelta === 0) return Promise.resolve();

  // The count is a read-modify-write of the stored progress. Parallel lanes finish batches for the
  // same store together, and each adding its delta to the value it read when its batch started
  // would let one lane's write erase another's. So one store's writes run one at a time here, each
  // re-reading the row the previous one wrote.
  const previous = progressWrites.get(batchConnection.id) ?? Promise.resolve();
  const write = previous
    .catch(() => undefined)
    .then(async () => {
      const connection = (await getStoreConnectionById(batchConnection.id)) ?? batchConnection;
      await writeProgress(connection, indexedDelta);
    });
  progressWrites.set(batchConnection.id, write);
  void write.finally(() => {
    if (progressWrites.get(batchConnection.id) === write) progressWrites.delete(batchConnection.id);
  }).catch(() => undefined);
  return write;
}

/** The latest progress write per store, which the next one waits behind. */
const progressWrites = new Map<string, Promise<void>>();

async function writeProgress(connection: StoreConnectionRow, indexedDelta: number): Promise<void> {
  // The total is only known once the walk has finished enqueueing, but workers start writing long
  // before that. Those products are counted too (uncapped until the total lands): skipping them left
  // a 54,000-product publish showing 0 for half an hour and finishing ~4,000 short of what it wrote.
  const total = connection.catalogSyncTotal;
  const progress = total > 0
    ? Math.min(connection.catalogSyncProgress + indexedDelta, total)
    : connection.catalogSyncProgress + indexedDelta;
  // Reaching the numeric total is not the terminal condition: overlapping claims can double-count,
  // and the queue may still contain work for this or another connection. Only settleFinishedRuns,
  // after observing an empty queue, is allowed to publish `ready`.
  const status = connection.catalogSyncStatus === "error" ? "error" : "indexing";

  await updateCatalogSyncState(connection.id, { progress, status });
  const sizingRun = await getActiveSizingRun(connection.id);
  // A sync writes its products itself rather than through this queue, so its progress is its own.
  if (sizingRun?.kind === "setup" && sizingRun.stage === "publish") {
    await updateSizingRun(sizingRun.id, {
      phaseDone: progress,
      // Left alone while the walk is still counting, rather than written as 0.
      ...(total > 0 ? { phaseTotal: total } : {}),
    });
  }
}
