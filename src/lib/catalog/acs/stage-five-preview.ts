import { createHash } from "node:crypto";
import type { StoreConnectionRow } from "@/lib/db/store-connections";
import {
  getSizingProductSnapshotMarker,
  listSizingProductRecordsPage,
} from "@/lib/db/sizing-product-records";
import { getLatestSizingRun } from "@/lib/db/sizing-runs";
import { resolveCategoryPaths, resolveGarmentCategory } from "@/lib/catalog/index-product";
import { resolveRawProductSizing } from "@/lib/catalog/sizing-for-product";
import { getRawProducts, oldestFetchedAt } from "@/lib/catalog/raw-product-cache";
import { createCatalogPager } from "@/lib/catalog/pager";
import type { RawCatalogProduct } from "@/lib/catalog/sync-types";
import {
  loadSizingResolutionContext,
  RESOLVER_REVISION,
  type ProductChartStatus,
  type SizingResolutionContext,
} from "@/lib/sizing/product-chart";
import { loadSnapshot, saveSnapshot } from "@/lib/cache/snapshot-store";
import { hasProductImage, rawCatalogProductToAcsProducts } from "./map-product";
import {
  toStageFiveRecord,
  withBrandType,
  type AcsStageFiveListing,
  type StageFiveFilters,
  type StageFiveRecord,
} from "./stage-five-listing";
import type { BrandType } from "@/lib/db/sizing-coverage";

/**
 * The Stage 5 preview: every product as it would publish now, before anything is written to ACS.
 *
 * Built as a pass over the store a slice at a time, keeping only what the screen needs: the totals,
 * and one small index entry per product (its brand, search text and how many rows it adds in stock
 * and out). The rows themselves are generated again for the page being shown. Holding every
 * product and every generated row instead ran a 54,000-product store (about 560,000 rows) out of
 * memory and took the server down with it.
 *
 * A page is answered as soon as the pass has reached it, so the first page of a large store shows
 * while the rest is still being counted; the totals say how far the count has got.
 */

export interface AcsStageFivePreview extends AcsStageFiveListing {
  /** Number of PRIMARY records in this final ACS-record page. */
  pageProductCount: number;
}

/** Products that will publish without a size chart, grouped by what they are missing and why. */
export interface UnresolvedSizingGroup {
  brandKey: string;
  brandName: string | null;
  leafKey: string | null;
  status: Exclude<ProductChartStatus, "matched">;
  count: number;
  sampleSkus: string[];
}

export interface GeneratedSizingSummary {
  /** Every product the sizing snapshot holds, including ones the merchant's mapping leaves out. */
  total: number;
  variantCount: number;
  matched: number;
  /** Snapshot products with no mapped Persona path. They never reach ACS, so they are neither
   *  matched nor unresolved. */
  excluded: number;
  /** Snapshot products the store no longer returns (deleted or unpublished since the scan). */
  unavailable: number;
  /** Snapshot products that lost their last image since the scan: never published. */
  withoutImage: number;
  /** Outcome of every product that does publish, matched included. */
  byStatus: Partial<Record<ProductChartStatus, number>>;
  /** Largest groups first, capped; `unresolved` below is the exact total behind them. */
  unresolvedGroups: UnresolvedSizingGroup[];
  unresolved: number;
  chartKeys: string[];
  canonicalBrandKeys: string[];
  brandMappingCurrent: boolean;
  /** Sync previews only: products the merchant's mapping gives no sizing family. They publish with
   *  no chart by design, so they are neither matched nor unresolved. */
  unsized?: number;
}

/** A preview over named products rather than the whole snapshot: one sync's new products. */
export interface PreviewScope {
  /** Cache identity, distinct per sync run. */
  key: string;
  externalIds: string[];
}

export interface SnapshotFreshness {
  /** When the snapshot being shown was built. */
  builtAt: number;
  /** True while a newer one is being built in the background. */
  refreshing: boolean;
  /** Present while the products are still being counted: the numbers so far cover `done` of
   *  `total` products, and grow until the count finishes. */
  progress?: { done: number; total: number };
}

const MAX_UNRESOLVED_GROUPS = 100;
const MAX_SAMPLE_SKUS = 3;
const SNAPSHOT_PAGE_SIZE = 1_000;
/** Products read and counted per step. ~13 KB each while held, so about 4 MB at a time. */
const READ_SLICE = 300;
/**
 * Up to this many products, the products read are kept (in the raw product cache) so a chart or
 * mapping edit re-resolves without reading the store again. Above it, keeping them is what ran the
 * server out of memory, so each slice is let go once counted.
 */
const RETAIN_READS_MAX_PRODUCTS = 5_000;
/** How long a request waits for the count before answering with what it has so far. */
const FIRST_ANSWER_WAIT_MS = 20_000;
/** A page the count has already reached answers early only once the count has run this long, so a
 *  small store (counted in well under a second) still answers with its full totals. */
const EARLY_PAGE_AFTER_MS = 1_500;
/** How long the publish check waits for a count that reflects every input before refusing. */
const CURRENT_WAIT_MS = 25_000;

/**
 * How old the store products behind the preview may be. Long enough that paging, filtering and a
 * round of chart edits all reuse one store read; short enough that price and stock drift is bounded.
 * Whatever the merchant changes in this app is caught immediately by the fingerprint, not by age.
 */
export const PREVIEW_MAX_AGE_MS = 10 * 60_000;

/**
 * How old the store products may be when the preview is built for a reason other than time passing
 * (a changed chart or mapping, or the first build after a restart). Re-reading the whole store for
 * that would turn a one-second re-resolution into a minute-long wait; the age-based refresh still
 * brings the products up to date behind it.
 */
const INPUT_CHANGE_RAW_MAX_AGE_MS = 6 * 60 * 60_000;

/** The publish check was asked before the count reflecting every input finished. */
export class PreviewBuildingError extends Error {
  constructor(
    public readonly done: number,
    public readonly total: number,
  ) {
    super(
      `The product preview is still counting products (${done.toLocaleString("en-US")} of ` +
        `${total.toLocaleString("en-US")}). Publish once it finishes.`,
    );
    this.name = "PreviewBuildingError";
  }
}

/** The answer a route gives when the preview is not ready to act on, or null for any other error. */
export function previewNotReadyResponse(error: unknown): Response | null {
  if (!(error instanceof PreviewBuildingError)) return null;
  return Response.json(
    { error: error.message, previewBuilding: true, progress: { done: error.done, total: error.total } },
    { status: 409 },
  );
}

/** Availability of one row, kept as a small code. */
type AvailabilityCode = 0 | 1 | 2;
const IN_STOCK = 0;
const OUT_OF_STOCK = 1;
const OTHER = 2;

function availabilityCode(availability: string): AvailabilityCode {
  return availability === "IN_STOCK" ? IN_STOCK : availability === "OUT_OF_STOCK" ? OUT_OF_STOCK : OTHER;
}

/** One published product, as small as the table's filters and paging allow. */
interface IndexEntry {
  id: string;
  brandKey: string;
  /** Lower-cased search text: the PRIMARY row's, plus every variant SKU. */
  haystack: string;
  primary: AvailabilityCode;
  /** Its VARIANT rows by availability: in stock, out of stock, other. */
  variants: [number, number, number];
}

interface CountState {
  summary: GeneratedSizingSummary;
  entries: IndexEntry[];
  groups: Map<string, UnresolvedSizingGroup>;
  chartKeys: Set<string>;
  canonicalBrandKeys: Set<string>;
}

interface PreviewBuild {
  fingerprint: string;
  startedAt: number;
  /** When the count finished; null while it runs. */
  finishedAt: number | null;
  /** When the oldest store product behind it was read. */
  readAt: number;
  /** Products the count covers; `done` of them are counted so far. */
  total: number;
  done: number;
  state: CountState;
  /** Set when a newer build replaced this one before it finished; its loop stops. */
  cancelled: boolean;
  failed: unknown;
  finished: Promise<void>;
  /** Woken after every slice, so a waiting page can answer as soon as the count reaches it. */
  listeners: Set<() => void>;
}

interface Slot {
  completed?: PreviewBuild;
  building?: PreviewBuild;
  /** An explicit invalidation: the next read refreshes even when the fingerprint still matches. */
  stale: boolean;
  loaded: boolean;
  loading?: Promise<void>;
  lastUsed: number;
}

const MAX_SLOTS = 6;

function slots(): Map<string, Slot> {
  const holder = globalThis as typeof globalThis & { __personaStageFivePreview?: Map<string, Slot> };
  holder.__personaStageFivePreview ??= new Map();
  return holder.__personaStageFivePreview;
}

const contextMemo = (() => {
  const holder = globalThis as typeof globalThis & {
    __personaPreviewContext?: Map<string, { at: number; value: Promise<PreviewInputs> }>;
  };
  holder.__personaPreviewContext ??= new Map();
  return holder.__personaPreviewContext;
})();

/** Re-reading charts and coverage for every page click would cost more than the page itself. */
const CONTEXT_MEMO_MS = 3_000;

interface PreviewInputs {
  context: SizingResolutionContext;
  fingerprint: string;
}

/**
 * Everything the generated preview is a function of, hashed. A changed category mapping, field
 * mapping, Stage 2 correction, size setting, brand type, canonical brand mapping, chart, or a new
 * scan all change it, so none of them can be shown against a preview built before them.
 */
function fingerprintFor(
  connection: StoreConnectionRow,
  runId: string | null,
  snapshotMarker: string | null,
  context: SizingResolutionContext,
): string {
  const charts = (rows: SizingResolutionContext["sharedCharts"]) =>
    rows.map((chart) => [chart.id, chart.version, chart.updatedAt]).sort();
  const payload = JSON.stringify([
    RESOLVER_REVISION,
    runId,
    // A re-scan can keep its run; the rewritten product snapshot is what says it happened.
    snapshotMarker ?? `unknown:${Date.now()}`,
    connection.platform,
    connection.storeCurrency,
    connection.personaTaxonomyScope,
    connection.personaCategoryMap,
    connection.categories.map((category) => [category.id, category.parentId ?? null]),
    connection.acsFieldMapping,
    connection.skuParentOverrides,
    connection.storeSizeSettings,
    connection.sizingBrandMapping,
    [...context.brandTypes].sort(),
    context.brandMappingCurrent,
    charts(context.sharedCharts),
    charts(context.privateCharts),
  ]);
  return createHash("sha1").update(payload).digest("hex");
}

async function previewInputs(connection: StoreConnectionRow): Promise<PreviewInputs> {
  const memo = contextMemo.get(connection.id);
  if (memo && Date.now() - memo.at <= CONTEXT_MEMO_MS) return memo.value;
  const value = (async () => {
    const [run, snapshotMarker, context] = await Promise.all([
      getLatestSizingRun(connection.id),
      getSizingProductSnapshotMarker(connection.id),
      loadSizingResolutionContext(connection),
    ]);
    return { context, fingerprint: fingerprintFor(connection, run?.id ?? null, snapshotMarker, context) };
  })();
  contextMemo.set(connection.id, { at: Date.now(), value });
  try {
    return await value;
  } catch (error) {
    contextMemo.delete(connection.id);
    throw error;
  }
}

/** The rows a product publishes as, and the sizing outcome behind them. */
function generateProduct(raw: RawCatalogProduct, connection: StoreConnectionRow, context: SizingResolutionContext) {
  const categoryPaths = resolveCategoryPaths(raw, connection);
  if (categoryPaths.length === 0) return null;
  const { sizing, resolution, input } = resolveRawProductSizing(raw, connection, context);
  const { garmentCategory, garmentSubcategory } = resolveGarmentCategory(raw);
  const records = rawCatalogProductToAcsProducts({
    raw,
    connectionId: connection.id,
    categoryPaths,
    garmentCategory,
    garmentSubcategory,
    fieldMapping: connection.acsFieldMapping,
    sizing,
  }).map(toStageFiveRecord);
  return { records, sizing, resolution, input };
}

function emptyState(total: number, scoped: boolean): CountState {
  return {
    summary: {
      total,
      variantCount: 0,
      matched: 0,
      excluded: 0,
      unavailable: 0,
      withoutImage: 0,
      byStatus: {},
      unresolved: 0,
      unresolvedGroups: [],
      chartKeys: [],
      canonicalBrandKeys: [],
      brandMappingCurrent: true,
      ...(scoped ? { unsized: 0 } : {}),
    },
    entries: [],
    groups: new Map(),
    chartKeys: new Set(),
    canonicalBrandKeys: new Set(),
  };
}

/** Folds one product into the counts and the index. */
function countProduct(
  state: CountState,
  raw: RawCatalogProduct | undefined,
  connection: StoreConnectionRow,
  context: SizingResolutionContext,
  scoped: boolean,
): void {
  const { summary } = state;
  if (!raw) {
    summary.unavailable += 1;
    return;
  }
  if (!hasProductImage(raw)) {
    summary.withoutImage += 1;
    return;
  }
  const generated = generateProduct(raw, connection, context);
  if (!generated) {
    summary.excluded += 1;
    return;
  }
  const { records, sizing, resolution, input } = generated;
  // The Setup snapshot holds sized products only; a sync's list holds every new product.
  const isUnsized = scoped && input.sizingCategory === "";
  if (isUnsized) summary.unsized = (summary.unsized ?? 0) + 1;
  else summary.byStatus[resolution.status] = (summary.byStatus[resolution.status] ?? 0) + 1;
  if (!isUnsized && resolution.status !== "matched") {
    summary.unresolved += 1;
    const groupKey = `${resolution.canonicalBrandKey}|${resolution.leafKey ?? ""}|${resolution.status}`;
    let group = state.groups.get(groupKey);
    if (!group) {
      group = {
        brandKey: resolution.canonicalBrandKey,
        brandName: raw.brand ?? null,
        leafKey: resolution.leafKey,
        status: resolution.status,
        count: 0,
        sampleSkus: [],
      };
      state.groups.set(groupKey, group);
    }
    group.count += 1;
    const sample = raw.sku ?? raw.title;
    if (sample && group.sampleSkus.length < MAX_SAMPLE_SKUS) group.sampleSkus.push(sample);
  }
  if (sizing) {
    summary.matched += 1;
    state.chartKeys.add(sizing.chartKey);
    const canonicalBrandKey = sizing.chartKey.split("|", 1)[0];
    if (canonicalBrandKey) state.canonicalBrandKeys.add(canonicalBrandKey);
  }

  const primary = records.find((record) => record.row.type === "PRIMARY") ?? records[0];
  if (!primary) return;
  const variants: [number, number, number] = [0, 0, 0];
  const variantSkus: string[] = [];
  for (const record of records) {
    if (record.row.type !== "VARIANT") continue;
    variants[availabilityCode(record.row.availability)] += 1;
    if (record.row.sku) variantSkus.push(record.row.sku.toLowerCase());
  }
  summary.variantCount += variants[0] + variants[1] + variants[2];
  state.entries.push({
    id: raw.externalId,
    brandKey: primary.brandKey,
    haystack: variantSkus.length > 0 ? `${primary.haystack} ${variantSkus.join(" ")}` : primary.haystack,
    primary: availabilityCode(primary.row.availability),
    variants,
  });
}

/** The summary as it stands, its capped lists drawn from the running sets. */
function summaryOf(build: PreviewBuild, brandMappingCurrent: boolean): GeneratedSizingSummary {
  const { state } = build;
  return {
    ...state.summary,
    byStatus: { ...state.summary.byStatus },
    unresolvedGroups: [...state.groups.values()]
      .sort((a, b) => b.count - a.count || a.brandKey.localeCompare(b.brandKey))
      .slice(0, MAX_UNRESOLVED_GROUPS)
      .map((group) => ({ ...group, sampleSkus: [...group.sampleSkus] })),
    chartKeys: [...state.chartKeys],
    canonicalBrandKeys: [...state.canonicalBrandKeys],
    brandMappingCurrent,
  };
}

async function snapshotIds(connectionId: string): Promise<string[]> {
  const ids: string[] = [];
  for (let offset = 0; ; offset += SNAPSHOT_PAGE_SIZE) {
    const page = await listSizingProductRecordsPage(connectionId, { offset, limit: SNAPSHOT_PAGE_SIZE });
    ids.push(...page.records.map((record) => record.externalId));
    if (page.records.length < SNAPSHOT_PAGE_SIZE || ids.length >= page.total) return ids;
  }
}

function notify(build: PreviewBuild) {
  for (const listener of [...build.listeners]) listener();
}

function startBuild(
  key: string,
  slot: Slot,
  connection: StoreConnectionRow,
  inputs: PreviewInputs,
  fingerprint: string,
  rawMaxAgeMs: number,
  scope?: PreviewScope,
): PreviewBuild {
  if (slot.building && !slot.building.cancelled) {
    if (slot.building.fingerprint === fingerprint) return slot.building;
    // Only one count per store at a time: an older one would spend the store's API budget on
    // numbers nothing will show.
    slot.building.cancelled = true;
  }

  const build: PreviewBuild = {
    fingerprint,
    startedAt: Date.now(),
    finishedAt: null,
    readAt: Date.now(),
    total: scope ? scope.externalIds.length : 0,
    done: 0,
    state: emptyState(0, scope !== undefined),
    cancelled: false,
    failed: null,
    finished: Promise.resolve(),
    listeners: new Set(),
  };
  build.finished = (async () => {
    try {
      const ids = scope ? [...scope.externalIds] : await snapshotIds(connection.id);
      build.total = ids.length;
      build.state.summary.total = ids.length;
      const retain = ids.length <= RETAIN_READS_MAX_PRODUCTS;
      const pager = await createCatalogPager(connection);
      for (let start = 0; start < ids.length; start += READ_SLICE) {
        if (build.cancelled) return;
        const slice = ids.slice(start, start + READ_SLICE);
        const raws = await getRawProducts(connection, slice, { maxAgeMs: rawMaxAgeMs, pager, retain });
        if (retain) build.readAt = Math.min(build.readAt, oldestFetchedAt(connection.id, slice) ?? Date.now());
        for (const id of slice) countProduct(build.state, raws.get(id), connection, inputs.context, scope !== undefined);
        build.done += slice.length;
        notify(build);
      }
      if (build.cancelled) return;
      build.finishedAt = Date.now();
      // A build started for an older fingerprint must not replace a newer one that finished first.
      if (!slot.completed || (slot.completed.finishedAt ?? 0) <= build.finishedAt) {
        slot.completed = build;
        slot.stale = false;
        void saveSnapshot(storagePath(key), toStored(build));
      }
    } catch (error) {
      build.failed = error;
      console.error(`[stage-five-preview] count failed for ${key}`, error);
    } finally {
      if (slot.building === build) slot.building = undefined;
      notify(build);
    }
  })();
  slot.building = build;
  return build;
}

/** Waits until `ready` says so, the build ends, or `ms` pass — whichever comes first. */
function waitFor(build: PreviewBuild, ready: () => boolean, ms: number): Promise<void> {
  if (ready() || build.finishedAt !== null || build.failed || build.cancelled) return Promise.resolve();
  return new Promise((resolve) => {
    const done = () => {
      clearTimeout(timer);
      build.listeners.delete(check);
      resolve();
    };
    const check = () => {
      if (ready() || build.finishedAt !== null || build.failed || build.cancelled || !buildIsLive(build)) done();
    };
    const timer = setTimeout(done, ms);
    build.listeners.add(check);
    void build.finished.then(done, done);
  });
}

function buildIsLive(build: PreviewBuild): boolean {
  return build.finishedAt === null && !build.failed && !build.cancelled;
}

// Persisted, so a restart or a second server instance answers from the last count instead of
// reading the whole store again. The fingerprint still decides whether that count may be served.
interface StoredBuild {
  fingerprint: string;
  startedAt: number;
  finishedAt: number;
  readAt: number;
  total: number;
  summary: GeneratedSizingSummary;
  entries: IndexEntry[];
  groups: UnresolvedSizingGroup[];
  chartKeys: string[];
  canonicalBrandKeys: string[];
}

const storagePath = (key: string) => `stage-five-preview-index/${key}.json.gz`;

function toStored(build: PreviewBuild): StoredBuild {
  return {
    fingerprint: build.fingerprint,
    startedAt: build.startedAt,
    finishedAt: build.finishedAt ?? Date.now(),
    readAt: build.readAt,
    total: build.total,
    summary: build.state.summary,
    entries: build.state.entries,
    groups: [...build.state.groups.values()],
    chartKeys: [...build.state.chartKeys],
    canonicalBrandKeys: [...build.state.canonicalBrandKeys],
  };
}

function fromStored(stored: StoredBuild): PreviewBuild | null {
  if (typeof stored?.fingerprint !== "string" || !Array.isArray(stored.entries) || !stored.summary) return null;
  return {
    fingerprint: stored.fingerprint,
    startedAt: stored.startedAt,
    finishedAt: stored.finishedAt,
    readAt: stored.readAt,
    total: stored.total,
    done: stored.total,
    state: {
      summary: stored.summary,
      entries: stored.entries,
      groups: new Map(
        stored.groups.map((group) => [`${group.brandKey}|${group.leafKey ?? ""}|${group.status}`, group]),
      ),
      chartKeys: new Set(stored.chartKeys),
      canonicalBrandKeys: new Set(stored.canonicalBrandKeys),
    },
    cancelled: false,
    failed: null,
    finished: Promise.resolve(),
    listeners: new Set(),
  };
}

async function slotFor(key: string): Promise<Slot> {
  const all = slots();
  let slot = all.get(key);
  if (!slot) {
    slot = { stale: false, loaded: false, lastUsed: Date.now() };
    all.set(key, slot);
    if (all.size > MAX_SLOTS) {
      const victims = [...all.entries()]
        .filter(([, candidate]) => !candidate.building)
        .sort((a, b) => a[1].lastUsed - b[1].lastUsed)
        .slice(0, all.size - MAX_SLOTS);
      for (const [victim] of victims) all.delete(victim);
    }
  }
  slot.lastUsed = Date.now();
  const current = slot;
  if (!current.loaded) {
    current.loading ??= (async () => {
      const stored = await loadSnapshot<StoredBuild>(storagePath(key));
      const restored = stored ? fromStored(stored) : null;
      if (restored && !current.completed) current.completed = restored;
      current.loaded = true;
    })();
    await current.loading;
  }
  return current;
}

/** How old a finished count may be before a read refreshes it: a large store's count takes long
 *  enough that refreshing it every ten minutes would keep the store's API budget busy for good. */
function refreshAfterMs(build: PreviewBuild): number {
  const took = (build.finishedAt ?? build.startedAt) - build.startedAt;
  return Math.max(PREVIEW_MAX_AGE_MS, took * 3);
}

interface Resolved {
  build: PreviewBuild;
  inputs: PreviewInputs;
  refreshing: boolean;
}

/**
 * The count to answer from. A finished count for the current inputs answers at once (refreshed
 * behind it when old). Without one, a count is started or joined and waited on until `ready`, or
 * for a while; after that the caller answers from what it has so far.
 */
async function resolveBuild(
  connection: StoreConnectionRow,
  mode: "swr" | "current",
  scope: PreviewScope | undefined,
  ready: (build: PreviewBuild) => boolean,
): Promise<Resolved> {
  const inputs = await previewInputs(connection);
  const fingerprint = scope
    ? createHash("sha1").update(JSON.stringify([inputs.fingerprint, [...scope.externalIds].sort()])).digest("hex")
    : inputs.fingerprint;
  const key = scope ? `${connection.id}:${scope.key}` : connection.id;
  const slot = await slotFor(key);
  const completed = slot.completed;

  if (completed && completed.fingerprint === fingerprint) {
    const age = Date.now() - (completed.finishedAt ?? 0);
    const readAge = Date.now() - completed.readAt;
    const refreshDue = slot.stale || age > refreshAfterMs(completed) || readAge > Math.max(PREVIEW_MAX_AGE_MS, refreshAfterMs(completed));
    // Only an age-based refresh re-reads the store; the count itself is current for every input.
    if (refreshDue) {
      startBuild(key, slot, connection, inputs, fingerprint, PREVIEW_MAX_AGE_MS, scope);
    }
    return { build: completed, inputs, refreshing: slot.building !== undefined && buildIsLive(slot.building) };
  }

  // Changed inputs reuse the products already read; only time passing re-reads the store.
  const build = startBuild(key, slot, connection, inputs, fingerprint, INPUT_CHANGE_RAW_MAX_AGE_MS, scope);
  await waitFor(build, () => ready(build), mode === "current" ? CURRENT_WAIT_MS : FIRST_ANSWER_WAIT_MS);
  if (build.failed) throw build.failed;
  if (mode === "current" && build.finishedAt === null) throw new PreviewBuildingError(build.done, build.total);
  return { build, inputs, refreshing: build.finishedAt === null };
}

function freshness(resolved: Resolved): SnapshotFreshness {
  const { build } = resolved;
  return {
    builtAt: build.finishedAt ?? build.startedAt,
    refreshing: resolved.refreshing,
    ...(build.finishedAt === null ? { progress: { done: build.done, total: build.total } } : {}),
  };
}

/**
 * The sizing outcome of every product as it would publish now.
 *
 * `swr` (screens) answers from the last count and refreshes behind it, or with the count so far
 * (`progress`) while a first one runs; `current` (the publish gate) answers only from a finished
 * count that reflects every input, so a confirmation is never given against a partial or outdated
 * number. It refuses with `PreviewBuildingError` while that count is still running.
 */
export async function summarizeGeneratedSizing(
  connection: StoreConnectionRow,
  options: { mode?: "swr" | "current"; scope?: PreviewScope } = {},
): Promise<GeneratedSizingSummary & SnapshotFreshness> {
  const resolved = await resolveBuild(connection, options.mode ?? "swr", options.scope, () => false);
  return { ...summaryOf(resolved.build, resolved.inputs.context.brandMappingCurrent), ...freshness(resolved) };
}

type ListingOptions = StageFiveFilters & {
  offset: number;
  limit: number;
  brandKeys?: string[] | null;
  brandTypes?: ReadonlyMap<string, BrandType>;
  scope?: PreviewScope;
};

/** Rows this product adds to a listing under the type and availability filters. */
function rowsUnder(entry: IndexEntry, filters: StageFiveFilters): number {
  const availability = filters.availability === undefined
    ? null
    : filters.availability === "IN_STOCK" ? IN_STOCK : OUT_OF_STOCK;
  const primary = filters.type !== "VARIANT" && (availability === null || entry.primary === availability) ? 1 : 0;
  if (filters.type === "PRIMARY") return primary;
  const variants = availability === null
    ? entry.variants[0] + entry.variants[1] + entry.variants[2]
    : entry.variants[availability];
  return primary + variants;
}

function entryMatches(entry: IndexEntry, query: string, brandKeys: ReadonlySet<string> | null): boolean {
  if (brandKeys && !brandKeys.has(entry.brandKey)) return false;
  return !query || entry.haystack.includes(query);
}

function rowMatches(record: StageFiveRecord, filters: StageFiveFilters): boolean {
  if (filters.type && record.row.type !== filters.type) return false;
  return !filters.availability || record.row.availability === filters.availability;
}

/**
 * One page of the generated catalog. Search and brand pick products (a product found shows its
 * rows); type and stock pick rows. Only the page's products are read and generated.
 */
export async function listGeneratedAcsStageFiveProducts(
  connection: StoreConnectionRow,
  options: ListingOptions,
): Promise<AcsStageFivePreview & SnapshotFreshness> {
  const query = options.query?.trim().toLowerCase() ?? "";
  const brandKeys = options.brandKeys ? new Set(options.brandKeys) : null;
  const end = options.offset + options.limit;
  const matchingRows = (build: PreviewBuild) => {
    let rows = 0;
    for (const entry of build.state.entries) {
      if (entryMatches(entry, query, brandKeys)) rows += rowsUnder(entry, options);
      if (rows >= end) return rows;
    }
    return rows;
  };
  const resolved = await resolveBuild(
    connection,
    "swr",
    options.scope,
    (build) => Date.now() - build.startedAt >= EARLY_PAGE_AFTER_MS && matchingRows(build) >= end,
  );
  const { build, inputs } = resolved;

  // Which products cover rows [offset, end), and where in the first of them the page starts.
  const pageEntries: IndexEntry[] = [];
  let skipInFirst = 0;
  let seen = 0;
  let total = 0;
  for (const entry of build.state.entries) {
    if (!entryMatches(entry, query, brandKeys)) continue;
    const rows = rowsUnder(entry, options);
    if (rows === 0) continue;
    if (seen + rows > options.offset && seen < end) {
      if (pageEntries.length === 0) skipInFirst = options.offset - seen;
      pageEntries.push(entry);
    }
    seen += rows;
    total += rows;
  }

  const raws = pageEntries.length === 0
    ? new Map<string, RawCatalogProduct>()
    : await getRawProducts(connection, pageEntries.map((entry) => entry.id), {
      maxAgeMs: Math.max(PREVIEW_MAX_AGE_MS, Date.now() - build.readAt),
    });
  const records: StageFiveRecord[] = [];
  for (const entry of pageEntries) {
    const raw = raws.get(entry.id);
    if (!raw) continue;
    const generated = generateProduct(raw, connection, inputs.context);
    if (generated) records.push(...generated.records.filter((record) => rowMatches(record, options)));
  }
  const page = records.slice(skipInFirst, skipInFirst + options.limit);
  const counts = {
    primary: page.filter((record) => record.row.type === "PRIMARY").length,
    variant: page.filter((record) => record.row.type === "VARIANT").length,
    inStock: page.filter((record) => record.row.availability === "IN_STOCK").length,
    outOfStock: page.filter((record) => record.row.availability === "OUT_OF_STOCK").length,
    otherAvailability: page.filter(
      (record) => record.row.availability !== "IN_STOCK" && record.row.availability !== "OUT_OF_STOCK",
    ).length,
  };

  return {
    rows: page.map((record) => withBrandType(record, options.brandTypes)),
    total,
    pageProductCount: counts.primary,
    counts,
    ...freshness(resolved),
  };
}

/** Starts a count if none is current, without waiting for it — for screens the merchant is likely
 *  to open next. */
export function warmGeneratedSizing(connection: StoreConnectionRow): void {
  void resolveBuild(connection, "swr", undefined, () => true).catch((error) =>
    console.error("[stage-five-preview warm]", connection.id, error),
  );
}

/** Kept for callers that know an input changed; the fingerprint would catch it on the next read. */
export function clearGeneratedStageFiveCache(connectionId?: string): void {
  if (connectionId) {
    const slot = slots().get(connectionId);
    if (slot) slot.stale = true;
    contextMemo.delete(connectionId);
  } else {
    contextMemo.clear();
  }
}
