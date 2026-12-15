import { listProducts } from "./client";
import type { AcsProduct } from "./types";
import type { BrandType } from "@/lib/db/sizing-coverage";
import { createSwrCache } from "@/lib/cache/swr-cache";
import {
  belongsToConnection,
  brandTypeOf,
  filterStageFiveRecords,
  toStageFiveRecord,
  withBrandType,
  type AcsStageFiveListing,
  type StageFiveFilters,
  type StageFiveRecord,
} from "./stage-five-record";

/** A runaway guard (5 million documents across every tenant), not a size limit: reaching it throws,
 *  since a walk cut short would look like a catalog that lost its last pages. */
const MAX_CATALOG_PAGES = 5_000;

/**
 * How long the published mirror is shown without re-reading ACS. The shared catalog has to be paged
 * end to end (every tenant's records) to find one store's, which is ~15 seconds at today's size, so
 * reads are served from the last walk and refreshed behind it. A publish changes the fingerprint and
 * a webhook write marks it stale, so neither waits for this.
 */
const LISTING_MAX_AGE_MS = 3 * 60_000;

/** Only what the Stage 5 table, its filters and the mirror's path-config documents read.
 *  `attributes` stays whole: it carries the tenant id and every `fit_*` field the sizing preview
 *  opens. ACS refuses `genders` as a read path. */
const LISTING_READ_MASK = [
  "id",
  "type",
  "primaryProductId",
  "title",
  "images",
  "priceInfo",
  "availability",
  "brands",
  "categories",
  "sizes",
  "colorInfo",
  "materials",
  "patterns",
  "attributes",
].join(",");

export {
  belongsToConnection,
  filterStageFiveRecords,
  toAcsStageFiveRow,
  toStageFiveRecord,
  withBrandType,
  type AcsStageFiveListing,
  type AcsStageFiveRow,
  type StageFiveFilters,
  type StageFiveRecord,
} from "./stage-five-record";

function sortCatalog(products: AcsProduct[]): AcsProduct[] {
  return products.sort((left, right) => {
    const leftParent = left.primaryProductId ?? left.id;
    const rightParent = right.primaryProductId ?? right.id;
    const byParent = leftParent.localeCompare(rightParent);
    if (byParent !== 0) return byParent;
    if ((left.type ?? "PRIMARY") !== (right.type ?? "PRIMARY")) {
      return (left.type ?? "PRIMARY") === "PRIMARY" ? -1 : 1;
    }
    return left.id.localeCompare(right.id);
  });
}

/**
 * Walks the shared catalog and hands this store's documents over a page at a time, holding none
 * of them afterwards: a large store has hundreds of thousands of documents (560,000 for 54,000
 * products), more than the server can hold at once.
 */
async function forEachConnectionPage(
  connectionId: string,
  readMask: string | undefined,
  onPage: (products: AcsProduct[]) => Promise<void> | void,
): Promise<void> {
  const seenTokens = new Set<string>();
  let pageToken: string | undefined;

  for (let page = 0; ; page++) {
    // Stopping quietly here would hand the caller a partial catalog as if it were whole, and a
    // mirror reconcile would then delete every document on the pages never read.
    if (page >= MAX_CATALOG_PAGES) throw new Error(`ACS catalog walk passed ${MAX_CATALOG_PAGES} pages without ending.`);
    const response = await listProducts(pageToken, readMask ? { readMask } : undefined);
    const mine = (response.products ?? []).filter((product) => belongsToConnection(product, connectionId));
    if (mine.length > 0) await onPage(mine);

    if (!response.nextPageToken) return;
    if (seenTokens.has(response.nextPageToken)) {
      throw new Error("ACS returned a repeated catalog page token.");
    }
    seenTokens.add(response.nextPageToken);
    pageToken = response.nextPageToken;
  }
}

/** The whole store in memory. Only for when the mirror cannot be used (its tables are missing):
 *  everything else pages. */
async function walkConnectionCatalog(connectionId: string, readMask?: string): Promise<AcsProduct[]> {
  const products: AcsProduct[] = [];
  await forEachConnectionPage(connectionId, readMask, (page) => {
    products.push(...page);
  });
  return sortCatalog(products);
}

const listings = createSwrCache<StageFiveRecord[]>({
  name: "acs-listing",
  maxEntries: 6,
  persist: true,
  // Right after a publish the previous mirror is still what ACS held moments ago; showing it, marked
  // as updating, beats a blank table for the length of a full catalog walk.
  staleOnInputChange: true,
});

/** What the published mirror is a function of: the publish it reflects. */
export function acsListingFingerprint(publishedAt: string | null): string {
  return `published:${publishedAt ?? "never"}`;
}

/**
 * Every ACS document this connection owns, read now and handed over a page at a time. For callers
 * that act on the catalog (path config rebuild). The walk also reconciles the Stage 5 mirror as it
 * goes, since it reads everything that mirror shows.
 */
export async function readConnectionCatalogPages(
  connectionId: string,
  onPage: (products: AcsProduct[]) => Promise<void> | void,
): Promise<void> {
  const mirror = await import("./mirror");
  const reconciler = mirror.createMirrorReconciler(connectionId, Date.now());
  let reconciled = true;
  await forEachConnectionPage(connectionId, undefined, async (page) => {
    if (reconciled) reconciled = await reconciler.add(page);
    await onPage(page);
  });
  if (reconciled && (await reconciler.finish())) clearAcsStageFiveCache(connectionId);
}

/** The whole store at once, for the dev eval scripts' small test stores. The app pages instead. */
export async function readConnectionCatalog(connectionId: string): Promise<AcsProduct[]> {
  const products: AcsProduct[] = [];
  await readConnectionCatalogPages(connectionId, (page) => {
    products.push(...page);
  });
  return sortCatalog(products);
}

/** Reconciliations running in this process, one per store at most. */
const reconciling = new Map<string, Promise<void>>();

/**
 * Walks this store's ACS documents and makes the mirror match them. Skipped while a publish is
 * writing — every one of its writes reaches the mirror anyway, and a walk overlapping them could
 * only reconcile against a catalog that is still changing.
 */
function reconcileInBackground(connectionId: string): void {
  if (reconciling.has(connectionId)) return;
  const job = (async () => {
    const { getLatestSizingRun } = await import("@/lib/db/sizing-runs");
    const run = await getLatestSizingRun(connectionId);
    if (run?.stage === "publish" && (run.status === "pending" || run.status === "running")) return;
    const mirror = await import("./mirror");
    const reconciler = mirror.createMirrorReconciler(connectionId, Date.now());
    let reconciled = true;
    await forEachConnectionPage(connectionId, LISTING_READ_MASK, async (page) => {
      if (reconciled) reconciled = await reconciler.add(page);
    });
    if (reconciled) await reconciler.finish();
  })()
    .catch((error) => console.error("[acs/stage-five-listing reconcile]", connectionId, error))
    .finally(() => reconciling.delete(connectionId));
  reconciling.set(connectionId, job);
}

export async function listAcsStageFiveProducts(
  connectionId: string,
  options: StageFiveFilters & {
    offset: number;
    limit: number;
    publishedAt: string | null;
    brandType?: Extract<BrandType, "global" | "private" | "none">;
    brandTypes?: ReadonlyMap<string, BrandType>;
  },
): Promise<AcsStageFiveListing & { builtAt: number; refreshing: boolean }> {
  // The mirror pages this store in the database. It answers only once a walk has reconciled it, so
  // until then (and whenever it is not trusted) this falls through to the walk below, which is also
  // what reconciles it.
  const mirror = await import("./mirror");
  const mirrored = await mirror.readMirrorPage(connectionId, options, { allowUntrusted: true });
  if (mirrored) {
    // Not reconciled yet (a first publish): its rows are what the publish wrote, shown while a walk
    // reconciles them a page at a time. Walking into memory instead is what a large store cannot do.
    if (mirrored.completeAt === null) {
      reconcileInBackground(connectionId);
      return { rows: mirrored.rows, total: mirrored.total, counts: mirrored.counts, builtAt: Date.now(), refreshing: true };
    }
    if (Date.now() - mirrored.completeAt > mirror.MIRROR_RECONCILE_MAX_AGE_MS) reconcileInBackground(connectionId);
    return { rows: mirrored.rows, total: mirrored.total, counts: mirrored.counts, builtAt: Date.now(), refreshing: false };
  }

  const result = await listings.get(connectionId, {
    fingerprint: acsListingFingerprint(options.publishedAt),
    maxAgeMs: LISTING_MAX_AGE_MS,
    build: async () => {
      const startedAt = Date.now();
      const products = await walkConnectionCatalog(connectionId, LISTING_READ_MASK);
      void mirror.reconcileMirror(connectionId, products, startedAt);
      return products.map(toStageFiveRecord);
    },
  });
  const all = result.value;
  const filtered = filterStageFiveRecords(all, options).filter(
    (record) => !options.brandType || brandTypeOf(record.row.brand, options.brandTypes) === options.brandType,
  );

  const counts = {
    primary: all.filter((record) => record.row.type === "PRIMARY").length,
    variant: all.filter((record) => record.row.type === "VARIANT").length,
    inStock: all.filter((record) => record.row.availability === "IN_STOCK").length,
    outOfStock: all.filter((record) => record.row.availability === "OUT_OF_STOCK").length,
    otherAvailability: all.filter(
      (record) => record.row.availability !== "IN_STOCK" && record.row.availability !== "OUT_OF_STOCK",
    ).length,
  };

  return {
    rows: filtered
      .slice(options.offset, options.offset + options.limit)
      .map((record) => withBrandType(record, options.brandTypes)),
    total: filtered.length,
    counts,
    builtAt: result.builtAt,
    refreshing: result.refreshing,
  };
}

/** The mirror no longer matches ACS (a publish settled, a webhook rewrote a product). The next read
 *  still answers instantly from it, and refreshes. */
export function clearAcsStageFiveCache(connectionId: string): void {
  listings.invalidate(connectionId);
  // The mirror's remembered per-type counts describe the same catalog.
  void import("./mirror").then((mirror) => mirror.forgetMirrorCounts(connectionId));
}
