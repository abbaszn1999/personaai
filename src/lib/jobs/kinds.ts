import { publishJobLimit, storeJobLimit } from "./mode";

/**
 * Every kind of background job and the Render task that runs it.
 *
 * - `publish`: puts queued products into Google. While every store shares one Google project, one job
 *   for every store: the import allowance is the project's, so a second machine would share it, not add
 *   to it. Once stores have projects of their own, one job per store (its subject), several at once.
 * - `setup`, `columns`, `backfill`, `sync`: one store each, several at once.
 * - `reset`, `repair`, `upkeep`: passes over the shared catalog or every store, one of each.
 * - `stock`: the stores' Google projects (`acs/stock.ts`): empties the ones stores left, prepares new
 *   ones, watches their search limits. One at a time.
 */
export const JOB_TASKS = {
  publish: "publish-queue",
  setup: "store-setup",
  columns: "store-columns",
  backfill: "store-backfill",
  sync: "store-sync",
  reset: "setup-reset",
  repair: "mirror-repair",
  upkeep: "upkeep",
  stock: "acs-stock",
} as const;

export type JobKind = keyof typeof JOB_TASKS;
export type JobLane = "publish" | "stores" | "shared";

export interface Job {
  kind: JobKind;
  /** The run (`setup`) or store this job is for; empty for the jobs that cover every store. */
  subject: string;
}

export function jobKey(job: Job): string {
  return job.subject ? `${job.kind}:${job.subject}` : job.kind;
}

export interface JobLimits {
  lane: JobLane;
  kindLimit: number;
  laneLimit: number;
}

export function jobLimits(kind: JobKind): JobLimits {
  switch (kind) {
    case "publish":
      return { lane: "publish", kindLimit: publishJobLimit(), laneLimit: publishJobLimit() };
    case "setup":
    case "columns":
    case "backfill":
      return { lane: "stores", kindLimit: storeJobLimit(), laneLimit: storeJobLimit() };
    case "sync":
      // One place is always left for a merchant who is waiting at their screen: every store's hourly
      // sync falls due sooner or later, and together they would hold the whole lane.
      return { lane: "stores", kindLimit: Math.max(1, storeJobLimit() - 1), laneLimit: storeJobLimit() };
    case "reset":
    case "repair":
    case "upkeep":
    case "stock":
      return { lane: "shared", kindLimit: 1, laneLimit: 4 };
  }
}
