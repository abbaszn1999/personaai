import { pathConfigDocument } from "@/lib/catalog/path-config/build";
import type { AcsAvailability, AcsProduct } from "./types";
import {
  toStageFiveRecord,
  withBrandType,
  type AcsStageFiveListing,
  type StageFiveFilters,
  type StageFiveRecord,
} from "./stage-five-record";
import type { BrandType } from "@/lib/db/sizing-coverage";

/**
 * The per-store copy of what this app wrote to ACS (`acs_catalog_mirror`).
 *
 * ACS can only list its whole shared branch — every tenant's documents — so reading one store's
 * catalog from it costs a walk proportional to everyone's catalogs. This mirror is written next to
 * every ACS write (import, availability patch, delete) and lets Stage 5 page one store, and the
 * agents' path config rebuild from it, in the database instead. It is trusted only while
 * `acs_catalog_mirror_state.complete_at` is set: a full
 * walk reconciles it with ACS and sets that, and any failed mirror write clears it, so readers fall
 * back to walking ACS rather than serving a copy that may have missed something.
 *
 * Writes here swallow their own errors, so a missing table (migration not applied yet) or a database
 * hiccup never fails the ACS write it follows. The Stage 5 and path config reads tell the two apart:
 * a missing table means "walk ACS", a database that could not answer throws `MirrorReadError`.
 */

const MIRROR = "acs_catalog_mirror";
/** Postgres `query_canceled`: what a statement timeout reports. */
const STATEMENT_TIMEOUT = "57014";
const PRUNE_ATTEMPTS = 4;
const PRUNE_RETRY_MS = 20_000;
const STATE = "acs_catalog_mirror_state";
const WRITE_CHUNK = 500;
/** How long a missing table disables the mirror before it is tried again. */
const DISABLE_MS = 10 * 60_000;
/** How old a reconciliation may get before the worker walks ACS for the store again. Every write to
 *  ACS is mirrored as it happens and a failed one clears the trust at once, so this only catches
 *  what neither noticed; a large store's reconciliation rewrites half a million rows. */
export const MIRROR_REPAIR_AGE_MS = 7 * 24 * 60 * 60_000;
/** Past this the worker has evidently not been repairing, and the path config stops relying on it. */
const MIRROR_TRUST_MAX_AGE_MS = 2 * MIRROR_REPAIR_AGE_MS;
/** How long an untrusted mirror is left alone first: the publish whose write failed may still be
 *  running, or be walking ACS itself, and a struggling database gets to recover. */
const MIRROR_REPAIR_QUIET_MS = 10 * 60_000;
/** Pauses before trying a read or a trust change again. */
const RETRY_DELAYS_MS = [1_000, 4_000];

let disabledUntil = 0;

type Db = typeof import("@/lib/supabase/server").db;

async function database(): Promise<Db | null> {
  if (Date.now() < disabledUntil) return null;
  try {
    return (await import("@/lib/supabase/server")).db;
  } catch {
    // No server credentials in this process (a script, a test): there is nothing to mirror into.
    disabledUntil = Date.now() + DISABLE_MS;
    return null;
  }
}

/** True when the error says the mirror's tables do not exist yet, which disables it for a while. */
function missingTable(error: { code?: string; message?: string } | null | undefined): boolean {
  if (!error) return false;
  const missing = error.code === "42P01" || error.code === "PGRST205" || error.code === "PGRST202" ||
    /does not exist|could not find the (table|function)/i.test(error.message ?? "");
  if (missing) {
    if (Date.now() >= disabledUntil) {
      console.warn("[acs/mirror] mirror tables are missing; Stage 5 keeps reading ACS directly");
    }
    disabledUntil = Date.now() + DISABLE_MS;
  }
  return missing;
}

/**
 * The mirror exists but could not be read just now (a statement timeout, a lost connection). Not the
 * same as "not trusted": walking ACS instead would rewrite the whole store's mirror into the very
 * database that is struggling, so readers let this fail and the caller tries again later.
 */
export class MirrorReadError extends Error {
  constructor(where: string, cause: unknown) {
    const message = (cause as { message?: string } | null)?.message ?? String(cause);
    super(`Could not ${where} from the catalog mirror: ${message}`);
    this.name = "MirrorReadError";
  }
}

const pause = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** Runs a query until it succeeds, at most once more per delay. A missing table is not retried. */
async function withRetry<T extends { error: { code?: string; message?: string } | null }>(query: () => PromiseLike<T>): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    const result = await query();
    if (!result.error || attempt >= RETRY_DELAYS_MS.length || missingTable(result.error)) return result;
    await pause(RETRY_DELAYS_MS[attempt]);
  }
}

function report(where: string, error: { code?: string; message?: string } | null | undefined): void {
  if (error && !missingTable(error)) console.warn(`[acs/mirror ${where}]`, error.message ?? error);
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The store a document belongs to: its `merchant_id`, or the connection id it is prefixed with. */
export function mirrorConnectionId(product: Pick<AcsProduct, "id" | "attributes">): string | null {
  const merchant = product.attributes?.merchant_id?.text?.[0];
  if (merchant && UUID.test(merchant)) return merchant;
  return connectionIdFromAcsId(product.id);
}

export function connectionIdFromAcsId(acsId: string): string | null {
  const prefix = acsId.slice(0, acsId.indexOf("_"));
  return UUID.test(prefix) ? prefix : null;
}

export function toMirrorRow(product: AcsProduct, connectionId: string, writtenAt: string) {
  const record = toStageFiveRecord(product);
  return {
    connection_id: connectionId,
    acs_id: product.id,
    primary_id: product.primaryProductId ?? product.id,
    product_type: record.row.type,
    availability: record.row.availability,
    brand_key: record.brandKey,
    haystack: record.haystack,
    record: record.row,
    document: pathConfigDocument(product),
    publish_id: product.attributes?.persona_publish_id?.text?.[0] ?? null,
    written_at: writtenAt,
  };
}

/** Clears trust in a store's mirror, so the worker reconciles it with ACS. Retried, because the write
 *  that failed and this one share a database: losing both would leave a wrong mirror trusted. */
async function markIncomplete(db: Db, connectionIds: Iterable<string>): Promise<void> {
  const rows = [...new Set(connectionIds)].map((connectionId) => ({
    connection_id: connectionId,
    complete_at: null,
    updated_at: new Date().toISOString(),
  }));
  if (rows.length === 0) return;
  const { error } = await withRetry(() => db.from(STATE).upsert(rows, { onConflict: "connection_id" }));
  report("markIncomplete", error);
}

/** Makes sure the worker knows a store that has rows but was never reconciled. A store it already
 *  knows is left as it is. */
export async function requestMirrorRepair(connectionId: string): Promise<void> {
  const db = await database();
  if (!db) return;
  try {
    const { error } = await db
      .from(STATE)
      .upsert({ connection_id: connectionId, complete_at: null }, { onConflict: "connection_id", ignoreDuplicates: true });
    report("request repair", error);
  } catch (error) {
    console.warn("[acs/mirror requestMirrorRepair]", error instanceof Error ? error.message : error);
  }
}

/**
 * The stores whose mirror needs a walk of ACS, oldest first: every untrusted one that has been quiet
 * for a while, or, when there is none, the few whose last reconciliation is too old.
 */
export async function listMirrorsToRepair(limits: { untrusted: number; aged: number }): Promise<string[]> {
  const db = await database();
  if (!db) return [];
  const ids = (data: unknown) => ((data ?? []) as Array<{ connection_id: string }>).map((row) => row.connection_id);
  const untrusted = await db
    .from(STATE)
    .select("connection_id")
    .is("complete_at", null)
    .lt("updated_at", new Date(Date.now() - MIRROR_REPAIR_QUIET_MS).toISOString())
    .order("updated_at", { ascending: true })
    .limit(limits.untrusted);
  if (untrusted.error) {
    report("list untrusted", untrusted.error);
    return [];
  }
  if (ids(untrusted.data).length > 0) return ids(untrusted.data);
  const aged = await db
    .from(STATE)
    .select("connection_id")
    .lt("complete_at", new Date(Date.now() - MIRROR_REPAIR_AGE_MS).toISOString())
    .order("complete_at", { ascending: true })
    .limit(limits.aged);
  report("list aged", aged.error);
  return aged.error ? [] : ids(aged.data);
}

const MIN_WRITE_CHUNK = 50;

/**
 * Writes rows in chunks. A chunk that hits the statement timeout is written again as two halves: the
 * first attempt left what it read in memory, so a half that follows is far quicker, and one slow
 * moment does not cost the store its trusted mirror. Returns the error that could not be got past.
 */
async function upsertRows(
  db: Db,
  rows: ReturnType<typeof toMirrorRow>[],
  chunk = WRITE_CHUNK,
): Promise<{ code?: string; message?: string } | null> {
  for (let i = 0; i < rows.length; i += chunk) {
    const part = rows.slice(i, i + chunk);
    const { error } = await db.from(MIRROR).upsert(part, { onConflict: "connection_id,acs_id" });
    if (!error) continue;
    if (error.code !== STATEMENT_TIMEOUT || part.length <= MIN_WRITE_CHUNK) return error;
    const failed = await upsertRows(db, part, Math.ceil(part.length / 2));
    if (failed) return failed;
  }
  return null;
}

/** After a successful ACS import: the documents it wrote, as ACS now holds them. */
export async function mirrorImported(products: readonly AcsProduct[]): Promise<void> {
  const db = await database();
  if (!db || products.length === 0) return;
  const writtenAt = new Date().toISOString();
  const rows = products.flatMap((product) => {
    const connectionId = mirrorConnectionId(product);
    return connectionId ? [toMirrorRow(product, connectionId, writtenAt)] : [];
  });
  try {
    const error = await upsertRows(db, rows);
    if (error) {
      report("mirrorImported", error);
      if (!missingTable(error)) await markIncomplete(db, rows.map((row) => row.connection_id));
    }
  } catch (error) {
    console.warn("[acs/mirror mirrorImported]", error instanceof Error ? error.message : error);
  }
}

/** After an import ACS partly rejected: its stores' mirrors are re-checked before being trusted. */
export async function mirrorUntrusted(products: readonly Pick<AcsProduct, "id" | "attributes">[]): Promise<void> {
  const db = await database();
  if (!db) return;
  const connectionIds = products.flatMap((product) => mirrorConnectionId(product) ?? []);
  try {
    await markIncomplete(db, connectionIds);
  } catch (error) {
    console.warn("[acs/mirror mirrorUntrusted]", error instanceof Error ? error.message : error);
  }
}

/**
 * Drops the stored sync hash of the product a document belongs to (see `catalog_source_hashes`).
 * A product taken out of stock or deleted in ACS is no longer what its hash says was written, so
 * the next reconcile must write it again if the store still sells it.
 */
async function forgetHash(db: Db, connectionId: string, acsId: string): Promise<void> {
  const externalId = acsId.slice(connectionId.length + 1).split("::")[0];
  if (!externalId) return;
  const { error } = await db
    .from("catalog_source_hashes")
    .delete()
    .eq("connection_id", connectionId)
    .eq("external_id", externalId);
  if (error && !missingTable(error)) console.warn("[acs/mirror forgetHash]", error.message ?? error);
}

/** After a successful availability patch. */
export async function mirrorAvailability(acsId: string, availability: AcsAvailability): Promise<void> {
  const db = await database();
  const connectionId = connectionIdFromAcsId(acsId);
  if (!db || !connectionId) return;
  try {
    if (availability === "OUT_OF_STOCK") await forgetHash(db, connectionId, acsId);
    const { error } = await db
      .from(MIRROR)
      .update({ availability, written_at: new Date().toISOString() })
      .eq("connection_id", connectionId)
      .eq("acs_id", acsId);
    if (error) {
      report("mirrorAvailability", error);
      if (!missingTable(error)) await markIncomplete(db, [connectionId]);
    }
  } catch (error) {
    console.warn("[acs/mirror mirrorAvailability]", error instanceof Error ? error.message : error);
  }
}

/** After a successful delete (or a 404, which means the document is already gone). */
export async function mirrorDeleted(acsId: string): Promise<void> {
  const db = await database();
  const connectionId = connectionIdFromAcsId(acsId);
  if (!db || !connectionId) return;
  try {
    await forgetHash(db, connectionId, acsId);
    const { error } = await db.from(MIRROR).delete().eq("connection_id", connectionId).eq("acs_id", acsId);
    if (error) {
      report("mirrorDeleted", error);
      if (!missingTable(error)) await markIncomplete(db, [connectionId]);
    }
  } catch (error) {
    console.warn("[acs/mirror mirrorDeleted]", error instanceof Error ? error.message : error);
  }
}

/**
 * Makes the mirror equal to a full walk of this store's ACS documents, then trusts it.
 *
 * `walkStartedAt` protects writes that landed while the walk was paging: a document rewritten after
 * the walk began is neither overwritten with the walk's older copy nor deleted for being absent
 * from it. Everything else written before the walk and not seen by it no longer exists in ACS.
 */
export async function reconcileMirror(
  connectionId: string,
  products: readonly AcsProduct[],
  walkStartedAt: number,
): Promise<boolean> {
  const reconciler = createMirrorReconciler(connectionId, walkStartedAt);
  return (await reconciler.add(products)) && reconciler.finish();
}

export interface MirrorReconciler {
  /** Writes one page of the walk. False once anything failed; the mirror then stays untrusted. */
  add(products: readonly AcsProduct[]): Promise<boolean>;
  /** Drops what the walk did not see and trusts the mirror. */
  finish(): Promise<boolean>;
}

/**
 * `reconcileMirror` a page at a time, so a walk of a large store (560,000 documents for 54,000
 * products) never has to hold the whole catalog to reconcile it.
 */
export function createMirrorReconciler(connectionId: string, walkStartedAt: number): MirrorReconciler {
  const since = new Date(walkStartedAt).toISOString();
  let failed = false;
  let recent: Promise<Set<string> | null> | undefined;
  const fail = () => {
    failed = true;
    return false;
  };
  const touched = (db: Db) =>
    (recent ??= (async () => {
      const ids = new Set<string>();
      for (let after: string | null = null; ; ) {
        let query = db.from(MIRROR).select("acs_id").eq("connection_id", connectionId).gte("written_at", since);
        if (after !== null) query = query.gt("acs_id", after);
        const { data, error } = await query.order("acs_id", { ascending: true }).limit(DOCUMENT_PAGE);
        if (error) {
          report("reconcile touched", error);
          return null;
        }
        const rows = (data ?? []) as Array<{ acs_id: string }>;
        for (const row of rows) ids.add(row.acs_id);
        if (rows.length < DOCUMENT_PAGE) return ids;
        after = rows[rows.length - 1].acs_id;
      }
    })());

  return {
    async add(products) {
      if (failed) return false;
      const db = await database();
      if (!db) return fail();
      try {
        const skip = await touched(db);
        if (!skip) return fail();
        const writtenAt = new Date().toISOString();
        const rows = products
          .filter((product) => !skip.has(product.id))
          .map((product) => toMirrorRow(product, connectionId, writtenAt));
        const error = await upsertRows(db, rows);
        if (error) {
          report("reconcile upsert", error);
          return fail();
        }
        return true;
      } catch (error) {
        console.warn("[acs/mirror reconcile]", error instanceof Error ? error.message : error);
        return fail();
      }
    },

    async finish() {
      if (failed) return false;
      const db = await database();
      if (!db) return fail();
      try {
        // Right after a walk rewrote a large store, the index still holds an entry for every old
        // row version and the delete visits each one, past the statement timeout, even with nothing
        // left to delete. That first pass marks them dead, so a retry moments later is quick.
        for (let attempt = 1; ; attempt++) {
          const { error: pruneError } = await db
            .from(MIRROR)
            .delete()
            .eq("connection_id", connectionId)
            .lt("written_at", since);
          if (!pruneError) break;
          report("reconcile prune", pruneError);
          if (pruneError.code !== STATEMENT_TIMEOUT || attempt >= PRUNE_ATTEMPTS) return fail();
          await new Promise((resolve) => setTimeout(resolve, PRUNE_RETRY_MS));
        }

        const writtenAt = new Date().toISOString();
        const { error: stateError } = await db
          .from(STATE)
          .upsert(
            { connection_id: connectionId, complete_at: writtenAt, updated_at: writtenAt },
            { onConflict: "connection_id" },
          );
        if (stateError) {
          report("reconcile state", stateError);
          return fail();
        }
        return true;
      } catch (error) {
        console.warn("[acs/mirror reconcile]", error instanceof Error ? error.message : error);
        return fail();
      }
    },
  };
}

export interface MirrorPage extends AcsStageFiveListing {
  /** When the mirror was last reconciled with ACS; null when it is being read without that
   *  (`allowUntrusted`), from the rows the publish itself wrote. */
  completeAt: number | null;
}

/** Documents per type and availability, kept by the mirror's triggers as rows are written. */
interface CountRow {
  product_type: string;
  availability: string;
  total: number | string;
}

interface MirrorRowRead {
  acs_id: string;
  primary_id: string;
  product_type: string;
  record: StageFiveRecord["row"];
  availability: string;
}

type PagePosition = Pick<MirrorRowRead, "primary_id" | "product_type" | "acs_id">;

/** Where a page ended, as the opaque text the browser hands back for the next one. */
function toCursor(row: PagePosition): string {
  return Buffer.from(JSON.stringify([row.primary_id, row.product_type, row.acs_id])).toString("base64url");
}

/** Null for anything `toCursor` did not write; the page is then read by its offset. */
function fromCursor(cursor: string | undefined): PagePosition | null {
  if (!cursor) return null;
  try {
    const parts: unknown = JSON.parse(Buffer.from(cursor, "base64url").toString("utf8"));
    if (!Array.isArray(parts) || parts.length !== 3 || !parts.every((part) => typeof part === "string")) return null;
    return { primary_id: parts[0], product_type: parts[1], acs_id: parts[2] };
  } catch {
    return null;
  }
}

/** A value inside a PostgREST `or` filter, where commas, dots and brackets otherwise mean something. */
const quoted = (value: string) => `"${value.replace(/["\\]/g, (char) => `\\${char}`)}"`;

/**
 * One Stage 5 page from the mirror, or null when the mirror is not trusted for this store (never
 * reconciled, a write failed since, or the tables do not exist) and the caller must read ACS.
 * Throws `MirrorReadError` when the database could not answer, which is no reason to read ACS.
 *
 * Same ordering as the ACS walk: each parent, then its variants. `cursor` (the `nextCursor` of the
 * page before) starts right after that page, so page 20,000 costs what page 1 does; an offset reads
 * and throws away every row before it, and is only for a page asked for without one.
 */
export async function readMirrorPage(
  connectionId: string,
  options: StageFiveFilters & {
    offset: number;
    limit: number;
    cursor?: string;
    brandType?: Extract<BrandType, "global" | "private" | "none">;
    brandTypes?: ReadonlyMap<string, BrandType>;
  },
  read: { allowUntrusted?: boolean } = {},
): Promise<MirrorPage | null> {
  const db = await database();
  if (!db) return null;
  try {
    const [{ data: state, error: stateError }, { data: totals, error: totalsError }] = await Promise.all([
      db.from(STATE).select("complete_at").eq("connection_id", connectionId).maybeSingle(),
      db.rpc("acs_catalog_mirror_counts", { p_connection_id: connectionId }),
    ]);
    const failed = stateError ?? totalsError;
    if (failed) {
      if (missingTable(failed)) return null;
      throw new MirrorReadError("read a store's state", failed);
    }
    const stateCompleteAt = (state as { complete_at: string | null } | null)?.complete_at ?? null;
    if (!stateCompleteAt && !read.allowUntrusted) return null;
    const completeAt = stateCompleteAt ? Date.parse(stateCompleteAt) : null;
    const stored = (totals ?? []) as CountRow[];
    const counts = summarize(stored);
    const query = options.query?.trim().toLowerCase();
    // What the type and stock filters match is known without reading a row; search and brand only
    // narrow it further.
    const matching = stored
      .filter((row) => (!options.type || row.product_type === options.type) && (!options.availability || row.availability === options.availability))
      .reduce((sum, row) => sum + (Number(row.total) || 0), 0);
    const empty = { rows: [], total: 0, counts, completeAt, nextCursor: null };
    if (matching === 0) return empty;
    const brandKeys = !options.brandType
      ? null
      : options.brandType === "none"
        ? [""]
        : [...(options.brandTypes ?? new Map())].filter(([, type]) => type === options.brandType).map(([key]) => key);
    if (brandKeys?.length === 0) return empty;

    const filtered = (columns: string, count?: { count: "estimated"; head: true }) => {
      let rows = db.from(MIRROR).select(columns, count).eq("connection_id", connectionId);
      if (options.type) rows = rows.eq("product_type", options.type);
      if (options.availability) rows = rows.eq("availability", options.availability);
      if (brandKeys) rows = brandKeys.length === 1 ? rows.eq("brand_key", brandKeys[0]) : rows.in("brand_key", brandKeys);
      if (query) rows = rows.ilike("haystack", `%${query.replace(/[\\%_]/g, (char) => `\\${char}`)}%`);
      return rows;
    };

    let page = filtered("acs_id, primary_id, product_type, record, availability");
    const after = fromCursor(options.cursor);
    if (after) {
      const [primary, type, id] = [quoted(after.primary_id), quoted(after.product_type), quoted(after.acs_id)];
      page = page
        // Where the index starts reading; the line below then drops what the last page showed.
        .gte("primary_id", after.primary_id)
        .or(
          `primary_id.gt.${primary},and(primary_id.eq.${primary},product_type.gt.${type}),` +
            `and(primary_id.eq.${primary},product_type.eq.${type},acs_id.gt.${id})`,
        );
    }
    const ordered = page
      .order("primary_id", { ascending: true })
      .order("product_type", { ascending: true })
      .order("acs_id", { ascending: true });

    const [{ data, error }, narrowed] = await Promise.all([
      // One row more than shown, which says for certain whether there is a next page.
      after ? ordered.limit(options.limit + 1) : ordered.range(options.offset, options.offset + options.limit),
      // A search can match a large share of the store ("dress": 128,000 rows); counting them exactly
      // took 6.6 s. The estimate is exact for small results and the planner's figure for large ones.
      query || brandKeys ? filtered("acs_id", { count: "estimated", head: true }) : null,
    ]);
    const unread = error ?? narrowed?.error;
    if (unread) {
      if (missingTable(unread)) return null;
      throw new MirrorReadError("read a page", unread);
    }
    const fetched = (data ?? []) as unknown as MirrorRowRead[];
    const found = fetched.slice(0, options.limit);
    const more = fetched.length > found.length;
    const seen = options.offset + found.length;
    // An estimate below what the pages themselves show would end them early, so it gives way to them.
    const total = !narrowed ? matching : more ? Math.max(narrowed.count ?? 0, seen + 1) : found.length > 0 ? seen : (narrowed.count ?? 0);

    // Availability is read from its column: an out-of-stock patch updates only that.
    const rows = found.map((row) =>
      withBrandType(
        {
          row: { ...row.record, availability: row.availability as StageFiveRecord["row"]["availability"] },
          brandKey: "",
          haystack: "",
        },
        options.brandTypes,
      ),
    );
    return {
      rows,
      total,
      counts,
      completeAt,
      nextCursor: more ? toCursor(found[found.length - 1]) : null,
    };
  } catch (error) {
    throw error instanceof MirrorReadError ? error : new MirrorReadError("read a page", error);
  }
}

const DOCUMENT_PAGE = 1_000;

interface MirrorDocumentRead {
  acs_id: string;
  availability: string;
  document: AcsProduct | null;
}

/**
 * Every in-stock PRIMARY document of one store, as the path config reads them (`pathConfigDocument`),
 * or null when the caller must walk ACS instead: the mirror is not trusted, nothing has reconciled it
 * for `MIRROR_TRUST_MAX_AGE_MS`, or a row predates documents being kept. Availability comes from its
 * column, which an out-of-stock patch updates. Throws `MirrorReadError` when the database could not
 * answer.
 */
export async function readMirrorDocuments(connectionId: string): Promise<AcsProduct[] | null> {
  const documents: AcsProduct[] = [];
  const read = await readMirrorDocumentPages(connectionId, (page) => {
    documents.push(...page);
  });
  return read ? documents : null;
}

/**
 * `readMirrorDocuments` a page at a time, for a store too large to hold whole. False when the caller
 * must walk ACS instead; pages already handed over before that was found out are then to be
 * discarded by the caller.
 */
export async function readMirrorDocumentPages(
  connectionId: string,
  onPage: (documents: AcsProduct[]) => void | Promise<void>,
): Promise<boolean> {
  const db = await database();
  if (!db) return false;
  try {
    const { data: state, error: stateError } = await withRetry(() =>
      db.from(STATE).select("complete_at").eq("connection_id", connectionId).maybeSingle(),
    );
    if (stateError) {
      if (missingTable(stateError)) return false;
      throw new MirrorReadError("read a store's state", stateError);
    }
    const completeAt = (state as { complete_at: string | null } | null)?.complete_at;
    if (!completeAt || Date.now() - Date.parse(completeAt) > MIRROR_TRUST_MAX_AGE_MS) return false;

    // Keyset paging: each page starts after the last id of the one before, so page 50 costs what
    // page 1 does. An offset re-reads every earlier document and runs into the statement timeout.
    for (let after: string | null = null; ; ) {
      const from: string | null = after;
      const { data, error } = await withRetry(() => {
        let query = db
          .from(MIRROR)
          .select("acs_id, availability, document")
          .eq("connection_id", connectionId)
          .eq("product_type", "PRIMARY")
          .eq("availability", "IN_STOCK");
        if (from !== null) query = query.gt("acs_id", from);
        return query.order("acs_id", { ascending: true }).limit(DOCUMENT_PAGE);
      });
      if (error) {
        if (missingTable(error)) return false;
        throw new MirrorReadError("read a store's documents", error);
      }
      const rows = (data ?? []) as MirrorDocumentRead[];
      const page: AcsProduct[] = [];
      for (const row of rows) {
        if (!row.document) return false;
        page.push({ ...row.document, availability: row.availability as AcsAvailability });
      }
      if (page.length > 0) await onPage(page);
      if (rows.length < DOCUMENT_PAGE) return true;
      after = rows[rows.length - 1].acs_id;
    }
  } catch (error) {
    throw error instanceof MirrorReadError ? error : new MirrorReadError("read a store's documents", error);
  }
}

/**
 * The in-stock documents of one store that the publish `runId` did not write — what retiring the
 * previous catalog takes out of stock. A document with no publish stamp counts as stale, exactly as
 * it does when ACS itself is walked.
 *
 * Null when the mirror is not trusted for this store, which tells the caller to walk ACS instead.
 * Every id is collected before any is returned, so marking them out of stock (which rewrites the
 * rows being read) cannot shift a page underneath the read.
 */
export async function listStaleMirrorIds(connectionId: string, runId: string): Promise<string[] | null> {
  const db = await database();
  if (!db) return null;
  try {
    const { data: state, error: stateError } = await db
      .from(STATE)
      .select("complete_at")
      .eq("connection_id", connectionId)
      .maybeSingle();
    if (stateError) {
      report("stale state", stateError);
      return null;
    }
    if (!(state as { complete_at: string | null } | null)?.complete_at) return null;

    const ids: string[] = [];
    for (let after: string | null = null; ; ) {
      let query = db
        .from(MIRROR)
        .select("acs_id")
        .eq("connection_id", connectionId)
        .eq("availability", "IN_STOCK")
        .or(`publish_id.is.null,publish_id.neq.${runId}`);
      if (after !== null) query = query.gt("acs_id", after);
      const { data, error } = await query.order("acs_id", { ascending: true }).limit(DOCUMENT_PAGE);
      if (error) {
        report("stale ids", error);
        return null;
      }
      const rows = (data ?? []) as Array<{ acs_id: string }>;
      for (const row of rows) ids.push(row.acs_id);
      if (rows.length < DOCUMENT_PAGE) return ids;
      after = rows[rows.length - 1].acs_id;
    }
  } catch (error) {
    console.warn("[acs/mirror listStaleMirrorIds]", error instanceof Error ? error.message : error);
    return null;
  }
}

const ID_CHUNK = 200;

/**
 * Which of these documents the store's mirror holds, or null when the mirror is not trusted and the
 * caller cannot tell from it. Lets a write that must remove documents skip the ACS calls for ones
 * that were never there.
 */
export async function mirroredIds(connectionId: string, acsIds: readonly string[]): Promise<Set<string> | null> {
  const db = await database();
  if (!db) return null;
  try {
    const { data: state, error: stateError } = await db
      .from(STATE)
      .select("complete_at")
      .eq("connection_id", connectionId)
      .maybeSingle();
    if (stateError) {
      report("ids state", stateError);
      return null;
    }
    if (!(state as { complete_at: string | null } | null)?.complete_at) return null;

    const found = new Set<string>();
    for (let i = 0; i < acsIds.length; i += ID_CHUNK) {
      const { data, error } = await db
        .from(MIRROR)
        .select("acs_id")
        .eq("connection_id", connectionId)
        .in("acs_id", acsIds.slice(i, i + ID_CHUNK));
      if (error) {
        report("ids", error);
        return null;
      }
      for (const row of (data ?? []) as Array<{ acs_id: string }>) found.add(row.acs_id);
    }
    return found;
  } catch (error) {
    console.warn("[acs/mirror mirroredIds]", error instanceof Error ? error.message : error);
    return null;
  }
}

/** Every document of the store's products that have no image on any record, grouped under their
 *  parent — what the one-time cleanup removes. Null when the mirror is not trusted. */
export async function listImagelessMirrorIds(connectionId: string): Promise<string[] | null> {
  const db = await database();
  if (!db) return null;
  try {
    const { data: state } = await db.from(STATE).select("complete_at").eq("connection_id", connectionId).maybeSingle();
    if (!(state as { complete_at: string | null } | null)?.complete_at) return null;

    const groups = new Map<string, { ids: string[]; hasImage: boolean }>();
    for (let after: string | null = null; ; ) {
      let query = db.from(MIRROR).select("acs_id, primary_id, record").eq("connection_id", connectionId);
      if (after !== null) query = query.gt("acs_id", after);
      const { data, error } = await query.order("acs_id", { ascending: true }).limit(DOCUMENT_PAGE);
      if (error) {
        report("imageless", error);
        return null;
      }
      const rows = (data ?? []) as Array<{ acs_id: string; primary_id: string; record: { imageUrl?: string | null } | null }>;
      for (const row of rows) {
        const group = groups.get(row.primary_id) ?? { ids: [], hasImage: false };
        group.ids.push(row.acs_id);
        if (row.record?.imageUrl) group.hasImage = true;
        groups.set(row.primary_id, group);
      }
      if (rows.length < DOCUMENT_PAGE) break;
      after = rows[rows.length - 1].acs_id;
    }
    return [...groups.values()].filter((group) => !group.hasImage).flatMap((group) => group.ids);
  } catch (error) {
    console.warn("[acs/mirror listImagelessMirrorIds]", error instanceof Error ? error.message : error);
    return null;
  }
}

function summarize(rows: readonly CountRow[]): AcsStageFiveListing["counts"] {
  const totals = { primary: 0, variant: 0, inStock: 0, outOfStock: 0, otherAvailability: 0 };
  for (const row of rows) {
    const n = Number(row.total) || 0;
    if (row.product_type === "VARIANT") totals.variant += n;
    else totals.primary += n;
    if (row.availability === "IN_STOCK") totals.inStock += n;
    else if (row.availability === "OUT_OF_STOCK") totals.outOfStock += n;
    else totals.otherAvailability += n;
  }
  return totals;
}
