import { listAcsProjects, type AcsProjectRow } from "@/lib/db/acs-projects";
import { sharedAcsProjectId } from "@/lib/catalog/acs/config";
import { db } from "@/lib/supabase/server";

/**
 * What the admin panel shows about the stores' Google search projects
 * (Documentation/Scalability/ACS_PER_STORE_PROJECTS.md): one store's card on its merchant page, and the
 * whole stock on /admin/acs.
 */

export interface MerchantAcsCard {
  connectionId: string;
  storeName: string;
  catalogSyncStatus: string;
  syncedAt: string | null;
  project: AcsProjectRow | null;
  /** Whether there is a shared project a store can be on, or move off: none on the live site. */
  sharedProject: boolean;
  /** Google documents the store has, by availability, from its catalog copy. */
  documents: { inStock: number; outOfStock: number };
  searches: { last24h: number; last30d: number };
}

/** Null when the merchant has no store connected. */
export async function getMerchantAcsCard(ownerId: string): Promise<MerchantAcsCard | null> {
  const { data: store } = await db
    .from("store_connections")
    .select("id, store_name, catalog_sync_status, synced_at")
    .eq("owner_id", ownerId)
    .maybeSingle();
  if (!store) return null;

  const dayAgo = new Date(Date.now() - 24 * 60 * 60_000).toISOString();
  const monthAgo = new Date(Date.now() - 30 * 24 * 60 * 60_000).toISOString();
  const [{ data: project }, { data: totals }, { data: usage }] = await Promise.all([
    db.from("acs_projects").select("*").eq("connection_id", store.id).maybeSingle(),
    db.from("acs_catalog_mirror_totals").select("availability, total").eq("connection_id", store.id),
    db.from("session_usage_events").select("acs_searches, created_at").eq("owner_id", ownerId).gte("created_at", monthAgo),
  ]);

  const documents = { inStock: 0, outOfStock: 0 };
  for (const row of totals ?? []) {
    if (row.availability === "IN_STOCK") documents.inStock += Number(row.total ?? 0);
    else documents.outOfStock += Number(row.total ?? 0);
  }
  const searches = { last24h: 0, last30d: 0 };
  for (const row of usage ?? []) {
    const count = Number(row.acs_searches ?? 0);
    searches.last30d += count;
    if (String(row.created_at) >= dayAgo) searches.last24h += count;
  }

  return {
    connectionId: String(store.id),
    storeName: String(store.store_name ?? ""),
    catalogSyncStatus: String(store.catalog_sync_status ?? "idle"),
    syncedAt: (store.synced_at as string | null) ?? null,
    project: (project as AcsProjectRow | null) ?? null,
    sharedProject: Boolean(sharedAcsProjectId()),
    documents,
    searches,
  };
}

export interface AcsOverviewRow extends AcsProjectRow {
  storeName: string | null;
}

export interface AcsOverview {
  projects: AcsOverviewRow[];
  counts: Record<AcsProjectRow["status"], number>;
  /** Projects linked to each billing account, from this table. */
  billingAccounts: Array<{ account: string; projects: number }>;
}

export async function getAcsOverview(): Promise<AcsOverview> {
  const projects = await listAcsProjects();
  const storeIds = projects.map((row) => row.connection_id).filter((id): id is string => Boolean(id));
  const { data: stores } = storeIds.length
    ? await db.from("store_connections").select("id, store_name").in("id", storeIds)
    : { data: [] as Array<{ id: string; store_name: string }> };
  const names = new Map((stores ?? []).map((row) => [String(row.id), String(row.store_name ?? "")]));

  const counts: AcsOverview["counts"] = { preparing: 0, ready: 0, filling: 0, serving: 0, wiping: 0, failed: 0 };
  const accounts = new Map<string, number>();
  for (const row of projects) {
    counts[row.status] += 1;
    if (row.billing_account && row.setup_steps.billing) accounts.set(row.billing_account, (accounts.get(row.billing_account) ?? 0) + 1);
  }

  return {
    projects: projects.map((row) => ({ ...row, storeName: row.connection_id ? (names.get(row.connection_id) ?? null) : null })),
    counts,
    billingAccounts: [...accounts].map(([account, count]) => ({ account, projects: count })),
  };
}
