import { getStoreConnectionById, updateCatalogSyncState } from "@/lib/db/store-connections";
import {
  getSizingProductSnapshotHealth,
  listSizingProductRecordsPage,
} from "@/lib/db/sizing-product-records";
import { startCatalogBackfill } from "@/lib/catalog/enqueue-sync";
import { awaitingOwnProject } from "@/lib/catalog/acs/routing";
import {
  claimSizingRun,
  failSizingRun,
  listActionableSizingRuns,
  updateSizingRun,
  type SizingRunRow,
} from "@/lib/db/sizing-runs";
import { runBrandClassification } from "./classify";
import { listSizingCoverage } from "@/lib/db/sizing-coverage";
import { UNKNOWN_BRAND_KEY } from "./keys";
import { runSizingScan } from "./scan";
import { loadSizingResolutionContext, resolveProductChart } from "./product-chart";
import { runDeltaScan } from "@/lib/sync/delta-scan";
import { runDeltaPublish } from "@/lib/sync/delta-publish";
import { getCatalogQueueDepthForConnection } from "@/lib/db/catalog-queue";

/**
 * Drives size-intelligence runs from the background, shared by the in-process worker and the
 * `pg_cron` route so neither driver can make a different decision from the other.
 *
 * Why a background job at all: the scan pages a merchant's entire catalog, which takes minutes on a
 * large store. That is far too long to hold a request open, and firing it off inside a request that
 * then returns means a serverless teardown kills it halfway — leaving a run marked `running` that
 * nothing will ever finish. The merchant-facing route only records the intent; this picks it up.
 */

/**
 * How long a `running` run may go without a progress write before it is treated as abandoned.
 *
 * Needed because the active-run unique index allows exactly one live run per connection: without
 * recovery, a dev-server restart or a serverless teardown mid-scan wedges that connection
 * permanently — every retry collides with a run whose worker no longer exists. Comfortably longer
 * than the scan's own flush interval so a slow store is never mistaken for a dead worker.
 */
const STALLED_AFTER_MS = 20 * 60 * 1000;

/**
 * How often a long step with no progress of its own says it is still alive. The publish walk reads
 * the whole store before it writes any progress (54,000 products took ~27 minutes), which outlasted
 * `STALLED_AFTER_MS`: the live run was returned to the queue mid-walk and could have been claimed
 * again, walking and enqueueing the entire catalog a second time.
 */
export const RUN_HEARTBEAT_MS = 5 * 60 * 1000;

/** Runs `work`, touching the run every `RUN_HEARTBEAT_MS` so the stall check leaves it alone. The
 *  touch writes only the timestamp: a status set meanwhile (a cancel, a failure) is never undone. */
export async function withRunHeartbeat<T>(runId: string, work: () => Promise<T>): Promise<T> {
  const timer = setInterval(() => {
    void updateSizingRun(runId, {}).catch((error) => console.warn("[sizing jobs] heartbeat failed", runId, error));
  }, RUN_HEARTBEAT_MS);
  timer.unref?.();
  try {
    return await work();
  } finally {
    clearInterval(timer);
  }
}

export interface SizingPassResult {
  runId: string;
  connectionId: string;
  stage: SizingRunRow["stage"];
  outcome: "advanced" | "failed" | "skipped";
}

/** Runs this instance advances at once. Each run reads only its own merchant's store API, so lanes
 *  never stack two scans on one store; the cap is memory and database load. */
function sizingLanes(): number {
  const configured = Number(process.env.SIZING_JOB_LANES);
  return Number.isInteger(configured) && configured > 0 ? configured : 2;
}

/**
 * Advances every run waiting on a job, a few merchants at a time.
 *
 * One after another, a single large store's scan (about 30 minutes for 54,000 products) held every
 * other merchant's next setup step behind it. Each lane takes the next waiting run; a run is only
 * ever one merchant's, so no store's API sees more than one scan.
 */
export async function runSizingJobPass(): Promise<SizingPassResult[]> {
  const queued = await collectWaitingSizingRuns();
  const results: SizingPassResult[] = [];
  let next = 0;

  const lane = async () => {
    while (next < queued.length) {
      const pending = queued[next++];
      results.push(await claimAndAdvanceSizingRun(pending));
    }
  };
  await Promise.all(Array.from({ length: Math.min(sizingLanes(), queued.length) }, lane));

  return results;
}

/** Advances one waiting run by a stage, unless another worker got to it first. */
export async function claimAndAdvanceSizingRun(
  pending: Pick<SizingRunRow, "id" | "connectionId" | "stage">,
): Promise<SizingPassResult> {
  // The claim is what makes two concurrent workers safe: both attempt the same guarded
  // transition, exactly one gets a row back, and the loser skips rather than walking the same
  // catalog twice.
  const run = await claimSizingRun(pending.id);
  if (!run) return { runId: pending.id, connectionId: pending.connectionId, stage: pending.stage, outcome: "skipped" };
  return advanceRun(run);
}

/** The runs waiting on a job, oldest first, after returning abandoned ones to the queue. */
export async function collectWaitingSizingRuns(): Promise<SizingRunRow[]> {
  const { pending: queued, stalled } = await listActionableSizingRuns(
    new Date(Date.now() - STALLED_AFTER_MS).toISOString()
  );

  // Returned to `pending` rather than failed: the work is idempotent — a scan rewrites the same
  // coverage from the same catalog — so a torn-down worker should cost a merchant a delay, not a
  // failed pipeline they have to restart by hand.
  for (const run of stalled) {
    // A publish hands its products to the shared queue and waits. Behind another store's large publish
    // that wait is longer than the stall limit, and starting over would queue its whole catalog twice.
    if (run.stage === "publish" && run.kind === "setup" && (await getCatalogQueueDepthForConnection(run.connectionId)) !== 0) {
      await updateSizingRun(run.id, {});
      continue;
    }
    console.warn(
      `[sizing jobs] run ${run.id} stalled at stage "${run.stage}"` +
        `${run.phase ? ` (phase "${run.phase}")` : ""}; returning it to the queue`
    );
    // Phase goes with it: a requeued scan restarts from the walk, so leaving "aggregating" on the row
    // would have the screen promise to resume work that is about to begin again from the first page.
    // The in-flight brand goes too, for the same reason — nothing is inside it any more. The scope
    // itself stays, so a Generate All whose worker died resumes rather than silently stopping.
    await updateSizingRun(run.id, {
      status: "pending",
      phase: null,
      phaseDone: null,
      phaseTotal: null,
      researchCurrentBrandKey: null,
    });
  }

  return queued;
}

async function advanceRun(run: SizingRunRow): Promise<SizingPassResult> {
  const base = { runId: run.id, connectionId: run.connectionId, stage: run.stage };

  try {
    const connection = await getStoreConnectionById(run.connectionId);
    if (!connection) {
      await failSizingRun(run.id, "The store connection this run belongs to no longer exists.");
      return { ...base, outcome: "failed" };
    }

    switch (run.stage) {
      case "scan": {
        // A sync reads only the products it took, and adds them to what Setup wrote. Classification
        // after it is the same stage Setup runs, and it only ever sends unclassified brands, which
        // after a delta scan are exactly the brands these products introduced.
        if (run.kind === "delta") {
          const result = await runDeltaScan(connection, run);
          console.log(
            `[sizing jobs] sync ${run.id} read ${result.scanned} new product(s) for ${connection.id}: ` +
              `${result.newBrands} new brand(s), ${result.removed} no longer in the store`
          );
          await updateSizingRun(run.id, {
            stage: "classify",
            status: "pending",
            error: null,
            phase: null,
            phaseDone: null,
            phaseTotal: null,
          });
          return { ...base, outcome: "advanced" };
        }
        const result = await runSizingScan(connection, run);
        console.log(
          `[sizing jobs] scanned ${result.stats.counted} product(s) for ${connection.id}: ` +
            `${result.rows} coverage row(s), ${result.pathRows} category-path row(s), ` +
            `${result.stats.unsized} unsized, ${result.stats.sizeless} sizeless, ` +
            `${result.stats.unbranded} unbranded`
        );
        // Straight into classification rather than handing back to the merchant: both are automatic,
        // and stopping between them would show a brand list that is still entirely unclassified.
        // Phase is cleared for the same reason `error` is: only the scan has sub-steps, so one left
        // behind would have the screen reporting work that is no longer happening.
        await updateSizingRun(run.id, {
          stage: "classify",
          status: "pending",
          error: null,
          phase: null,
          phaseDone: null,
          phaseTotal: null,
        });
        return { ...base, outcome: "advanced" };
      }

      case "classify": {
        const result = await runBrandClassification(connection);
        console.log(
          `[sizing jobs] classified ${result.classified} brand(s) for ${connection.id}: ` +
            `${result.global} global, ${result.private} private, ${result.none} unbranded`
        );
        // Never move on with brands still unanswered. A run that did once (it read a stale, empty
        // brand list and classified nothing) parked on Stage 3 with every brand "Unclassified" and no
        // error; failing here shows the merchant what happened, and a rescan classifies again.
        const unanswered = new Set(
          (await listSizingCoverage(connection.id, { fresh: true }))
            .filter((row) => row.brandType === "unclassified" && row.brandKey !== UNKNOWN_BRAND_KEY)
            .map((row) => row.brandKey)
        );
        if (unanswered.size > 0) {
          throw new Error(
            `Brand discovery left ${unanswered.size} brand(s) unclassified. Rescan the catalog to classify them again.`
          );
        }
        // `blocked` means waiting on the merchant: Stage 4 shows the shared registry's charts and
        // Continue moves on.
        await updateSizingRun(run.id, {
          stage: "research",
          status: "blocked",
          error: null,
          researchBrandKeys: [],
          researchCurrentBrandKey: null,
          researchForce: false,
        });
        return { ...base, outcome: "advanced" };
      }

      case "research": {
        // Stage 4 waits on the merchant. Global charts come only from the verified shared registry
        // (`npm run sizing:seed`), so there is nothing for the worker to do here; Continue is what
        // advances to `assign`.
        await updateSizingRun(run.id, {
          status: "blocked",
          researchBrandKeys: [],
          researchCurrentBrandKey: null,
          researchForce: false,
          phase: null,
          phaseDone: null,
          phaseTotal: null,
          error: null,
        });
        return { ...base, outcome: "skipped" };
      }

      case "assign":
      case "resolve": {
        // A sync's publish resolves each product as it writes it; there is no catalog-wide pass.
        if (run.kind === "delta") {
          await updateSizingRun(run.id, { stage: "publish", status: "pending", error: null, phase: null });
          return { ...base, outcome: "advanced" };
        }
        const snapshot = await getSizingProductSnapshotHealth(connection.id);
        if (!snapshot) {
          throw new Error("The saved sizing product data could not be validated before publishing.");
        }
        const legacySnapshot =
          snapshot.total > 0 &&
          snapshot.missingPrimaryLeaf === snapshot.total &&
          snapshot.missingRawSizeFormat === snapshot.total;
        if (legacySnapshot) {
          throw new Error(
            "The saved sizing product data is incomplete. Run a fresh catalog scan before publishing.",
          );
        }

        const context = await loadSizingResolutionContext(connection);
        if (!context.brandMappingCurrent) {
          throw new Error("The canonical brand mapping changed. Confirm it again before publishing.");
        }

        let offset = 0;
        let total = 0;
        let matched = 0;
        do {
          const page = await listSizingProductRecordsPage(connection.id, {
            limit: 1_000,
            offset,
          });
          total = page.total;
          for (const product of page.records) {
            if (resolveProductChart(product, context).status === "matched") matched += 1;
          }
          offset += page.records.length;
          await updateSizingRun(run.id, {
            stage: "resolve",
            phaseDone: offset,
            phaseTotal: total,
          });
          if (page.records.length === 0) break;
        } while (offset < total);

        console.log(`[sizing jobs] resolved ${matched} of ${total} product(s) for ${connection.id}`);
        await updateSizingRun(run.id, {
          stage: "publish",
          status: "pending",
          phase: null,
          phaseDone: 0,
          phaseTotal: total,
          error: null,
        });
        return { ...base, outcome: "advanced" };
      }

      case "publish": {
        // Handed back unstarted while the store still waits for its own Google project: the job
        // scheduler starts it again once the stock keeper hands the store one.
        if (await awaitingOwnProject(connection.id)) {
          await updateSizingRun(run.id, { status: "pending" });
          return { ...base, outcome: "skipped" };
        }
        if (run.kind === "delta") {
          await updateSizingRun(run.id, { status: "running", phase: null, error: null });
          const result = await runDeltaPublish(connection, run);
          console.log(
            `[sizing jobs] sync ${run.id} published ${result.written} product(s) for ${connection.id}: ` +
              `${result.excluded} without a Persona path, ${result.removed} no longer in the store`
          );
          await updateSizingRun(run.id, {
            status: "complete",
            publishedAt: new Date().toISOString(),
            phaseDone: result.written,
            phaseTotal: result.written,
            error: null,
          });
          return { ...base, outcome: "advanced" };
        }
        const result = await withRunHeartbeat(run.id, () => startCatalogBackfill(connection));
        if (result.enqueued === 0) {
          await updateCatalogSyncState(connection.id, { status: "ready", progress: 0, total: 0 });
          await updateSizingRun(run.id, {
            status: "complete",
            publishedAt: new Date().toISOString(),
            phaseDone: 0,
            phaseTotal: 0,
            error: null,
          });
        } else {
          // The catalog queue owns completion from here. Keeping the run `running` prevents a second
          // publish while `settleFinishedRuns` waits for the queue to empty.
          // phaseDone is left as the workers wrote it: they start writing before the walk ends, and
          // resetting it here dropped everything already published from the count.
          await updateSizingRun(run.id, {
            stage: "publish",
            status: "running",
            phaseTotal: result.enqueued,
            error: null,
          });
        }
        return { ...base, outcome: "advanced" };
      }

      default:
        // A stage no driver implements yet. Parked as `blocked` rather than left `pending`, which
        // would have every tick re-claim it and log the same line forever.
        console.warn(`[sizing jobs] no handler for stage "${run.stage}" on run ${run.id}; parking it`);
        await updateSizingRun(run.id, { status: "blocked" });
        return { ...base, outcome: "skipped" };
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : "The sizing run failed.";
    console.error("[sizing jobs] run failed", run.id, err);
    await failSizingRun(run.id, message);
    return { ...base, outcome: "failed" };
  }
}