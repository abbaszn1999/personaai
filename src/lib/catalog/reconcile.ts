import { createHash } from "node:crypto";
import { checkChangedProducts, readCategoriesKey, readStillOnSale } from "./changed-products";
import { expandCategorySelection } from "./category-scope";
import { enqueueCatalogSync, type FoundInSlice } from "./enqueue-sync";
import { sourceConfigKey } from "./source-hash";
import { addComparisonRound, addReadAllRound, type FoundProduct, type QuickCheck, type SyncComparison } from "./sync-comparison";
import { enqueueCatalogMessages } from "@/lib/db/catalog-queue";
import {
  clearSyncRechecks,
  listSyncRechecks,
  loadCatalogSyncState,
  saveCatalogSyncState,
  type CatalogSyncState,
} from "@/lib/db/catalog-sync-state";
import { getAcsPublishStampId, getPublishInProgress } from "@/lib/db/sizing-runs";
import { listConnectedStores, updateCatalogSyncState, type StoreConnectionRow } from "@/lib/db/store-connections";
import { rebuildStalePathConfigs } from "./path-config/rebuild";
import { retireGoneProducts } from "./retire-gone";
import { findBillingGaps } from "@/lib/db/session-usage";

export const RECONCILE_JOB = "catalog-reconcile";
export const RECONCILE_EVERY_SECONDS = 60 * 60;

/** Asked for twice on purpose: a store's search can lag behind its products by minutes, and the two clocks
 *  differ. Looking at a product again costs nothing when it did not change. */
const OVERLAP_MS = 30 * 60_000;
const FULL_READ_EVERY_MS = 24 * 60 * 60_000;
const ENQUEUE_CHUNK = 50;
/** A publish that has not moved for this long is taken to be stuck, and no longer holds the sync back. */
const PUBLISH_STUCK_MS = 6 * 60 * 60_000;

export interface ReconciledStore {
  connectionId: string;
  /** Whether every product was read or only what the store reported as changed, and why every one. */
  read: "everything" | "changes";
  why?: ReadAllReason;
  /** Products the store reported, when only those were read. */
  reported?: number;
  enqueued: number;
  unchanged: number;
  /** Products in stock in ACS that a read of everything no longer found in the store, taken out of stock. */
  retired?: number;
  seconds: number;
}

/** `off`: this store is set to read everything each time. */
type ReadAllReason =
  | "off"
  | "state unreadable"
  | "first"
  | "failed"
  | "settings changed"
  | "categories changed"
  | "categories unread"
  | "daily";

export interface ReconcilePassResult {
  reconciled: ReconciledStore[];
  pathConfigs: Awaited<ReturnType<typeof rebuildStalePathConfigs>>;
  billingGaps: number;
}

/**
 * The safety net under webhooks.
 *
 * Webhooks are the fast path but not a guarantee: a delivery can fail while the merchant's
 * host is down, a subscription can be deleted from the Shopify admin, and bulk edits made
 * through an import tool often don't fire per-product events at all. This pass looks at each
 * ready store again so anything the webhooks missed is picked up on the next run rather than
 * staying wrong indefinitely.
 *
 * Shared by the `pg_cron` route and the in-process worker, which runs it hourly.
 */
export async function runCatalogReconcilePass(): Promise<ReconcilePassResult> {
  const connections = await listConnectedStores();
  const reconciled: ReconcilePassResult["reconciled"] = [];

  for (const connection of connections) {
    try {
      const result = await reconcileStore(connection);
      if (result) reconciled.push(result);
    } catch (err) {
      console.error("[catalog reconcile]", connection.id, err);
    }
  }

  return { reconciled, ...(await runCatalogUpkeep()) };
}

/**
 * One store's share of the pass. Null for a store with nothing to reconcile against.
 *
 * Reading every product of a store to find the few that changed took ten minutes for 54,000 products,
 * every hour. So the store is asked what changed since last time (`checkChangedProducts`), and every
 * product is read only when that is not enough: once a day, for whatever a store does not count as a
 * change; when the merchant's settings changed, which touches every product; when a selected category
 * changed, which can move products without changing them; and after a failure.
 *
 * Throws when it fails, after noting it: what was not looked at stays due.
 */
export async function reconcileStore(connection: StoreConnectionRow): Promise<ReconciledStore | null> {
  // Skip anything mid-backfill: its walk is already enqueueing the selection, and a reconcile
  // on top would duplicate that work rather than add to it. Also skips stores with no
  // selection yet, which are `idle` and have nothing to reconcile against.
  if (connection.catalogSyncStatus !== "ready") return null;
  // Nor while the store publishes. The publish id is part of every product's fingerprint, so read during
  // a publish every product looks changed and would be written to ACS a second time, on the same import
  // quota. The publish records what it wrote, and the first sync after it reads everything (its settings
  // changed with the publish id), writing only what really changed meanwhile.
  const publishing = await getPublishInProgress(connection.id);
  if (publishing && Date.now() - Date.parse(publishing.updatedAt) < PUBLISH_STUCK_MS) {
    console.log(`[catalog reconcile] ${connection.id}: publishing (${publishing.id}); this hour's sync waits for the next`);
    return null;
  }

  const startedAt = Date.now();
  const [state, publishId] = await Promise.all([loadCatalogSyncState(connection.id), getAcsPublishStampId(connection.id)]);
  const settingsKey = syncSettingsKey(connection, publishId);
  // Asked before anything is read, so that a change made meanwhile shows next time. Not asked of a store
  // read whole every time. Null when the store did not answer: everything is read then.
  const categoriesKey =
    state && state.mode !== "full" ? await readCategoriesKey(connection).catch((error) => categoriesUnread(connection, error)) : undefined;
  const readAll = whyReadAll(state, settingsKey, categoriesKey ?? null, startedAt);

  try {
    let done: ReadDone;
    let comparison: SyncComparison | undefined;
    if (!readAll) {
      done = await readChanges(connection, sinceFor(state!));
    } else if (state?.mode === "compare") {
      const why = whyChangesAreNotEnough(state, settingsKey, categoriesKey ?? null);
      if (why) {
        done = await readEverything(connection);
        comparison = addReadAllRound(state.comparison, new Date(startedAt).toISOString(), why);
        console.log(`[sync compare] ${connection.id}: everything read, as the quick sync would have (${why})`);
      } else {
        ({ done, comparison } = await readEverythingAndCompare(connection, state, startedAt));
      }
    } else {
      done = await readEverything(connection);
      // `quick` would have read everything here too, so nothing is left for its next check to show.
      if (state?.comparison) comparison = { ...state.comparison, awaiting: [] };
    }

    // Anything enqueued means the catalog is briefly out of date again, so the flag goes
    // back to indexing — retrieval's fallback and the progress UI both read it. The total is
    // incremented rather than reset: `process-queue.ts`'s progress is a running delta against
    // it (there is no local table left to recount an absolute total from), so a reconcile
    // pass that doesn't grow the total would make its own progress look complete instantly.
    if (done.enqueued > 0) {
      await updateCatalogSyncState(connection.id, {
        status: "indexing",
        total: connection.catalogSyncTotal + done.enqueued,
      });
    }

    const checkedAt = new Date(startedAt).toISOString();
    await saveCatalogSyncState(connection.id, {
      // From before the store was asked, so that what changed meanwhile is asked for again.
      checkedAt,
      failures: 0,
      settingsKey,
      ...(typeof categoriesKey === "string" ? { categoriesKey } : {}),
      ...(readAll ? { fullReadAt: checkedAt } : {}),
      ...(comparison ? { comparison } : {}),
    });
    return {
      connectionId: connection.id,
      read: readAll ? "everything" : "changes",
      ...(readAll ? { why: readAll } : {}),
      ...done,
      seconds: Math.round((Date.now() - startedAt) / 100) / 10,
    };
  } catch (error) {
    await saveCatalogSyncState(connection.id, { failures: (state?.failures ?? 0) + 1 });
    throw error;
  }
}

/** Null when asking the store for its changes is enough. */
export function whyReadAll(
  state: CatalogSyncState | null,
  settingsKey: string,
  categoriesKey: string | null,
  now: number,
): ReadAllReason | null {
  if (!state) return "state unreadable";
  if (state.mode !== "quick") return "off";
  const why = whyChangesAreNotEnough(state, settingsKey, categoriesKey);
  if (why) return why;
  return !state.fullReadAt || now - Date.parse(state.fullReadAt) >= FULL_READ_EVERY_MS ? "daily" : null;
}

function whyChangesAreNotEnough(state: CatalogSyncState, settingsKey: string, categoriesKey: string | null): ReadAllReason | null {
  if (!state.checkedAt) return "first";
  if (state.failures > 0) return "failed";
  if (state.settingsKey !== settingsKey) return "settings changed";
  if (categoriesKey === null) return "categories unread";
  return state.categoriesKey === categoriesKey ? null : "categories changed";
}

function categoriesUnread(connection: StoreConnectionRow, error: unknown): null {
  console.warn("[catalog reconcile] could not read the selected categories", connection.id, error);
  return null;
}

/** Everything besides the store's products that decides what is written: the settings each product is
 *  mapped with, and which categories are in the selection. */
function syncSettingsKey(connection: StoreConnectionRow, publishId: string | null): string {
  const scope = expandCategorySelection(connection.selectedCategoryIds, connection.categories).sort();
  return `${sourceConfigKey(connection, publishId)}:${createHash("sha256").update(JSON.stringify(scope)).digest("hex")}`;
}

function sinceFor(state: CatalogSyncState): string {
  return new Date(Date.parse(state.checkedAt!) - OVERLAP_MS).toISOString();
}

type ReadDone = Pick<ReconciledStore, "enqueued" | "unchanged" | "reported" | "retired">;

async function readChanges(connection: StoreConnectionRow, since: string): Promise<ReadDone> {
  let enqueued = 0;
  const check = await checkChangedProducts(connection, since, {
    record: true,
    onFound: async ({ changed }) => {
      const messages = changed.map((product) => product.message);
      for (let i = 0; i < messages.length; i += ENQUEUE_CHUNK) {
        enqueued += await enqueueCatalogMessages(messages.slice(i, i + ENQUEUE_CHUNK));
      }
    },
  });
  await clearSyncRechecks(connection.id, check.rechecked);
  return { enqueued, unchanged: check.unchanged, reported: check.listed.size };
}

async function readEverything(connection: StoreConnectionRow, onFound?: (found: FoundInSlice) => void): Promise<ReadDone> {
  // Read first, so that one noted while the walk is running is left for the next sync.
  const rechecks = await listSyncRechecks(connection.id).catch(() => []);
  // Only what changed since it was last written: the walk still reads the whole selection
  // from the store, but ACS and the queue are only touched for products that differ.
  // A walk of the whole selection is also the proof of what the store no longer sells.
  let retired = 0;
  const result = await enqueueCatalogSync(connection, {
    skipUnchanged: true,
    onFound,
    onWalked: async (walkedIds) => {
      retired = await retireGoneProducts(connection, walkedIds);
    },
  });
  await clearSyncRechecks(connection.id, rechecks);
  return { enqueued: result.enqueued, unchanged: result.unchanged ?? 0, ...(retired > 0 ? { retired } : {}) };
}

/** Reads everything, which does the work, after noting what asking for the changes would have done. */
async function readEverythingAndCompare(
  connection: StoreConnectionRow,
  state: CatalogSyncState,
  startedAt: number,
): Promise<{ done: ReadDone; comparison: SyncComparison }> {
  const quick = await tryQuickCheck(connection, state);
  const findings = new Map<string, FoundProduct>();
  const from = Date.now();
  const done = await readEverything(connection, (found) => noteFound(findings, found));
  const comparison = addComparisonRound(state.comparison, {
    at: new Date(startedAt).toISOString(),
    nextSince: startedAt - OVERLAP_MS,
    quick,
    full: { findings, ms: Date.now() - from },
  });
  const missed = comparison.missed - (state.comparison?.missed ?? 0);
  console.log(
    `[sync compare] ${connection.id}: everything read in ${seconds(Date.now() - from)} s, ${findings.size} changed; ` +
      (quick
        ? `changes asked for in ${seconds(quick.ms)} s, ${quick.findings.size} found, ${missed} missed`
        : "the quick check failed"),
  );
  return { done, comparison };
}

async function tryQuickCheck(connection: StoreConnectionRow, state: CatalogSyncState): Promise<QuickCheck | null> {
  const from = Date.now();
  const findings = new Map<string, FoundProduct>();
  try {
    const { listed } = await checkChangedProducts(connection, sinceFor(state), {
      record: false,
      onFound: (found) => noteFound(findings, found),
    });
    const ms = Date.now() - from;
    const unlisted = (state.comparison?.awaiting ?? []).map(({ id }) => id).filter((id) => !listed.has(id));
    const overdue = new Map((await readStillOnSale(connection, unlisted)).map((product) => [product.externalId, product]));
    return { findings, overdue, ms };
  } catch (error) {
    // Only notes are lost: the full read that follows does the work.
    console.warn("[sync compare] quick check failed", connection.id, error);
    return null;
  }
}

function noteFound(findings: Map<string, FoundProduct>, { changed, fresh }: FoundInSlice): void {
  for (const { message: { product }, hash, writtenBefore } of changed) {
    findings.set(product.externalId, { title: product.title, updatedAt: product.updatedAt, hash, writtenBefore });
  }
  for (const { product } of fresh) {
    findings.set(product.externalId, { title: product.title, updatedAt: product.updatedAt, hash: null, writtenBefore: false });
  }
}

function seconds(ms: number): string {
  return (ms / 1000).toFixed(1);
}

/** The hourly checks that cover every store at once. */
export async function runCatalogUpkeep(): Promise<Omit<ReconcilePassResult, "reconciled">> {
  // Webhook edits only flag the path config stale; this is where those rows are rebuilt, so a
  // merchant's single-product edits reach the agents' prompt without waiting for a full sync.
  const pathConfigs = await rebuildStalePathConfigs();

  // Every turn's cost must be covered by the units burned for it; a gap above one unit means a
  // charge went missing (or was doubled) somewhere and is worth a person looking at it.
  const billingGaps = await findBillingGaps();
  for (const gap of billingGaps) {
    console.error(
      `[billing reconcile] owner ${gap.ownerId}: turns cost ${gap.costNanos} nanos, units burned ${gap.unitsNanos} nanos, gap ${gap.gapNanos}`
    );
  }

  return { pathConfigs, billingGaps: billingGaps.length };
}
