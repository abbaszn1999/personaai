import { createHash } from "node:crypto";

/** Jobs that fall due by the clock. Each store's hourly sync is claimed on its own. */
export const STORE_SYNC_JOB = "store-sync";
export const STORE_SYNC_SECONDS = 60 * 60;

/**
 * The minute of the hour a store's sync belongs to, taken from its id. Each sync fell due an hour after
 * the last, so stores that started together stayed together: every one of them a few minutes past the
 * hour, queued behind the two that may sync at once.
 */
export function storeSyncMinute(connectionId: string): number {
  return Number.parseInt(createHash("sha256").update(connectionId).digest("hex").slice(0, 8), 16) % 60;
}

/**
 * The time a sync claimed now is recorded at: the store's own minute nearest to now, at most half an
 * hour either way. Its next sync falls due an hour after that, on the store's minute, so a store
 * off its minute is back on it after one sync, and two syncs are never less than half an hour apart.
 */
export function storeSyncSlotAt(connectionId: string, now: number): number {
  const hour = 60 * 60_000;
  const offset = storeSyncMinute(connectionId) * 60_000;
  return Math.round((now - offset) / hour) * hour + offset;
}
export const UPKEEP_JOB = "catalog-upkeep";
export const UPKEEP_SECONDS = 60 * 60;
/** Stored files whose store, shopper or merchant no longer exists, removed once a day within the upkeep
 *  job (`storage/orphan-sweep.ts`). */
export const FILE_SWEEP_JOB = "file-sweep";
export const FILE_SWEEP_SECONDS = 24 * 60 * 60;
/** The stores' Google projects: prepared, emptied and watched every ten minutes (`acs/stock.ts`). */
export const ACS_STOCK_JOB = "acs-stock";
export const ACS_STOCK_SECONDS = 10 * 60;
