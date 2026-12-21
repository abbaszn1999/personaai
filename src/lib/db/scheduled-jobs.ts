import { db } from "@/lib/supabase/server";

/**
 * Claims this period's run of a job every instance's worker loop offers to run. True for exactly
 * one caller per `everySeconds`; `everySeconds: 0` always claims (a run started on purpose), and
 * still moves the period on so the loop does not run it again right behind.
 *
 * A database error claims nothing: skipping one period is better than every instance running it.
 */
export async function claimScheduledJob(name: string, everySeconds: number): Promise<boolean> {
  const { data, error } = await db.rpc("claim_scheduled_job", {
    p_name: name,
    p_every_seconds: Math.max(0, Math.floor(everySeconds)),
  });
  if (error) {
    console.error("[db/scheduled-jobs claimScheduledJob]", name, error.message ?? error);
    return false;
  }
  return data === true;
}

/** Records a job just claimed as claimed at `at`, so that it falls due again a period after that time
 *  rather than after now. Nothing changes when it cannot be written: the job is due a period from now. */
export async function recordScheduledJobAt(name: string, at: number): Promise<void> {
  const { error } = await db.from("scheduled_job_claims").update({ claimed_at: new Date(at).toISOString() }).eq("name", name);
  if (error) console.error("[db/scheduled-jobs recordScheduledJobAt]", name, error.message ?? error);
}

/** Makes an hourly job that failed due again in `inSeconds`, instead of a whole period after it began. */
export async function retryScheduledJobIn(name: string, everySeconds: number, inSeconds: number): Promise<void> {
  const claimedAt = new Date(Date.now() - (everySeconds - inSeconds) * 1000).toISOString();
  const { error } = await db.from("scheduled_job_claims").update({ claimed_at: claimedAt }).eq("name", name);
  if (error) console.error("[db/scheduled-jobs retryScheduledJobIn]", name, error.message ?? error);
}

/** When each job whose name starts with `prefix` was last claimed, in epoch ms. Null when it cannot be
 *  read, so nothing is taken for overdue because of a database error. */
export async function lastScheduledClaims(prefix: string): Promise<Map<string, number> | null> {
  const { data, error } = await db.from("scheduled_job_claims").select("name, claimed_at").like("name", `${prefix}%`);
  if (error) {
    console.error("[db/scheduled-jobs lastScheduledClaims]", prefix, error.message ?? error);
    return null;
  }
  return new Map((data ?? []).map((row) => [String(row.name), Date.parse(String(row.claimed_at))]));
}
