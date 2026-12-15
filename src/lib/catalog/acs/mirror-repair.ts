import { claimScheduledJob, lastScheduledClaims } from "@/lib/db/scheduled-jobs";
import { getLatestSizingRun } from "@/lib/db/sizing-runs";
import { listMirrorsToRepair } from "./mirror";
import { reconcileMirrors } from "./stage-five-listing";

/** Claimed by the one instance repairing. Held by claiming again before it runs out, so a repair of
 *  any length keeps the others out and one that died frees the job within a few minutes. */
export const MIRROR_REPAIR_JOB = "mirror-repair";
export const MIRROR_REPAIR_LEASE_SECONDS = 180;
const HEARTBEAT_MS = 60_000;

/** How soon a store may be walked for again, whatever came of the last attempt: each is a read of
 *  every tenant's catalog. */
const STORE_RETRY_SECONDS = 30 * 60;

/** Untrusted stores are shown as updating, so one pass takes them all; old ones can wait their turn. */
const LIMITS = { untrusted: 20, aged: 3 };

async function isPublishing(connectionId: string): Promise<boolean> {
  const runs = await Promise.all([getLatestSizingRun(connectionId), getLatestSizingRun(connectionId, "delta")]);
  return runs.some((run) => run?.stage === "publish" && (run.status === "pending" || run.status === "running"));
}

/** Whether a pass started now would find a store to repair. Claims nothing. */
export async function mirrorRepairDue(): Promise<boolean> {
  const waiting = await listMirrorsToRepair(LIMITS);
  if (waiting.length === 0) return false;
  const tried = await lastScheduledClaims(`${MIRROR_REPAIR_JOB}:`);
  if (!tried) return false;
  const retryFrom = Date.now() - STORE_RETRY_SECONDS * 1000;
  for (const connectionId of waiting) {
    if ((tried.get(`${MIRROR_REPAIR_JOB}:${connectionId}`) ?? 0) > retryFrom) continue;
    if (!(await isPublishing(connectionId))) return true;
  }
  return false;
}

/**
 * Reconciles the mirrors that need it with ACS, all in one walk of the shared catalog. The caller
 * holds `MIRROR_REPAIR_JOB`. Returns the stores trusted again.
 *
 * A store that is publishing is skipped: every one of its writes reaches the mirror anyway, and a
 * walk overlapping them could only reconcile against a catalog that is still changing.
 */
export async function runMirrorRepairPass(): Promise<string[]> {
  const due: string[] = [];
  for (const connectionId of await listMirrorsToRepair(LIMITS)) {
    if (await isPublishing(connectionId)) continue;
    if (await claimScheduledJob(`${MIRROR_REPAIR_JOB}:${connectionId}`, STORE_RETRY_SECONDS)) due.push(connectionId);
  }
  if (due.length === 0) return [];

  const heartbeat = setInterval(() => void claimScheduledJob(MIRROR_REPAIR_JOB, 0), HEARTBEAT_MS);
  heartbeat.unref?.();
  try {
    const trusted = await reconcileMirrors(due);
    console.log(`[mirror repair] ${trusted.length} of ${due.length} store mirror(s) reconciled with ACS`);
    return trusted;
  } finally {
    clearInterval(heartbeat);
  }
}
