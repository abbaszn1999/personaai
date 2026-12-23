import { addAcsSearch, type SessionMeter } from "@/lib/billing/session-meter";
import { backgroundJobsUseWorkflows } from "@/lib/jobs/mode";
import { getAcsAccessToken } from "./auth";
import {
  branchPath,
  catalogPath,
  chargeHeadersFor,
  defaultPlacementPath,
  getAcsConfig,
  sharedAcsProjectId,
  type AcsConfig,
} from "./config";
import { categoryScopeFilterClause, merchantFilterClause, parseAcsProductId } from "./isolation";
import { acsReadConfig, acsWriteConfigs } from "./routing";
import type {
  AcsImportRequestBody,
  AcsListProductsResponse,
  AcsOperation,
  AcsProduct,
  AcsSearchRequest,
  AcsSearchResponse,
  AcsUserEvent,
} from "./types";

const API_BASE = "https://retail.googleapis.com/v2";

/** ACS's own best-practice batch size for inline import — see the plan's "Sync in depth"
 *  section: 100/call is the safe batch size even though the API's absolute ceiling is higher. */
export const IMPORT_BATCH_SIZE = 100;

export class AcsApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly body: string,
    path: string
  ) {
    super(`ACS API error ${status} on ${path}: ${body}`);
  }
}

/**
 * Attempts per request, including the first.
 *
 * A backfill reads `source_category_ids` back for every product it is about to write, `CONCURRENCY`
 * at a time (see process-queue.ts), which is more than enough to draw 429s from ACS. Retrying
 * belongs here rather than at the call sites because a throttled read is indistinguishable, to a
 * caller, from a read of a product that does not exist — and one caller acting on that confusion
 * rewrites a product's category membership (see `fetchExistingAcsSourceCategoryIds`).
 */
const MAX_REQUEST_ATTEMPTS = 4;
const BASE_BACKOFF_MS = 250;
/** Longest single wait between attempts. */
const MAX_BACKOFF_MS = 30_000;
/**
 * Attempts for a product import. ACS's import quota is per minute and shared by every server
 * instance draining the queue, so four quick retries (~4s) gave up while the minute was still
 * spent: a 54,000-product publish lost 5,350 products that way. Eight attempts with the backoff
 * capped at 30s wait out about a minute and a half, long enough for the quota to refill.
 */
const IMPORT_REQUEST_ATTEMPTS = 8;

/** Both of these mean "rejected, not applied", so a retry cannot duplicate a write. 500 is left
 *  out on purpose: it says nothing about whether the write landed, and `userEvents:write` is the
 *  one call in this module that isn't idempotent. */
const RETRYABLE_STATUSES = new Set([429, 503]);

function backoffMs(attempt: number, retryAfter: string | null): number {
  const seconds = Number(retryAfter);
  if (Number.isFinite(seconds) && seconds > 0) return Math.min(seconds * 1000, MAX_BACKOFF_MS);
  // Jittered, because the requests being throttled here arrive as a parallel batch — a fixed
  // delay would send the whole batch back at the same instant and trip the same quota again.
  return Math.min(BASE_BACKOFF_MS * 2 ** attempt * (1 + Math.random()), MAX_BACKOFF_MS);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** A connection that drops mid-request leaves a write's outcome unknown, so only these are resent. */
const NETWORK_RETRY_METHODS = new Set(["GET", "DELETE"]);

/** A search is a POST that only reads, so resending one whose connection dropped changes nothing. */
function isIdempotent(path: string, init: RequestInit): boolean {
  return NETWORK_RETRY_METHODS.has((init.method ?? "GET").toUpperCase()) || path.endsWith(":search");
}

/** A request that has not answered by now is treated like a dropped connection. */
const DEFAULT_REQUEST_TIMEOUT_MS = 30_000;

interface FetchOptions {
  timeoutMs?: number;
  attempts?: number;
  /** The caller gave up (a shopper closed the chat): stop at once, never retry. */
  signal?: AbortSignal;
  /** Once per attempt Google may bill: one that answered, or one that timed out or dropped on the
   *  way back (it may have run). A rejected attempt (429, 503, any error status) is not billed. */
  onBillable?: () => void;
  /** The project this call works on, which it is charged to (see `chargeHeaders`). */
  project?: string;
}

/** Names the project a call is charged to, when it is not the service account's own (see
 *  `chargeHeadersFor`). */
const chargeHeaders = chargeHeadersFor;

async function acsFetch<T>(path: string, init: RequestInit, options: FetchOptions = {}): Promise<T> {
  const attempts = options.attempts ?? MAX_REQUEST_ATTEMPTS;
  for (let attempt = 0; ; attempt++) {
    options.signal?.throwIfAborted();
    const lastAttempt = attempt >= attempts - 1;
    let token: string;
    try {
      token = await getAcsAccessToken();
    } catch (error) {
      // Nothing reached ACS yet, so any request can try again.
      if (lastAttempt) throw error;
      await sleep(backoffMs(attempt, null));
      continue;
    }

    const timeout = AbortSignal.timeout(options.timeoutMs ?? DEFAULT_REQUEST_TIMEOUT_MS);
    const signal = options.signal ? AbortSignal.any([timeout, options.signal]) : timeout;
    let res: Response;
    let text: string;
    try {
      res = await fetch(`${API_BASE}/${path}`, {
        ...init,
        signal,
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
          ...chargeHeaders(options.project),
          ...init.headers,
        },
      });
      text = await res.text();
    } catch (error) {
      options.onBillable?.();
      if (options.signal?.aborted || !isIdempotent(path, init) || lastAttempt) throw error;
      await sleep(backoffMs(attempt, null));
      continue;
    }

    if (res.ok) {
      options.onBillable?.();
      return text ? (JSON.parse(text) as T) : ({} as T);
    }

    if (!RETRYABLE_STATUSES.has(res.status) || lastAttempt) {
      throw new AcsApiError(res.status, text, path);
    }

    await sleep(backoffMs(attempt, res.headers.get("retry-after")));
  }
}

function chunk<T>(items: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}

/** Product ids come from merchant platforms. Shopify GIDs contain `:` and `/`, so they must be
 * encoded as one REST path segment rather than being interpreted as part of the resource path. */
function productPath(config: AcsConfig, productId: string): string {
  return `${branchPath(config)}/products/${encodeURIComponent(productId)}`;
}

const STORE_ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The store a document belongs to, read off its id (`<store>_<product>`); null for an id that does
 *  not start with one, which goes to the shared project as every document did before. */
function storeOf(acsProductId: string): string | null {
  const { connectionId } = parseAcsProductId(acsProductId);
  return acsProductId.charAt(connectionId.length) === "_" && STORE_ID_PATTERN.test(connectionId) ? connectionId : null;
}

async function writeConfigsOf(store: string | null): Promise<AcsConfig[]> {
  return store ? acsWriteConfigs(store) : [getAcsConfig()];
}

async function readConfigOf(store: string | null): Promise<AcsConfig> {
  return store ? acsReadConfig(store) : getAcsConfig();
}

/** The store of an ACS visitor id (`<store>:<visitor>`), or null for a system visitor. */
function storeOfVisitor(visitorId: string): string | null {
  const store = visitorId.slice(0, 36);
  return visitorId.charAt(36) === ":" && /^[0-9a-f-]{36}$/i.test(store) ? store : null;
}

/**
 * Ceiling on `products:import` calls this process starts per minute.
 *
 * Google's default quota is 100 product imports per minute per project, and that one project
 * serves every store, the hourly reconcile and webhook edits alike. The queue drains several
 * batches at once (see `DRAIN_CONCURRENCY` in process-queue.ts), so without a ceiling of its own a
 * large publish would run straight into that quota and spend its time in 429 backoff.
 *
 * The ceiling is per process, and production autoscales to as many as four instances, every one
 * draining the same queue. At 60 each, three instances asked for 180 a minute and a 54,000-product
 * publish lost 5,350 products to 429s. The default is therefore the project quota split four ways
 * with headroom (4 × 22 = 88). A deployment with a raised quota, or a different instance ceiling,
 * sets `ACS_IMPORTS_PER_MINUTE` to (quota × 0.9) ÷ max instances.
 */
const DEFAULT_IMPORTS_PER_MINUTE = 22;
const IMPORT_WINDOW_MS = 60_000;

function importsPerMinute(): number {
  const configured = Number(process.env.ACS_IMPORTS_PER_MINUTE);
  return Number.isInteger(configured) && configured > 0 ? configured : DEFAULT_IMPORTS_PER_MINUTE;
}

/** This process's own record of import calls, per project: start times in the last minute, oldest
 *  first, and the queue callers take slots through one at a time, so a burst of parallel batches
 *  waits its turn rather than all reading the same free slot. */
interface OwnImportWindow {
  starts: number[];
  queue: Promise<void>;
}
const ownImportWindows = new Map<string, OwnImportWindow>();

/** Imports a minute for every machine together when jobs run on Render Workflows: Google allows 100 per
 *  project, and a burst of a few on top of this stays under it. */
const DEFAULT_SHARED_IMPORTS_PER_MINUTE = 90;
const SHARED_IMPORT_BURST = 5;

let sharedLimiter: Promise<typeof import("@/lib/db/background-jobs") | null> | null = null;

/** Whether a project is the shared one every store used before having its own. */
function isSharedProject(project: string | undefined): boolean {
  return !project || project === sharedAcsProjectId();
}

function sharedImportsPerMinute(project: string | undefined): number {
  const configured = Number(
    isSharedProject(project) ? process.env.ACS_SHARED_IMPORTS_PER_MINUTE : process.env.ACS_IMPORTS_PER_MINUTE_PER_PROJECT,
  );
  return Number.isInteger(configured) && configured > 0 ? configured : DEFAULT_SHARED_IMPORTS_PER_MINUTE;
}

/** Every machine counts each project's allowance under one name. The shared project keeps the name it
 *  always had, so servers on the old and the new code count together while a release rolls out. */
function importAllowanceName(project: string | undefined): string {
  return isSharedProject(project) ? "acs-imports" : `acs-imports:${project}`;
}

/** Waits for this machine's turn in the project's allowance all machines share. False when the
 *  database did not answer, and the caller falls back to a limit of its own. */
async function waitForSharedImportSlot(project: string | undefined): Promise<boolean> {
  // Loaded on first use, and once: this module also serves scripts with no database settings.
  sharedLimiter ??= import("@/lib/db/background-jobs").catch(() => null);
  const limiter = await sharedLimiter;
  const waitMs =
    limiter &&
    (await limiter.reserveRateSlot(importAllowanceName(project), sharedImportsPerMinute(project), SHARED_IMPORT_BURST));
  if (waitMs === null) return false;
  if (waitMs > 0) await sleep(waitMs);
  return true;
}

/** Waits until starting one more import call into this project keeps within its import quota: the
 *  allowance shared by every machine when jobs run on Workflows, otherwise this process's own
 *  `importsPerMinute()`. Each project has its own allowance; no project given means the shared one. */
export async function acquireImportSlot(project?: string): Promise<void> {
  if (backgroundJobsUseWorkflows() && (await waitForSharedImportSlot(project))) return;
  return acquireOwnImportSlot(project);
}

function acquireOwnImportSlot(project: string | undefined): Promise<void> {
  const name = importAllowanceName(project);
  let window = ownImportWindows.get(name);
  if (!window) {
    window = { starts: [], queue: Promise.resolve() };
    ownImportWindows.set(name, window);
  }
  const own = window;
  const slot = own.queue.then(async () => {
    const limit = importsPerMinute();
    for (;;) {
      const now = Date.now();
      while (own.starts.length > 0 && now - own.starts[0] >= IMPORT_WINDOW_MS) own.starts.shift();
      if (own.starts.length < limit) {
        own.starts.push(now);
        return;
      }
      await sleep(own.starts[0] + IMPORT_WINDOW_MS - now);
    }
  });
  own.queue = slot.catch(() => undefined);
  return slot;
}

/** Test hook: forgets every recorded import start. */
export function resetImportSlotsForTests(): void {
  ownImportWindows.clear();
}

/**
 * Bulk-imports products in `IMPORT_BATCH_SIZE` chunks. Always `INCREMENTAL` — this app never
 * calls `FULL` reconciliation against the shared catalog, since a `FULL` batch diffs and deletes
 * anything *not* present in it, and a merchant-scoped batch would delete every other merchant's
 * products it doesn't happen to include. Full recatalogs use `OUT_OF_STOCK` patches instead, per
 * the plan's sync-mapping table.
 *
 * Every product must already carry the `merchant_id` attribute from the mapper — this function
 * does not add it, since it has no per-product connection context of its own once given a flat
 * `AcsProduct[]`. Callers must build products via `rawCatalogProductToAcsProduct`, never by hand.
 *
 * Each store's documents go to every project the store writes to (`acsWriteConfigs`): its own, or both
 * its own and the shared one while it is filling. A store is read off each document's id.
 */
export async function importProducts(products: AcsProduct[]): Promise<void> {
  const byStore = new Map<string | null, AcsProduct[]>();
  for (const product of products) {
    const store = storeOf(product.id);
    const list = byStore.get(store);
    if (list) list.push(product);
    else byStore.set(store, [product]);
  }

  for (const [store, documents] of byStore) {
    const targets = await writeConfigsOf(store);
    for (const batch of chunk(documents, IMPORT_BATCH_SIZE)) {
      const body: AcsImportRequestBody = {
        inputConfig: { productInlineSource: { products: batch } },
        reconciliationMode: "INCREMENTAL",
      };
      let rejected = 0;
      for (const config of targets) {
        await acquireImportSlot(config.projectId);
        const operation = await acsFetch<AcsOperation>(
          `${branchPath(config)}/products:import`,
          { method: "POST", body: JSON.stringify(body) },
          { attempts: IMPORT_REQUEST_ATTEMPTS, project: config.projectId },
        );
        rejected = Math.max(rejected, await awaitImportOperation(operation, config.projectId));
      }

      await withMirror(async (mirror) => {
        await mirror.mirrorImported(batch);
        // The rejected documents are not identifiable from the samples, so the mirror is re-checked
        // against ACS instead of trusted to have them right.
        if (rejected > 0) await mirror.mirrorUntrusted(batch);
      });
    }
  }
}

/** Keeps the Stage 5 mirror in step with a write ACS has accepted. Never fails that write: a mirror
 *  that missed it is re-checked against ACS before it is trusted again. */
async function withMirror(update: (mirror: typeof import("./mirror")) => Promise<void>): Promise<void> {
  try {
    await update(await import("./mirror"));
  } catch (error) {
    console.warn("[acs/client mirror]", error instanceof Error ? error.message : error);
  }
}

/** How long one import batch's operation gets to finish. `IMPORT_BATCH_SIZE` products normally
 *  complete in seconds; the ceiling is here so a stuck operation fails its batch — and lets the
 *  queue redeliver it — rather than holding a claimed message past its visibility timeout. */
const IMPORT_POLL_TIMEOUT_MS = 60_000;
const IMPORT_POLL_INTERVAL_MS = 1_000;

/**
 * Blocks until an import operation reports done, and throws if it failed.
 *
 * Accepting the initial 200 as success was wrong: that response only acknowledges that ACS
 * received the batch. An import that is rejected wholesale still returns it, so the queue counted
 * every product in the batch as indexed and `catalog_sync_progress` climbed to a full count over
 * an index holding nothing. Failing here instead lets `syncProductsToAcs` report the batch as
 * failed, which is what leaves its messages on the queue to be retried.
 */
async function awaitImportOperation(operation: AcsOperation, project?: string): Promise<number> {
  const deadline = Date.now() + IMPORT_POLL_TIMEOUT_MS;
  let current = operation;

  while (!current.done) {
    if (!current.name) throw new Error("ACS import returned no operation name to poll");
    if (Date.now() > deadline) throw new Error(`ACS import ${current.name} did not finish within ${IMPORT_POLL_TIMEOUT_MS}ms`);

    await sleep(IMPORT_POLL_INTERVAL_MS);
    current = await acsFetch<AcsOperation>(current.name, { method: "GET" }, { project });
  }

  if (current.error) throw new Error(`ACS import failed: ${current.error.message ?? JSON.stringify(current.error)}`);

  // Individual rejections don't fail the operation, and the rest of the batch is already indexed.
  // Throwing on them would make one permanently-malformed product retry — and eventually
  // discard — the hundreds imported alongside it, so they're logged rather than raised. Logging
  // is still the whole point: the alternative to seeing them here is not seeing them at all.
  const samples = current.response?.errorSamples ?? [];
  if (samples.length > 0) {
    const detail = samples.slice(0, 3).map((sample) => sample.message ?? JSON.stringify(sample));
    console.error(`[acs/client importProducts] ACS rejected ${samples.length} product(s) in this batch:`, detail);
  }
  return samples.length;
}

/** A masked patch only ever needs `id` plus whatever fields `updateMask` names — the full
 *  `AcsProduct` shape (with its required `title`/`categories`) would force every caller to
 *  re-send fields nothing changed about, just to satisfy the type. */
export type AcsProductPatch = Partial<AcsProduct> & Pick<AcsProduct, "id">;

/** Single-item update for the webhook path — same "send only what changed" shape as today's
 *  Supabase upsert. `updateMask` is a comma-joined list of top-level field paths; omit it to
 *  replace the whole product (rare — most callers want a mask). */
export async function patchProduct(product: AcsProductPatch, updateMask?: string[]): Promise<void> {
  const store = storeOf(product.id);
  const [targets, read] = await Promise.all([writeConfigsOf(store), readConfigOf(store)]);
  const query = updateMask?.length ? `?updateMask=${encodeURIComponent(updateMask.join(","))}` : "";
  for (const config of targets) {
    try {
      await acsFetch(`${productPath(config, product.id)}${query}`, { method: "PATCH", body: JSON.stringify(product) }, { project: config.projectId });
    } catch (err) {
      // A store that is filling may not have this product in its new project yet. It arrives there
      // with the rest of the catalog, written as the store has it then, so the edit is not lost.
      const notYetThere = config.projectId !== read.projectId && err instanceof AcsApiError && err.status === 404;
      if (!notYetThere) throw err;
    }
  }
}

/**
 * Prefer this over `products.delete` for a product no longer current — Google's own guidance is
 * explicit that deleting invalidates the user-event history tied to that product (see the plan's
 * "Delete vs. out-of-stock" risk). Reserve actual deletion for genuine duplicates/errors, and for
 * a merchant disconnecting their store entirely — there is no ongoing catalog left for that
 * user-event history to serve at that point (see `deleteAllAcsProductsForConnection`).
 */
export async function markOutOfStock(acsProductId: string): Promise<void> {
  await patchProduct({ id: acsProductId, availability: "OUT_OF_STOCK" }, ["availability"]);
  await withMirror((mirror) => mirror.mirrorAvailability(acsProductId, "OUT_OF_STOCK"));
}

/**
 * Idempotent, and returns whether this call is what removed the product.
 *
 * A 404 is success, not failure: it means the product is already in the state this function
 * exists to produce. That matters because ACS's search index lags deletion by enough that a
 * bulk sweep driven by search results will legitimately be handed ids it has already deleted —
 * treating those as errors aborts the sweep partway through and strands the rest (see
 * `deleteAllAcsProductsForConnection`).
 */
export async function deleteProduct(acsProductId: string): Promise<boolean> {
  let removed = false;
  for (const config of await writeConfigsOf(storeOf(acsProductId))) {
    try {
      await acsFetch(productPath(config, acsProductId), { method: "DELETE" }, { project: config.projectId });
      removed = true;
    } catch (err) {
      if (!(err instanceof AcsApiError && err.status === 404)) throw err;
    }
  }
  await withMirror((mirror) => mirror.mirrorDeleted(acsProductId));
  return removed;
}

/**
 * Reads products from ProductService itself rather than the search index. The latter is
 * eventually consistent, so it cannot be the source of truth for destructive cleanup.
 *
 * `config` is the project to list: the shared one unless given. A store's own walk passes
 * `acsReadConfig(store)`.
 */
export async function listProducts(
  pageToken?: string,
  options: { readMask?: string; filter?: string; config?: AcsConfig } = {},
): Promise<AcsListProductsResponse> {
  const config = options.config ?? getAcsConfig();
  // ProductService otherwise applies a narrow default read mask that omits type, parent,
  // availability and custom attributes, so the default here is everything. A caller that knows
  // exactly which fields it reads (the Stage 5 mirror) can name them and page less data.
  const params = new URLSearchParams({ pageSize: "1000", readMask: options.readMask ?? "*" });
  // ProductService's own filter, not search's: `primary_product_id = "<id>"` lists a product's variants.
  if (options.filter) params.set("filter", options.filter);
  if (pageToken) params.set("pageToken", pageToken);
  return acsFetch<AcsListProductsResponse>(`${branchPath(config)}/products?${params}`, { method: "GET" }, { project: config.projectId });
}

/** Single-item lookup, used by the catalog-reads and sync paths to read back what ACS already
 *  holds for a product (its `source_category_ids` attribute, or simply whether it exists at
 *  all) before deciding how to write it. Returns `null` on a 404 rather than throwing — "doesn't
 *  exist yet" is an expected, ordinary outcome for every caller of this function. */
export async function getProduct(acsProductId: string): Promise<AcsProduct | null> {
  const config = await readConfigOf(storeOf(acsProductId));
  try {
    return await acsFetch<AcsProduct>(productPath(config, acsProductId), { method: "GET" }, { project: config.projectId });
  } catch (err) {
    if (err instanceof AcsApiError && err.status === 404) return null;
    throw err;
  }
}

/**
 * Sent on every search, because the server default is `DISABLED` and that default is wrong for
 * how this app queries.
 *
 * With expansion off, ACS treats a query as strictly conjunctive: every additional word narrows
 * the result set, and one word absent from the catalog's text empties it. Retrieval here does not
 * pass a shopper's two-word phrase through — it passes a written description of the ideal item —
 * so the default guarantees zero results for exactly the descriptive queries the agent is built
 * around. `pinUnexpandedResults` keeps genuine exact matches on top, so widening only ever adds
 * to the tail rather than reordering a result set that was already good.
 */
const QUERY_EXPANSION_SPEC = { condition: "AUTO", pinUnexpandedResults: true } as const;

export interface SearchOptions {
  connectionId: string;
  /** The merchant's currently-selected categories, expanded to include descendants — same value
   *  every pgvector read is scoped by. Required, not optional, for the same reason
   *  `merchantFilterClause` is non-skippable: this is the other half of the isolation boundary
   *  (see `categoryScopeFilterClause`). An empty scope is a valid input — it means "search
   *  nothing" — and is handled by the caller short-circuiting before this is ever called, exactly
   *  like `searchCatalogProducts`/`filterCatalogProducts` do today. */
  categoryScope: readonly string[];
  visitorId: string;
  query?: string;
  pageSize?: number;
  /** Additional filter clauses beyond the mandatory merchant/scope ones, e.g. category/price/brand
   *  from `filter-builder.ts`. ANDed with them — never a replacement for either. */
  extraFilter?: string;
  pageCategories?: string[];
  /** Set from a previous call's `nextPageToken` to fetch the next page. Used by the
   *  catalog-reads facet/browse paths, which need more than one page's worth of results. */
  pageToken?: string;
  /** Set only for a shopper turn. Catalog maintenance omits it, and a `system:` visitor is
   *  never charged even if one is passed. */
  meter?: SessionMeter;
  /** Aborts the search when the shopper leaves. */
  signal?: AbortSignal;
}

/**
 * A shopper waits on every search, so it gets a short timeout and one retry instead of the long
 * backoff maintenance calls can afford, and at most this many run at once per instance: the ACS
 * quota is shared by every store, and a burst past it would turn into retries that make it worse.
 */
const SEARCH_TIMEOUT_MS = 8_000;
const SEARCH_ATTEMPTS = 2;
const MAX_CONCURRENT_SEARCHES = 48;

let activeSearches = 0;
const waitingSearches: Array<() => void> = [];

async function withSearchSlot<T>(work: () => Promise<T>): Promise<T> {
  if (activeSearches >= MAX_CONCURRENT_SEARCHES) {
    await new Promise<void>((resolve) => waitingSearches.push(resolve));
  } else {
    activeSearches += 1;
  }
  try {
    return await work();
  } finally {
    const next = waitingSearches.shift();
    if (next) next();
    else activeSearches -= 1;
  }
}

/**
 * The one chokepoint every retrieval mode must call through. `merchantFilterClause` and
 * `categoryScopeFilterClause` are always present and always ANDed first — there is no parameter
 * that lets a caller omit either, which is the point: the isolation boundary can't be forgotten
 * by a future call site the way an easily-skipped optional argument could be.
 */
export async function searchProducts(options: SearchOptions): Promise<AcsSearchResponse> {
  const scopeClause = categoryScopeFilterClause(options.categoryScope);
  // An empty scope means "select nothing", never "no restriction" — the same rule pgvector's
  // reads enforce. Failing loudly here catches a caller that forgot to short-circuit rather than
  // silently handing back another merchant's — or this merchant's deselected — products.
  if (!scopeClause) {
    throw new Error("searchProducts: categoryScope must not be empty — callers must short-circuit before calling");
  }

  const clauses = [merchantFilterClause(options.connectionId), scopeClause];
  if (options.extraFilter) clauses.push(`(${options.extraFilter})`);

  const meter = options.meter && !options.visitorId.startsWith("system:") ? options.meter : undefined;
  if (!options.meter) return searchProductsRaw(clauses.join(" AND "), options, { signal: options.signal });
  return withSearchSlot(() =>
    searchProductsRaw(clauses.join(" AND "), options, {
      timeoutMs: SEARCH_TIMEOUT_MS,
      attempts: SEARCH_ATTEMPTS,
      signal: options.signal,
      onBillable: meter ? () => addAcsSearch(meter) : undefined,
    })
  );
}

/**
 * The escape hatch beneath `searchProducts`, for the handful of call sites that need a filter
 * `searchProducts`'s mandatory inclusion-scope clause can't express — most notably pruning,
 * which has to find products *outside* a scope rather than inside one. Callers here are on their
 * own for isolation: each one must still fold in `merchantFilterClause` itself, since nothing
 * about this signature enforces it the way `searchProducts` does.
 */
export async function searchProductsRaw(
  filter: string,
  options: Pick<SearchOptions, "connectionId" | "visitorId" | "query" | "pageSize" | "pageCategories" | "pageToken">,
  fetchOptions: FetchOptions = {}
): Promise<AcsSearchResponse> {
  // The store's own project once it has moved; the shared one until then.
  const config = await acsReadConfig(options.connectionId);

  const body: AcsSearchRequest = {
    placement: defaultPlacementPath(config),
    visitorId: options.visitorId,
    query: options.query ?? "",
    pageSize: options.pageSize ?? 10,
    filter,
    pageCategories: options.pageCategories,
    pageToken: options.pageToken,
    queryExpansionSpec: QUERY_EXPANSION_SPEC,
  };

  return acsFetch<AcsSearchResponse>(
    `${defaultPlacementPath(config)}:search`,
    { method: "POST", body: JSON.stringify(body) },
    { ...fetchOptions, project: config.projectId }
  );
}

/**
 * Records one behavioral signal (search / detail-page-view / add-to-cart / ...) against the
 * catalog-wide `userEvents.write` endpoint. Unlike products and searches, user events carry no
 * `merchant_id` filter of their own — isolation here rides entirely on `visitorId` already being
 * connection-namespaced (see `buildAcsVisitorId`) and on `productDetails` already referencing
 * connection-namespaced product ids (see `buildAcsProductId`), so there is nothing to enforce at
 * this call site.
 *
 * Written where the store's shoppers search (its read project), so Google learns from them there. The
 * store is read off the visitor id; a visitor id without one goes to the shared project.
 */
export async function writeUserEvent(event: AcsUserEvent): Promise<void> {
  const store = storeOfVisitor(event.visitorId);
  const config = store ? await acsReadConfig(store) : getAcsConfig();
  const body: AcsUserEvent = { ...event, eventTime: event.eventTime ?? new Date().toISOString() };
  await acsFetch(
    `${catalogPath(config)}/userEvents:write`,
    { method: "POST", body: JSON.stringify(body) },
    { project: config.projectId },
  );
}
