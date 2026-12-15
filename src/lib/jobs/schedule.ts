/** Jobs that fall due by the clock. Each store's hourly sync is claimed on its own, so stores drift
 *  apart instead of all starting on the hour. */
export const STORE_SYNC_JOB = "store-sync";
export const STORE_SYNC_SECONDS = 60 * 60;
export const UPKEEP_JOB = "catalog-upkeep";
export const UPKEEP_SECONDS = 60 * 60;
