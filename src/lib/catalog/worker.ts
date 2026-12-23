import { getCatalogQueueDepth } from "@/lib/db/catalog-queue";
import { claimScheduledJob } from "@/lib/db/scheduled-jobs";
import { runSizingJobPass } from "@/lib/sizing/jobs";
import { dispatchBackgroundJobs } from "@/lib/jobs/dispatch";
import { workflowsTarget } from "@/lib/jobs/mode";
import { runCatalogEnqueuePass } from "./jobs";
import { drainCatalogQueue, settleFinishedRuns } from "./process-queue";
import { runCmsColumnDiscoveryPass } from "./discover-cms-columns";
import { runSetupResetCleanupPass } from "./start-from-scratch";
import { MIRROR_REPAIR_JOB, MIRROR_REPAIR_LEASE_SECONDS, runMirrorRepairPass } from "./acs/mirror-repair";
import { provisioningConfigured, runAcsStock } from "./acs/stock";
import { ACS_STOCK_JOB, ACS_STOCK_SECONDS } from "@/lib/jobs/schedule";
import { RECONCILE_EVERY_SECONDS, RECONCILE_JOB, runCatalogReconcilePass } from "./reconcile";

/** Gap between idle polls. Short enough that saving a category selection feels like it starts
 *  indexing immediately, long enough that an idle install isn't querying in a tight loop. */
const IDLE_POLL_MS = 5_000;

/** Backoff after an unexpected tick failure, so a persistent fault (database unreachable, say)
 *  doesn't spin. */
const ERROR_BACKOFF_MS = 30_000;

/** How often an instance asks whether the hourly reconcile, or a mirror repair, is due. */
const RECONCILE_CHECK_MS = 60_000;

/**
 * Drives catalog indexing from inside the Next.js server.
 *
 * The `pg_cron` schedule reaches the same work over HTTP through `pg_net`, which only works
 * when the database can actually resolve the app: never on a developer's machine, and only
 * with `app_url` and `internal_job_secret` present in Supabase Vault. Whenever the process is
 * long-lived, calling the job functions directly is both simpler and impossible to misconfigure
 * — no URL, no shared secret, no network hop.
 *
 * Every copy of the app that shares a database also shares its job queue, and a copy running
 * older code will happily claim a scan and write stale results. So the worker only starts by
 * default where the app is actually hosted (Render sets `RENDER`); any other machine, such as
 * a laptop running `next dev` against the shared database, must opt in with `CATALOG_WORKER=1`.
 */
export function isCatalogWorkerEnabled(): boolean {
  const flag = process.env.CATALOG_WORKER;
  if (flag) return flag === "1" || flag === "true";

  // Serverless instances are torn down between requests, so a loop started here would die
  // mid-batch and never be restarted. Those deployments are what the `pg_cron` schedule is for.
  if (process.env.VERCEL) return false;

  return Boolean(process.env.RENDER);
}

let running = false;
let setupResetPass: Promise<unknown> | null = null;
let sizingPass: Promise<unknown> | null = null;
let reconcilePass: Promise<unknown> | null = null;
let nextReconcileCheck = 0;
let repairPass: Promise<unknown> | null = null;
let nextRepairCheck = 0;
let stockPass: Promise<unknown> | null = null;
let nextStockCheck = 0;

export function startCatalogWorker(): void {
  // Dev server module reloads re-run the startup hook; a second loop would double every
  // enqueue pass and halve the effective visibility timeout on claimed messages.
  if (running) return;
  running = true;

  console.log("[catalog worker] started");
  void loop();
}

async function loop(): Promise<void> {
  for (;;) {
    let wait = IDLE_POLL_MS;

    try {
      wait = await runCatalogTick();
    } catch (err) {
      console.error("[catalog worker] tick failed", err);
      wait = ERROR_BACKOFF_MS;
    }

    await sleep(wait);
  }
}

/**
 * One unit of the worker's work: start any waiting walks, then drain whatever is queued. With jobs on
 * Render Workflows it only starts a machine for each job that is due.
 *
 * Returns how long to wait before running again, so the caller does no scheduling arithmetic
 * of its own.
 */
export async function runCatalogTick(): Promise<number> {
  const workflows = workflowsTarget();
  if (workflows) {
    await dispatchBackgroundJobs(workflows);
    return IDLE_POLL_MS;
  }

  const started = await runCatalogEnqueuePass();
  for (const { connectionId, enqueued } of started) {
    console.log(`[catalog worker] enqueued ${enqueued} product(s) for ${connectionId}`);
  }

  // Size-intelligence runs ride beside the loop rather than in it: one large store's catalog scan
  // takes about half an hour, and while it was awaited here this instance stopped draining every
  // other store's publish queue. One pass at a time per instance; claims keep instances apart.
  sizingPass ??= runSizingJobPass()
    .catch((err) => console.error("[catalog worker] sizing pass failed", err))
    .finally(() => {
      sizingPass = null;
    });
  // Full-catalog column discovery is a cheap no-op when nothing is running.
  await runCmsColumnDiscoveryPass();

  // A "Start from scratch" cleanup pass deletes for minutes at a time, so it runs beside the loop
  // rather than in it; indexing for every other store would otherwise wait on it.
  setupResetPass ??= runSetupResetCleanupPass()
    .catch((err) => console.error("[catalog worker] setup reset pass failed", err))
    .finally(() => {
      setupResetPass = null;
    });

  // The hourly reconcile walks every store's catalog for minutes, so it too runs beside the loop:
  // what it enqueues is drained here meanwhile. The claim makes one instance run it per hour.
  if (!reconcilePass && Date.now() >= nextReconcileCheck) {
    nextReconcileCheck = Date.now() + RECONCILE_CHECK_MS;
    reconcilePass = claimScheduledJob(RECONCILE_JOB, RECONCILE_EVERY_SECONDS)
      .then((claimed) => (claimed ? runCatalogReconcilePass() : null))
      .then((result) => {
        if (result) console.log(`[catalog worker] reconciled ${JSON.stringify(result.reconciled)}`);
      })
      .catch((err) => console.error("[catalog worker] reconcile pass failed", err))
      .finally(() => {
        reconcilePass = null;
      });
  }

  // Store mirrors that stopped matching ACS are repaired here, never by whoever opens Step 5. Beside
  // the loop for the same reason as above, and by one instance at a time across all of them.
  if (!repairPass && Date.now() >= nextRepairCheck) {
    nextRepairCheck = Date.now() + RECONCILE_CHECK_MS;
    repairPass = claimScheduledJob(MIRROR_REPAIR_JOB, MIRROR_REPAIR_LEASE_SECONDS)
      .then((claimed) => (claimed ? runMirrorRepairPass() : null))
      .catch((err) => console.error("[catalog worker] mirror repair pass failed", err))
      .finally(() => {
        repairPass = null;
      });
  }

  // The stores' Google projects: emptied, prepared and watched every ten minutes, once stores can have
  // projects of their own. Beside the loop: preparing one waits on Google for minutes.
  if (!stockPass && provisioningConfigured() && Date.now() >= nextStockCheck) {
    nextStockCheck = Date.now() + RECONCILE_CHECK_MS;
    stockPass = claimScheduledJob(ACS_STOCK_JOB, ACS_STOCK_SECONDS)
      .then((claimed) => (claimed ? runAcsStock() : null))
      .then((report) => {
        if (report) console.log(`[catalog worker] stock ${JSON.stringify(report)}`);
      })
      .catch((err) => console.error("[catalog worker] stock pass failed", err))
      .finally(() => {
        stockPass = null;
      });
  }

  // Checked before draining so an idle install does one cheap count instead of a queue read
  // plus the whole batch machinery.
  if ((await getCatalogQueueDepth()) === 0) {
    // A run left unfinished by an earlier drain never reaches the drain path again — there is
    // nothing left to drain — so this is the only place it can still be concluded.
    await settleFinishedRuns();
    return IDLE_POLL_MS;
  }

  const result = await drainCatalogQueue();
  console.log(`[catalog worker] indexed ${result.indexed}, failed ${result.failed}, ${result.remaining} remaining`);

  // Straight back in while there is work: `drainCatalogQueue` returns once it has used its own
  // time budget, not because the queue is empty. Only while it could claim something, though:
  // the depth counts messages another instance holds (or one that restarted mid-batch left
  // invisible for the visibility timeout), and with nothing claimable "remaining > 0" made every
  // instance re-poll the database several times a second for up to fifteen minutes.
  return result.remaining > 0 && result.claimed > 0 ? 0 : IDLE_POLL_MS;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
