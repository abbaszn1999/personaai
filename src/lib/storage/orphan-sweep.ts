import { merchantAvatarFolder } from "@/lib/account/avatar-storage";
import { db } from "@/lib/supabase/server";

/**
 * Removes stored files whose owner no longer exists. Deleting a store or an account removes its rows
 * (the database cascades) but never its files, so without this they stay in storage for good: a deleted
 * store's catalog caches, the photos of a deleted shopper, a deleted merchant's picture.
 *
 * A file is removed only when its name names its owner, that owner is gone, and the file is more than a
 * day old: one written moments before its owner's row is visible is never taken for an orphan, and a
 * file whose name names no owner is always kept. A listing or a read that fails removes nothing.
 * Run once a day by the upkeep job (`jobs/run.ts`).
 */

/** Files younger than this are always kept. */
export const MIN_FILE_AGE_MS = 24 * 60 * 60_000;

const PAGE = 1000;
const REMOVE_BATCH = 100;
/** Deeper than any folder the app writes: past it something is wrong, and nothing is removed. */
const MAX_DEPTH = 4;
const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;
const WHOLE_UUID = new RegExp(`^${UUID.source}$`, "i");

type Owner = "store" | "shopper" | "merchant";

interface Rule {
  bucket: string;
  owner: Owner;
  /** The owner a file's path names, or null when it names none (such a file is kept). */
  ownerOf(path: string): string | null;
}

const RULES: Rule[] = [
  // A store's catalog caches, named after the store: `raw-products/<store>.json.gz`,
  // `stage-five-preview/<store>:sync:<run>.json.gz` (`cache/snapshot-store.ts` and its callers).
  { bucket: "sizing-snapshots", owner: "store", ownerOf: (path) => path.match(UUID)?.[0].toLowerCase() ?? null },
  // A shopper's profile photos, `<shopper account>/<profile>.<ext>` (`shopper-auth/avatar-storage.ts`).
  {
    bucket: "shopper-avatars",
    owner: "shopper",
    ownerOf: (path) => {
      const top = path.split("/")[0];
      return path.includes("/") && WHOLE_UUID.test(top) ? top.toLowerCase() : null;
    },
  },
  // A merchant's own picture, in a folder named after their email (`account/avatar-storage.ts`).
  { bucket: "merchant-avatars", owner: "merchant", ownerOf: (path) => (path.includes("/") ? path.split("/")[0] : null) },
];

export interface FileSweepReport {
  /** Files looked at, in every bucket. */
  checked: number;
  removed: number;
  removedByBucket: Record<string, number>;
}

interface StoredFile {
  path: string;
  updatedAt: string | null;
}

interface Owners {
  stores: Set<string>;
  shoppers: Set<string>;
  /** Folders of current merchants' emails, and pictures a merchant's profile still points at. */
  merchantFolders: Set<string>;
  merchantPictures: Set<string>;
}

export async function sweepOrphanedFiles(now: number = Date.now()): Promise<FileSweepReport> {
  const owners = await loadOwners();
  const report: FileSweepReport = { checked: 0, removed: 0, removedByBucket: {} };

  for (const rule of RULES) {
    const files = await listBucket(rule.bucket);
    if (files === null) continue;
    report.checked += files.length;
    const orphans = files.filter((file) => isOrphan(rule, file, owners, now)).map((file) => file.path);
    const removed = await removeFiles(rule.bucket, orphans);
    report.removedByBucket[rule.bucket] = removed;
    report.removed += removed;
  }
  return report;
}

function isOrphan(rule: Rule, file: StoredFile, owners: Owners, now: number): boolean {
  const updated = file.updatedAt ? Date.parse(file.updatedAt) : Number.NaN;
  if (!Number.isFinite(updated) || now - updated < MIN_FILE_AGE_MS) return false;
  const owner = rule.ownerOf(file.path);
  if (!owner) return false;
  switch (rule.owner) {
    case "store":
      return !owners.stores.has(owner);
    case "shopper":
      return !owners.shoppers.has(owner);
    case "merchant":
      return !owners.merchantFolders.has(owner) && !owners.merchantPictures.has(file.path);
  }
}

async function loadOwners(): Promise<Owners> {
  const [stores, shoppers, merchants] = await Promise.all([
    allRows("store_connections", "id"),
    allRows("shopper_accounts", "id"),
    allRows("users", "id, email, profile_image_url"),
  ]);
  const merchantFolders = new Set<string>();
  const merchantPictures = new Set<string>();
  for (const row of merchants) {
    if (typeof row.email === "string" && row.email) merchantFolders.add(merchantAvatarFolder(row.email));
    const picture = typeof row.profile_image_url === "string" ? row.profile_image_url.split("/merchant-avatars/")[1] : undefined;
    if (picture) merchantPictures.add(decodeURIComponent(picture.split("?")[0]));
  }
  return {
    stores: new Set(stores.map((row) => String(row.id).toLowerCase())),
    shoppers: new Set(shoppers.map((row) => String(row.id).toLowerCase())),
    merchantFolders,
    merchantPictures,
  };
}

async function allRows(table: string, columns: string): Promise<Array<Record<string, unknown>>> {
  const rows: Array<Record<string, unknown>> = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await db.from(table).select(columns).order("id").range(from, from + PAGE - 1);
    if (error) throw new Error(`[storage sweep] cannot read ${table}: ${error.message}`);
    const page = (data ?? []) as unknown as Array<Record<string, unknown>>;
    rows.push(...page);
    if (page.length < PAGE) return rows;
  }
}

/** Every file in a bucket, through its folders; null for a bucket that does not exist (nothing to sweep). */
async function listBucket(bucket: string): Promise<StoredFile[] | null> {
  try {
    return await listFolder(bucket, "", 0);
  } catch (error) {
    if (/bucket not found/i.test(error instanceof Error ? error.message : String(error))) return null;
    throw error;
  }
}

async function listFolder(bucket: string, folder: string, depth: number): Promise<StoredFile[]> {
  if (depth > MAX_DEPTH) throw new Error(`[storage sweep] ${bucket}/${folder} is deeper than any folder the app writes`);
  const files: StoredFile[] = [];
  for (let offset = 0; ; offset += PAGE) {
    const { data, error } = await db.storage
      .from(bucket)
      .list(folder, { limit: PAGE, offset, sortBy: { column: "name", order: "asc" } });
    if (error) throw new Error(`[storage sweep] cannot list ${bucket}/${folder}: ${error.message}`);
    const entries = data ?? [];
    for (const entry of entries) {
      const path = folder ? `${folder}/${entry.name}` : entry.name;
      // A folder is listed with no id of its own.
      if (!entry.id) files.push(...(await listFolder(bucket, path, depth + 1)));
      else files.push({ path, updatedAt: entry.updated_at ?? entry.created_at ?? null });
    }
    if (entries.length < PAGE) return files;
  }
}

async function removeFiles(bucket: string, paths: string[]): Promise<number> {
  let removed = 0;
  for (let start = 0; start < paths.length; start += REMOVE_BATCH) {
    const { data, error } = await db.storage.from(bucket).remove(paths.slice(start, start + REMOVE_BATCH));
    if (error) throw new Error(`[storage sweep] cannot remove from ${bucket}: ${error.message}`);
    removed += data?.length ?? 0;
  }
  return removed;
}
