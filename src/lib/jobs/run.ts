import { MIRROR_REPAIR_JOB, MIRROR_REPAIR_LEASE_SECONDS, runMirrorRepairPass } from "@/lib/catalog/acs/mirror-repair";
import { runCmsColumnDiscoveryStep } from "@/lib/catalog/discover-cms-columns";
import { startCatalogBackfill } from "@/lib/catalog/enqueue-sync";
import { drainCatalogQueue, settleFinishedRuns } from "@/lib/catalog/process-queue";
import { reconcileStore, runCatalogUpkeep } from "@/lib/catalog/reconcile";
import { runSetupResetCleanupPass } from "@/lib/catalog/start-from-scratch";
import { beginBackgroundJob, finishBackgroundJob, renewBackgroundJob } from "@/lib/db/background-jobs";
import { getCatalogQueueDepth, getCatalogQueueDepthForConnection } from "@/lib/db/catalog-queue";
import { loadCatalogSyncState } from "@/lib/db/catalog-sync-state";
import { claimScheduledJob, recordScheduledJobAt, retryScheduledJobIn } from "@/lib/db/scheduled-jobs";
import { getSizingRun, updateSizingRun } from "@/lib/db/sizing-runs";
import { getStoreConnectionById } from "@/lib/db/store-connections";
import { settleBackgroundWork } from "@/lib/runtime/background-work";
import { claimAndAdvanceSizingRun } from "@/lib/sizing/jobs";
import { jobKey, type Job } from "./kinds";
import {
  ACS_STOCK_JOB,
  ACS_STOCK_SECONDS,
  FILE_SWEEP_JOB,
  FILE_SWEEP_SECONDS,
  STORE_SYNC_JOB,
  STORE_SYNC_SECONDS,
  UPKEEP_JOB,
  UPKEEP_SECONDS,
  storeSyncSlotAt,
} from "./schedule";
import { sweepOrphanedFiles } from "@/lib/storage/orphan-sweep";
import { runAcsStock } from "@/lib/catalog/acs/stock";
import { awaitingOwnProject } from "@/lib/catalog/acs/routing";
import { sharedAcsProjectId } from "@/lib/catalog/acs/config";

/** How long a machine that stopped reporting keeps its job. Several heartbeats, so a slow database
 *  does not cost a healthy machine its job. */
const LEASE_SECONDS = 180;
const HEARTBEAT_MS = 30_000;
/** A job that just failed is not started again for this long. */
const FAILURE_COOLDOWN_SECONDS = 60;

export type JobOutcome = "done" | "not-ours";

/**
 * Runs one background job on the machine Render started for it: reports for work, keeps the job's
 * lease alive, and returns only once everything the job set going has ended, because the machine is
 * shut down right after.
 *
 * `token` is the claim the web server made. A machine whose claim has gone to another one does nothing.
 */
export async function runBackgroundJob(job: Job, token: string): Promise<JobOutcome> {
  const key = jobKey(job);
  const attempt = await beginBackgroundJob(key, token, LEASE_SECONDS);
  if (attempt === 0) {
    console.warn(`[jobs] ${key}: no longer this machine's to run`);
    return "not-ours";
  }

  const startedAt = Date.now();
  console.log(`[jobs] ${key}: attempt ${attempt} began`);
  const heartbeat = setInterval(() => {
    void renewBackgroundJob(key, token, LEASE_SECONDS).then((lease) => {
      if (lease === "lost") console.error(`[jobs] ${key}: lost its lease while running`);
    });
  }, HEARTBEAT_MS);

  let failed = false;
  try {
    await perform(job, attempt > 1);
  } catch (error) {
    failed = true;
    throw error;
  } finally {
    await settleBackgroundWork();
    clearInterval(heartbeat);
    await finishBackgroundJob(key, token, failed ? FAILURE_COOLDOWN_SECONDS : 0);
    console.log(`[jobs] ${key}: ${failed ? "failed" : "finished"} after ${Math.round((Date.now() - startedAt) / 1000)} s`);
  }
  return "done";
}

/** `restarted`: an earlier machine held this same claim and died, so what it left marked as being
 *  worked on is this one's to pick up. */
async function perform(job: Job, restarted: boolean): Promise<void> {
  switch (job.kind) {
    case "publish":
      return publishQueue(job.subject || undefined);
    case "setup":
      return advanceSetup(job.subject, restarted);
    case "columns":
      return discoverColumns(job.subject);
    case "backfill":
      return backfillStore(job.subject);
    case "sync":
      return syncStore(job.subject);
    case "reset":
      return cleanUpResets();
    case "repair":
      if (await claimScheduledJob(MIRROR_REPAIR_JOB, MIRROR_REPAIR_LEASE_SECONDS)) await runMirrorRepairPass();
      return;
    case "upkeep":
      if (await claimScheduledJob(UPKEEP_JOB, UPKEEP_SECONDS)) await runCatalogUpkeep();
      // Once a day: files whose store, shopper or merchant was deleted (deleting rows never removes files).
      if (await claimScheduledJob(FILE_SWEEP_JOB, FILE_SWEEP_SECONDS)) {
        console.log(`[jobs] file clean-up: ${JSON.stringify(await sweepOrphanedFiles())}`);
      }
      return;
    case "stock":
      if (await claimScheduledJob(ACS_STOCK_JOB, ACS_STOCK_SECONDS)) {
        const report = await runAcsStock();
        // `shared` says whether this machine still names a shared Google project: the live site has none.
        if (report) console.log(`[jobs] stock: ${JSON.stringify({ ...report, shared: sharedAcsProjectId() ?? "none" })}`);
      }
      return;
  }
}

/** Stays up this long with an empty queue: a store's walk feeds it in bursts, and starting a machine
 *  for each would cost more than waiting. */
const PUBLISH_LINGER_MS = 60_000;
const PUBLISH_POLL_MS = 5_000;
/** Then it ends between batches and the next check starts a fresh machine, well inside the run's own
 *  time limit. */
const PUBLISH_MAX_MS = 3 * 60 * 60 * 1000;

/** With a store given, only that store's products: each store publishes into its own Google project at
 *  that project's speed. Without, every store's. */
async function publishQueue(store?: string): Promise<void> {
  const until = Date.now() + PUBLISH_MAX_MS;
  let lastWork = Date.now();
  // A store's depth that cannot be read counts as work left: the job keeps checking rather than end
  // with products still waiting.
  const depth = async () => (store ? ((await getCatalogQueueDepthForConnection(store)) ?? 1) : getCatalogQueueDepth());
  while (Date.now() < until) {
    if ((await depth()) > 0) {
      const { claimed, indexed, failed, remaining } = await drainCatalogQueue(store);
      if (claimed > 0) console.log(`[jobs] publish${store ? ` ${store}` : ""}: indexed ${indexed}, failed ${failed}, ${remaining} remaining`);
      // Work another machine was holding when it died comes back by itself within minutes, so a queue
      // that is not empty is waited for.
      lastWork = Date.now();
      if (claimed > 0) continue;
    } else {
      await settleFinishedRuns();
      if (Date.now() - lastWork >= PUBLISH_LINGER_MS) return;
    }
    await sleep(PUBLISH_POLL_MS);
  }
}

/** Takes a run as far as it goes without the merchant: a scan continues straight into sorting its
 *  brands, and a publish ends once its products are queued. */
async function advanceSetup(runId: string, restarted: boolean): Promise<void> {
  if (restarted) await returnInterruptedRun(runId);
  for (;;) {
    const run = await getSizingRun(runId);
    if (!run || run.status !== "pending") return;
    const { outcome } = await claimAndAdvanceSizingRun(run);
    if (outcome !== "advanced") return;
  }
}

async function returnInterruptedRun(runId: string): Promise<void> {
  const run = await getSizingRun(runId);
  if (run?.status !== "running") return;
  if (run.stage === "publish" && run.kind === "setup") {
    // A total means every product was queued before the machine died: the run is waiting for the
    // publish job, and starting over would queue the whole catalog a second time.
    const connection = await getStoreConnectionById(run.connectionId);
    if (!connection || connection.catalogSyncTotal > 0) return;
  }
  await updateSizingRun(runId, { status: "pending", phase: null, phaseDone: null, phaseTotal: null });
}

/** Courtesy pause between pages, as every other walk of a merchant's store takes. */
const COLUMN_PAGE_PAUSE_MS = 250;

async function discoverColumns(connectionId: string): Promise<void> {
  for (;;) {
    const connection = await getStoreConnectionById(connectionId);
    if (connection?.cmsColumnDiscoveryStatus !== "running") return;
    const { outcome } = await runCmsColumnDiscoveryStep(connection);
    if (outcome !== "advanced") return;
    await sleep(COLUMN_PAGE_PAUSE_MS);
  }
}

async function backfillStore(connectionId: string): Promise<void> {
  const connection = await getStoreConnectionById(connectionId);
  // `indexing` without a total is a walk that never finished: this machine's predecessor's.
  const interrupted = connection?.catalogSyncStatus === "indexing" && connection.catalogSyncTotal === 0;
  if (!connection || (connection.catalogSyncStatus !== "pending" && !interrupted)) return;
  // Left pending until the stock keeper hands the store a Google project of its own.
  if (await awaitingOwnProject(connectionId)) return;
  const onlyCategoryIds = connection.catalogPendingCategoryIds.length ? connection.catalogPendingCategoryIds : undefined;
  const { enqueued } = await startCatalogBackfill(connection, { onlyCategoryIds });
  console.log(`[jobs] backfill: queued ${enqueued} product(s) for ${connectionId}`);
}

/** How soon a failed sync is tried again, the first and the second time in a row. A store that is still
 *  failing then waits for its next hour like any other. */
const SYNC_RETRY_SECONDS = [5 * 60, 15 * 60];

async function syncStore(connectionId: string): Promise<void> {
  const connection = await getStoreConnectionById(connectionId);
  if (!connection || connection.status !== "connected") return;
  const claim = `${STORE_SYNC_JOB}:${connectionId}`;
  if (!(await claimScheduledJob(claim, STORE_SYNC_SECONDS))) return;
  // On the store's own minute of the hour, so that stores spread out instead of all syncing together.
  await recordScheduledJobAt(claim, storeSyncSlotAt(connectionId, Date.now()));
  try {
    const result = await reconcileStore(connection);
    if (result) console.log(`[jobs] sync: ${JSON.stringify(result)}`);
  } catch (error) {
    const failures = (await loadCatalogSyncState(connectionId))?.failures ?? 0;
    const retryIn = SYNC_RETRY_SECONDS[failures - 1];
    if (retryIn) await retryScheduledJobIn(claim, STORE_SYNC_SECONDS, retryIn);
    throw error;
  }
}

async function cleanUpResets(): Promise<void> {
  for (;;) {
    const passes = await runSetupResetCleanupPass();
    if (passes.length === 0 || passes.some((pass) => pass.outcome === "busy")) return;
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
