import { listProducts } from "./client";
import type { AcsConfig } from "./config";
import { acsWalkConfig } from "./routing";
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

/** Walks one project's catalog a page at a time: the shared one (every tenant's documents) when
 *  `config` is undefined, or a store's own. */
async function forEachCatalogPage(
  config: AcsConfig | undefined,
  readMask: string | undefined,
  onPage: (products: AcsProduct[]) => Promise<void> | void,
): Promise<void> {
  const seenTokens = new Set<string>();
  let pageToken: string | undefined;

  for (let page = 0; ; page++) {
    // Stopping quietly here would hand the caller a partial catalog as if it were whole, and a
    // mirror reconcile would then delete every document on the pages never read.
    if (page >= MAX_CATALOG_PAGES) throw new Error(`ACS catalog walk passed ${MAX_CATALOG_PAGES} pages without ending.`);
    const response = await listProducts(pageToken, readMask || config ? { readMask, config } : undefined);
    if (response.products?.length) await onPage(response.products);

    if (!response.nextPageToken) return;
    if (seenTokens.has(response.nextPageToken)) {
      throw new Error("ACS returned a repeated catalog page token.");
    }
    seenTokens.add(response.nextPageToken);
    pageToken = response.nextPageToken;
  }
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
  await forEachCatalogPage(await acsWalkConfig(connectionId), readMask, async (products) => {
    const mine = products.filter((product) => belongsToConnection(product, connectionId));
    if (mine.length > 0) await onPage(mine);
  });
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

/**
 * Makes these stores' mirrors match ACS, in one walk of the shared catalog however many they are:
 * ACS lists every tenant's documents to find one store's, so a walk each would cost as many times
 * more. Returns the stores now trusted. A store whose write failed is left for a later attempt, and
 * the walk ends early once every one of them has.
 *
 * Only the worker's repair pass calls this. Nothing a merchant opens may: a read that timed out
 * starting a walk loads the database hardest exactly when it is slowest.
 */
export async function reconcileMirrors(connectionIds: readonly string[]): Promise<string[]> {
  const mirror = await import("./mirror");
  const startedAt = Date.now();

  // One walk per project: every store still on the shared project together, each moved store alone.
  const byProject = new Map<string, { config: AcsConfig | undefined; stores: string[] }>();
  for (const connectionId of connectionIds) {
    const config = await acsWalkConfig(connectionId);
    const key = config?.projectId ?? "";
    const group = byProject.get(key);
    if (group) group.stores.push(connectionId);
    else byProject.set(key, { config, stores: [connectionId] });
  }

  const trusted: string[] = [];
  for (const { config, stores } of byProject.values()) {
    const open = new Map(stores.map((id) => [id, mirror.createMirrorReconciler(id, startedAt)]));
    const ALL_FAILED = new Error("Every store's mirror write failed.");
    try {
      await forEachCatalogPage(config, LISTING_READ_MASK, async (products) => {
        for (const [connectionId, reconciler] of open) {
          const mine = products.filter((product) => belongsToConnection(product, connectionId));
          if (mine.length > 0 && !(await reconciler.add(mine))) open.delete(connectionId);
        }
        if (open.size === 0) throw ALL_FAILED;
      });
    } catch (error) {
      if (error !== ALL_FAILED) throw error;
    }
    for (const [connectionId, reconciler] of open) {
      if (!(await reconciler.finish())) continue;
      clearAcsStageFiveCache(connectionId);
      trusted.push(connectionId);
    }
  }
  return trusted;
}

export async function listAcsStageFiveProducts(
  connectionId: string,
  options: StageFiveFilters & {
    offset: number;
    limit: number;
    /** The previous page's `nextCursor`; used instead of `offset` when it is known. */
    cursor?: string;
    publishedAt: string | null;
    brandType?: Extract<BrandType, "global" | "private" | "none">;
    brandTypes?: ReadonlyMap<string, BrandType>;
  },
): Promise<AcsStageFiveListing & { builtAt: number; refreshing: boolean }> {
  // The mirror pages this store in the database. A database too busy to answer throws, and the
  // merchant is asked to try again; only missing mirror tables fall through to the walk below.
  const mirror = await import("./mirror");
  const mirrored = await mirror.readMirrorPage(connectionId, options, { allowUntrusted: true });
  if (mirrored) {
    // Not reconciled (a first publish, or a write that failed since): its rows are what the publish
    // wrote, shown as updating until the worker's repair pass has checked them against ACS.
    const refreshing = mirrored.completeAt === null;
    if (refreshing) void mirror.requestMirrorRepair(connectionId);
    return {
      rows: mirrored.rows,
      total: mirrored.total,
      ...(mirrored.totalUnknown ? { totalUnknown: true } : {}),
      counts: mirrored.counts,
      nextCursor: mirrored.nextCursor,
      builtAt: Date.now(),
      refreshing,
    };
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
}
