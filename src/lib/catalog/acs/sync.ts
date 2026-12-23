import { AcsApiError, deleteProduct, importProducts, markOutOfStock } from "./client";
import { isAcsConfigured } from "./config";
import { ensureDynamicAttributeRegistered } from "./attributes-config";
import { getAcsProductSourceCategoryIds, getAcsVariantIds, markAcsProductOutOfStockIfExists } from "./catalog-reads";
import { buildAcsProductId } from "./isolation";
import {
  hasProductImage,
  PIPELINE_ATTRIBUTE_KEYS,
  rawCatalogProductToAcsProducts,
  type MapProductInput,
} from "./map-product";
import { mirroredIds } from "./mirror";
import type { AcsProduct } from "./types";

/**
 * ACS is the sole write path for the catalog — there is no pgvector table left to fall back to,
 * so every function here is what indexing actually depends on. Still best-effort in the sense
 * that a transient ACS error is logged and reported to the caller as a failure to retry, never
 * thrown past this module: the queue/webhook callers already have their own retry and
 * give-up machinery (see `process-queue.ts`'s `MAX_ATTEMPTS`), and re-implementing that here
 * would just be a second copy of it.
 */
export { isAcsConfigured };

function logAcsError(op: string, connectionId: string, detail: string, err: unknown): void {
  console.error(`[acs/sync ${op}]`, connectionId, detail, err);
}

/** Collects the distinct merchant-specific attribute keys a batch of mapped products actually
 *  carries — the `opt_*` catch-alls for option groups `map-product.ts` has no predefined ACS field
 *  for, plus whatever a merchant declared in Stage 1's Table 2 — and registers each with the catalog
 *  before the import that writes their values. Identified by excluding this app's own bookkeeping
 *  keys rather than by matching a prefix, so a newly declared attribute is never left unregistered
 *  (and therefore unfilterable) just because its key does not look like an option group's.
 *
 *  Registration only has to happen once per key per process (see `ensureDynamicAttributeRegistered`'s
 *  own cache), so this is cheap on every call after the first that sees a given key. */
async function ensureDynamicAttributesRegistered(connectionId: string, products: AcsProduct[]): Promise<void> {
  const keys = new Map<string, "TEXTUAL" | "NUMERICAL">();
  for (const product of products) {
    for (const [key, attribute] of Object.entries(product.attributes ?? {})) {
      if (PIPELINE_ATTRIBUTE_KEYS.has(key) || keys.has(key)) continue;
      keys.set(key, attribute.numbers ? "NUMERICAL" : "TEXTUAL");
    }
  }

  // Registered in every project this store writes to: its own catalog may not have the key yet.
  await Promise.all([...keys].map(([key, type]) => ensureDynamicAttributeRegistered(key, type, connectionId)));
}

const DELETE_CONCURRENCY = 20;

/** A variant's id is its primary's id, `::`, and its own (see `rawCatalogProductToAcsProducts`). */
function isVariantId(acsId: string): boolean {
  return acsId.includes("::");
}

/** The variants ACS names when it refuses to delete their primary ("has variants: [...]"). */
function variantsNamedIn(error: unknown, primaryId: string): string[] {
  if (!(error instanceof AcsApiError) || error.status !== 400 || !/has variants/i.test(error.body)) return [];
  const ids = [...error.body.matchAll(/\/products\/([^,\]\s"\\]+)/g)].map((match) => match[1]);
  return [...new Set(ids)].filter((id) => id !== primaryId);
}

async function deleteEach(ids: readonly string[], remove: (id: string) => Promise<unknown>): Promise<void> {
  for (let i = 0; i < ids.length; i += DELETE_CONCURRENCY) {
    await Promise.all(ids.slice(i, i + DELETE_CONCURRENCY).map(remove));
  }
}

/** A primary ACS still holds variants of (ones the current mapping no longer writes) loses them
 *  first: ACS refuses to delete it otherwise. */
async function deletePrimary(id: string): Promise<void> {
  try {
    await deleteProduct(id);
  } catch (error) {
    const variants = variantsNamedIn(error, id);
    if (variants.length === 0) throw error;
    await deleteEach(variants, deleteProduct);
    await deleteProduct(id);
  }
}

/**
 * Deletes ACS documents, every variant before any primary: ACS refuses to delete a primary that
 * still has variants. A document that will not go is logged and left, never thrown: these are
 * products no shopper is shown, and the write of the rest of a batch must not fail because of one.
 */
export async function deleteAcsDocuments(connectionId: string, ids: readonly string[]): Promise<number> {
  let removed = 0;
  const attempt = (remove: (id: string) => Promise<unknown>) => async (id: string) => {
    try {
      await remove(id);
      removed += 1;
    } catch (err) {
      logAcsError("deleteAcsDocuments", connectionId, id, err);
    }
  };
  await deleteEach(ids.filter(isVariantId), attempt(deleteProduct));
  await deleteEach(ids.filter((id) => !isVariantId(id)), attempt(deletePrimary));
  return removed;
}

/**
 * Takes the documents of products that lost their last image out of ACS. Only what the store's
 * mirror says is there is deleted; with no trusted mirror every document is deleted, which is safe
 * because a delete of a document that does not exist is a no-op.
 */
async function removeImageless(connectionId: string, documents: AcsProduct[]): Promise<void> {
  if (documents.length === 0) return;
  const ids = documents.map((product) => product.id);
  const present = await mirroredIds(connectionId, ids);
  await deleteAcsDocuments(connectionId, present ? ids.filter((id) => present.has(id)) : ids);
}

/**
 * The one write every path goes through — a publish, the hourly sync and a webhook edit alike.
 *
 * A product with no image anywhere is never written: no card can show it, and in ACS it would only
 * take the top of a page of results that are then all thrown away. One that already sits in ACS (an
 * image removed in the store) is deleted. It returns with its image on its next edit or sync.
 */
async function writeProducts(inputs: MapProductInput[]): Promise<void> {
  const mapped = inputs.map(rawCatalogProductToAcsProducts);
  const writable: AcsProduct[] = [];
  const imageless: AcsProduct[] = [];
  mapped.forEach((documents, index) => {
    (hasProductImage(inputs[index].raw) ? writable : imageless).push(...documents);
  });

  if (writable.length > 0) {
    await ensureDynamicAttributesRegistered(inputs[0].connectionId, writable);
    await importProducts(writable);
  }
  await removeImageless(inputs[0].connectionId, imageless);
}

/** Full upsert for one product — the webhook path's create-or-update. Uses `products:import`
 *  rather than `products.patch` even for a single item: import behaves as a genuine upsert
 *  regardless of whether the product already exists in ACS, while `patch` assumes it does and
 *  would 404 on a merchant's brand-new product. */
export async function syncProductToAcs(input: MapProductInput): Promise<boolean> {
  if (!isAcsConfigured()) return false;
  try {
    // PRIMARY plus every real VARIANT child (see `rawCatalogProductToAcsProducts`) — one product
    // in the merchant's store can be several documents in ACS once it has real per-SKU variants.
    await writeProducts([input]);
    return true;
  } catch (err) {
    logAcsError("syncProductToAcs", input.connectionId, input.raw.externalId, err);
    return false;
  }
}

/** Batch upsert for the backfill path. One `importProducts` call per invocation — the client
 *  itself splits into `IMPORT_BATCH_SIZE` chunks, so callers don't need to. */
export async function syncProductsToAcs(inputs: MapProductInput[]): Promise<boolean> {
  if (inputs.length === 0) return true;
  if (!isAcsConfigured()) return false;
  try {
    await writeProducts(inputs);
    return true;
  } catch (err) {
    // Batch failure — attribute to the batch's connection since a mixed-connection batch is not
    // expected in practice (process-queue.ts groups by connection before calling this).
    logAcsError("syncProductsToAcs", inputs[0]?.connectionId ?? "unknown", `batch of ${inputs.length}`, err);
    return false;
  }
}

/** Prefer this over an ACS delete when a product leaves the merchant's selected scope — Google's
 *  own guidance is to preserve user-event history rather than invalidate it (see the plan's
 *  "Delete vs. out-of-stock" risk). Unconditional: safe to call for a webhook `products/delete`
 *  event even without knowing whether ACS ever actually held the product. */
export async function markAcsProductOutOfStock(connectionId: string, externalId: string): Promise<void> {
  if (!isAcsConfigured()) return;
  try {
    const variantIds = await getAcsVariantIds(connectionId, externalId);
    await Promise.all([
      markOutOfStock(buildAcsProductId(connectionId, externalId)),
      ...variantIds.map((variantId) => markOutOfStock(variantId)),
    ]);
  } catch (err) {
    logAcsError("markAcsProductOutOfStock", connectionId, externalId, err);
  }
}

/** Same as `markAcsProductOutOfStock`, but reports whether the product actually existed —
 *  needed by the webhook "recategorised out of scope" path to tell a genuine removal from a
 *  product that was simply never in scope to begin with, purely for the outcome it reports. */
export async function downgradeAcsProductIfExists(connectionId: string, externalId: string): Promise<boolean> {
  if (!isAcsConfigured()) return false;
  try {
    return await markAcsProductOutOfStockIfExists(connectionId, externalId);
  } catch (err) {
    logAcsError("downgradeAcsProductIfExists", connectionId, externalId, err);
    return false;
  }
}

/**
 * Reads back what ACS already has recorded for this product's category membership, so a fresh
 * walk that only knows the one category it is currently walking can merge rather than overwrite.
 * Without this, a product that belongs to two selected categories would lose the other the
 * moment either category is re-walked on its own (see `mergeSourceCategories` in
 * process-queue.ts).
 *
 * `null` means the read failed and the answer is unknown; `[]` means ACS genuinely has nothing
 * recorded. Callers must not conflate them. An earlier version returned `[]` for both on the
 * reasoning that a missed merge would be "corrected on the next walk", which was wrong in a way
 * that quietly damaged the catalog: every ACS import replaces the whole product document, so a
 * merge against a wrongly-empty base rewrites the product with only the category currently being
 * walked. The other categories it belonged to are gone, and re-walking one of those restores it
 * while dropping this one. The product never converges — it just changes which searches can't
 * find it. Under the 429s a wide backfill draws, that applied to whole swathes of a catalog at
 * once.
 */
export async function fetchExistingAcsSourceCategoryIds(
  connectionId: string,
  externalId: string
): Promise<string[] | null> {
  if (!isAcsConfigured()) return [];
  try {
    return await getAcsProductSourceCategoryIds(connectionId, externalId);
  } catch (err) {
    logAcsError("fetchExistingAcsSourceCategoryIds", connectionId, externalId, err);
    return null;
  }
}
