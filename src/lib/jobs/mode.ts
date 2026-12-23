/**
 * Where background jobs run.
 *
 * `in-process` is the web servers themselves (`catalog/worker.ts`). `workflows` gives each job its own
 * machine on Render Workflows, started on demand and shut down when it ends. Unsetting
 * `BACKGROUND_JOBS` goes back to in-process: the work waiting lives in the database either way.
 */
export interface WorkflowsTarget {
  baseUrl: string;
  apiKey: string;
  /** The Render workflow's slug; a run is started as `<slug>/<task name>`. */
  workflow: string;
}

let warned = false;

export function backgroundJobsUseWorkflows(): boolean {
  return process.env.BACKGROUND_JOBS === "workflows";
}

/** Null when jobs run in-process, also when Workflows was asked for but cannot be reached for lack of
 *  a setting: work that quietly never starts would be worse than work on the wrong server. */
export function workflowsTarget(): WorkflowsTarget | null {
  if (!backgroundJobsUseWorkflows()) return null;
  const local = process.env.RENDER_LOCAL_DEV_URL;
  const apiKey = process.env.RENDER_API_KEY ?? "";
  const workflow = process.env.BACKGROUND_WORKFLOW ?? "";
  if (!workflow || (!apiKey && !local)) {
    if (!warned) console.error("[jobs] BACKGROUND_JOBS=workflows needs RENDER_API_KEY and BACKGROUND_WORKFLOW; running jobs in-process");
    warned = true;
    return null;
  }
  return { baseUrl: (local || "https://api.render.com").replace(/\/+$/, ""), apiKey, workflow };
}

function positiveInteger(name: string, fallback: number): number {
  const value = Number(process.env[name]);
  return Number.isInteger(value) && value > 0 ? value : fallback;
}

/** Stores worked on at once: setups, backfills, column walks and hourly syncs together. The limit is
 *  the database they all share, not machines. */
export function storeJobLimit(): number {
  return positiveInteger("BACKGROUND_STORE_JOBS", 3);
}

/**
 * Whether each store's products are published by a job of its own. On once stores can have Google
 * projects of their own (`ACS_STORES_FOLDER_ID`): each project has its own import allowance, so one
 * line for every store would only make a store wait behind another's catalog. Off, one job publishes
 * every store, as before.
 */
export function publishPerStore(): boolean {
  return Boolean(process.env.ACS_STORES_FOLDER_ID);
}

/** Publish jobs running at once: several when each store publishes on its own (`PUBLISH_JOBS`, 4 by
 *  default), one otherwise. */
export function publishJobLimit(): number {
  return publishPerStore() ? positiveInteger("PUBLISH_JOBS", 4) : 1;
}
