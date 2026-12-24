import { randomUUID } from "node:crypto";
import { hasRunsToSettle } from "@/lib/catalog/process-queue";
import { mirrorRepairDue } from "@/lib/catalog/acs/mirror-repair";
import { claimBackgroundJob, finishBackgroundJob, listBackgroundJobs, type BackgroundJobRow } from "@/lib/db/background-jobs";
import { getCatalogQueueDepth, listWaitingQueueConnections } from "@/lib/db/catalog-queue";
import { lastScheduledClaims } from "@/lib/db/scheduled-jobs";
import { listUnclaimedSetupResets } from "@/lib/db/setup-reset";
import {
  listConnectionsByCmsColumnDiscoveryStatus,
  listConnectionsBySyncStatus,
  listSyncableStoreIds,
} from "@/lib/db/store-connections";
import { collectWaitingSizingRuns } from "@/lib/sizing/jobs";
import { JOB_TASKS, jobKey, jobLimits, type Job } from "./kinds";
import { publishPerStore, type WorkflowsTarget } from "./mode";
import { startTaskRun } from "./render-api";
import { ACS_STOCK_JOB, ACS_STOCK_SECONDS, STORE_SYNC_JOB, STORE_SYNC_SECONDS, UPKEEP_JOB, UPKEEP_SECONDS } from "./schedule";
import { storeProjectsEnabled } from "@/lib/catalog/acs/config";
import { awaitingOwnProject } from "@/lib/catalog/acs/routing";

/** How long a run may take to report for work before the job is given to another machine. */
export const START_LEASE_SECONDS = 300;
/** Nothing is started for this long after Render refused or did not answer. */
const START_FAILURE_PAUSE_MS = 30_000;
/** How often the work that falls due by the clock is looked for; the rest is looked for every tick. */
const SCHEDULE_CHECK_MS = 60_000;

let pausedUntil = 0;
let nextScheduleCheck = 0;

/** Test hook. */
export function resetDispatchForTests(): void {
  pausedUntil = 0;
  nextScheduleCheck = 0;
}

/**
 * Starts a machine for every job that is due and has room, most urgent first. Runs on every web server
 * every few seconds and only reads a few small tables: the work itself is never done here. Returns how
 * many jobs were started.
 */
export async function dispatchBackgroundJobs(target: WorkflowsTarget): Promise<number> {
  if (Date.now() < pausedUntil) return 0;
  const due = await listDueJobs();
  if (due.length === 0) return 0;
  const current = await listBackgroundJobs();
  if (!current) return 0;

  let started = 0;
  for (const job of due) {
    // Checked here to spare the database a claim that cannot succeed; the claim is what decides.
    if (!hasRoom(job, current)) continue;
    const key = jobKey(job);
    const { lane, kindLimit, laneLimit } = jobLimits(job.kind);
    const token = randomUUID();
    if (!(await claimBackgroundJob({ key, kind: job.kind, lane, token, leaseSeconds: START_LEASE_SECONDS, kindLimit, laneLimit }))) continue;
    try {
      await startTaskRun(target, JOB_TASKS[job.kind], [job.subject, token], token);
    } catch (error) {
      console.error("[jobs] could not start", key, error instanceof Error ? error.message : error);
      await finishBackgroundJob(key, token);
      pausedUntil = Date.now() + START_FAILURE_PAUSE_MS;
      break;
    }
    console.log(`[jobs] started ${key}`);
    current.push({ key, kind: job.kind, lane, state: "active" });
    started += 1;
  }
  return started;
}

function hasRoom(job: Job, current: readonly BackgroundJobRow[]): boolean {
  if (current.some((row) => row.key === jobKey(job))) return false;
  const { lane, kindLimit, laneLimit } = jobLimits(job.kind);
  const active = current.filter((row) => row.state === "active");
  return (
    active.filter((row) => row.kind === job.kind).length < kindLimit &&
    active.filter((row) => row.lane === lane).length < laneLimit
  );
}

/** What is waiting to be done, in the order it should get the free places. */
async function listDueJobs(): Promise<Job[]> {
  const [depth, resets, runs, columns, backfills] = await Promise.all([
    getCatalogQueueDepth(),
    listUnclaimedSetupResets(1),
    collectWaitingSizingRuns(),
    listConnectionsByCmsColumnDiscoveryStatus("running"),
    listConnectionsBySyncStatus("pending"),
  ]);
  const due: Job[] = [];
  due.push(...(await duePublishJobs(depth)));
  if (resets.length > 0) due.push({ kind: "reset", subject: "" });
  // A publish for a store still waiting for its own Google project is not started: it stays waiting and
  // is started here once the stock keeper hands the store a project. A check that fails starts the job,
  // which checks again itself.
  const waiting = (connectionId: string) => awaitingOwnProject(connectionId).catch(() => false);
  for (const run of runs) {
    if (run.stage === "publish" && (await waiting(run.connectionId))) continue;
    due.push({ kind: "setup", subject: run.id });
  }
  for (const store of columns) due.push({ kind: "columns", subject: store.id });
  for (const store of backfills) {
    if (await waiting(store.id)) continue;
    due.push({ kind: "backfill", subject: store.id });
  }

  if (Date.now() >= nextScheduleCheck) {
    nextScheduleCheck = Date.now() + SCHEDULE_CHECK_MS;
    due.push(...(await listScheduledJobs()));
  }
  return due;
}

/**
 * Publishing: one job for every store, or once each store publishes on its own, a job per store with
 * products waiting, most waiting first. The job for every store still runs to conclude a run whose
 * queue is already empty, and takes over when the stores waiting cannot be listed.
 */
async function duePublishJobs(depth: number): Promise<Job[]> {
  if (!publishPerStore()) {
    return depth > 0 || (await hasRunsToSettle()) ? [{ kind: "publish", subject: "" }] : [];
  }
  const waiting = depth > 0 ? await listWaitingQueueConnections() : [];
  const jobs: Job[] = (waiting ?? [])
    .sort((a, b) => b.waiting - a.waiting)
    .map((store): Job => ({ kind: "publish", subject: store.connectionId }));
  if ((waiting === null && depth > 0) || (await hasRunsToSettle())) jobs.push({ kind: "publish", subject: "" });
  return jobs;
}

async function listScheduledJobs(): Promise<Job[]> {
  const [stores, synced, upkeep, repairDue, stock] = await Promise.all([
    listSyncableStoreIds(),
    lastScheduledClaims(`${STORE_SYNC_JOB}:`),
    lastScheduledClaims(UPKEEP_JOB),
    mirrorRepairDue(),
    // Started from here whenever store projects are on: the provisioner's login lives only on the jobs
    // machine, which checks it there.
    storeProjectsEnabled() ? lastScheduledClaims(ACS_STOCK_JOB) : Promise.resolve(null),
  ]);
  const jobs: Job[] = [];
  if (synced) {
    const lastSync = (id: string) => synced.get(`${STORE_SYNC_JOB}:${id}`) ?? 0;
    jobs.push(
      ...stores
        .filter((id) => Date.now() - lastSync(id) >= STORE_SYNC_SECONDS * 1000)
        .sort((a, b) => lastSync(a) - lastSync(b))
        .map((id): Job => ({ kind: "sync", subject: id })),
    );
  }
  if (repairDue) jobs.push({ kind: "repair", subject: "" });
  if (upkeep && Date.now() - (upkeep.get(UPKEEP_JOB) ?? 0) >= UPKEEP_SECONDS * 1000) jobs.push({ kind: "upkeep", subject: "" });
  if (stock && Date.now() - (stock.get(ACS_STOCK_JOB) ?? 0) >= ACS_STOCK_SECONDS * 1000) jobs.push({ kind: "stock", subject: "" });
  return jobs;
}
