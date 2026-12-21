import { db } from "@/lib/supabase/server";
import type { SyncComparison } from "@/lib/catalog/sync-comparison";

const STATE = "catalog_sync_state";
const RECHECKS = "catalog_sync_rechecks";
const READ_PAGE = 1_000;
const ID_CHUNK = 200;

/**
 * How the hourly sync reads a store: `full` reads every product each time, `quick` reads what changed
 * and everything once a day, `compare` does the work as `full` and only notes what `quick` would have
 * found.
 */
export type CatalogSyncMode = "full" | "compare" | "quick";

export interface CatalogSyncState {
  mode: CatalogSyncMode;
  /** Every change the store made before this moment has been looked at. */
  checkedAt: string | null;
  fullReadAt: string | null;
  settingsKey: string | null;
  /** The selected categories as last seen (`CatalogPager.categoriesKey`). */
  categoriesKey: string | null;
  /** Syncs that failed in a row. */
  failures: number;
  comparison: SyncComparison | null;
}

/** A store with no row yet: quick, as every store since the side-by-side review of 21 December 2026. Its
 *  first sync reads everything, since nothing is known of it. */
const NEW_STORE: CatalogSyncState = {
  mode: "quick",
  checkedAt: null,
  fullReadAt: null,
  settingsKey: null,
  categoriesKey: null,
  failures: 0,
  comparison: null,
};

/** Null when it cannot be read: the sync then reads everything, which is right whatever was stored. */
export async function loadCatalogSyncState(connectionId: string): Promise<CatalogSyncState | null> {
  const { data, error } = await db.from(STATE).select("*").eq("connection_id", connectionId).maybeSingle();
  if (error) {
    console.error("[db/catalog-sync-state load]", connectionId, error.message ?? error);
    return null;
  }
  if (!data) return { ...NEW_STORE };
  const row = data as Record<string, unknown>;
  return {
    mode: row.mode as CatalogSyncMode,
    checkedAt: (row.checked_at as string | null) ?? null,
    fullReadAt: (row.full_read_at as string | null) ?? null,
    settingsKey: (row.settings_key as string | null) ?? null,
    categoriesKey: (row.categories_key as string | null) ?? null,
    failures: Number(row.failures ?? 0),
    comparison: (row.comparison as SyncComparison | null) ?? null,
  };
}

/** Writes only what is given. A failure costs the next sync a full read, nothing else. */
export async function saveCatalogSyncState(
  connectionId: string,
  patch: Partial<Omit<CatalogSyncState, "mode">>,
): Promise<void> {
  const { error } = await db.from(STATE).upsert(
    {
      connection_id: connectionId,
      ...(patch.checkedAt !== undefined ? { checked_at: patch.checkedAt } : {}),
      ...(patch.fullReadAt !== undefined ? { full_read_at: patch.fullReadAt } : {}),
      ...(patch.settingsKey !== undefined ? { settings_key: patch.settingsKey } : {}),
      ...(patch.categoriesKey !== undefined ? { categories_key: patch.categoriesKey } : {}),
      ...(patch.failures !== undefined ? { failures: patch.failures } : {}),
      ...(patch.comparison !== undefined ? { comparison: patch.comparison } : {}),
      updated_at: new Date().toISOString(),
    },
    { onConflict: "connection_id" },
  );
  if (error) console.error("[db/catalog-sync-state save]", connectionId, error.message ?? error);
}

/** Notes products whose write to Google was given up on, for the next sync to look at again. */
export async function addSyncRechecks(products: ReadonlyArray<{ connectionId: string; externalId: string }>): Promise<void> {
  for (let i = 0; i < products.length; i += ID_CHUNK) {
    const rows = products.slice(i, i + ID_CHUNK).map((product) => ({
      connection_id: product.connectionId,
      external_id: product.externalId,
    }));
    const { error } = await db.from(RECHECKS).upsert(rows, { onConflict: "connection_id,external_id", ignoreDuplicates: true });
    // The daily full read finds them too, only later.
    if (error) console.error("[db/catalog-sync-state addRechecks]", error.message ?? error);
  }
}

/** Throws when unreadable: a sync that skipped these would report success and leave them out. */
export async function listSyncRechecks(connectionId: string): Promise<string[]> {
  const ids: string[] = [];
  for (let offset = 0; ; offset += READ_PAGE) {
    const { data, error } = await db
      .from(RECHECKS)
      .select("external_id")
      .eq("connection_id", connectionId)
      .order("external_id", { ascending: true })
      .range(offset, offset + READ_PAGE - 1);
    if (error) throw new Error(`Could not read the products to look at again: ${error.message}`);
    const rows = (data ?? []) as Array<{ external_id: string }>;
    for (const row of rows) ids.push(row.external_id);
    if (rows.length < READ_PAGE) return ids;
  }
}

/** Forgets the given ones only, so a product noted while a sync ran waits for the next. */
export async function clearSyncRechecks(connectionId: string, externalIds: readonly string[]): Promise<void> {
  for (let i = 0; i < externalIds.length; i += ID_CHUNK) {
    const { error } = await db
      .from(RECHECKS)
      .delete()
      .eq("connection_id", connectionId)
      .in("external_id", externalIds.slice(i, i + ID_CHUNK));
    // Looked at once more next time; nothing is lost.
    if (error) console.error("[db/catalog-sync-state clearRechecks]", connectionId, error.message ?? error);
  }
}
