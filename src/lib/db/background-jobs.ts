import { db } from "@/lib/supabase/server";

/** A job starting, running, or cooling down after a failure. */
export interface BackgroundJobRow {
  key: string;
  kind: string;
  lane: string;
  state: "active" | "cooldown";
}

/** Null when it cannot be read: the caller starts nothing rather than guessing. */
export async function listBackgroundJobs(): Promise<BackgroundJobRow[] | null> {
  const { data, error } = await db
    .from("background_jobs")
    .select("key, kind, lane, state")
    .gte("lease_until", new Date().toISOString());
  if (error) {
    console.error("[db/background-jobs listBackgroundJobs]", error.message ?? error);
    return null;
  }
  return data as BackgroundJobRow[];
}

export async function claimBackgroundJob(input: {
  key: string;
  kind: string;
  lane: string;
  token: string;
  leaseSeconds: number;
  kindLimit: number;
  laneLimit: number;
}): Promise<boolean> {
  const { data, error } = await db.rpc("claim_background_job", {
    p_key: input.key,
    p_kind: input.kind,
    p_lane: input.lane,
    p_token: input.token,
    p_lease_seconds: input.leaseSeconds,
    p_kind_limit: input.kindLimit,
    p_lane_limit: input.laneLimit,
  });
  if (error) console.error("[db/background-jobs claimBackgroundJob]", input.key, error.message ?? error);
  return !error && data === true;
}

/** Which attempt this machine is, or 0 when the job belongs to another one by now. Throws when the
 *  database cannot say, so the attempt fails and is started again. */
export async function beginBackgroundJob(key: string, token: string, leaseSeconds: number): Promise<number> {
  const { data, error } = await db.rpc("begin_background_job", { p_key: key, p_token: token, p_lease_seconds: leaseSeconds });
  if (error) throw new Error(`Could not begin background job ${key}: ${error.message}`);
  return Number(data ?? 0);
}

/** `unknown` when the database did not answer: the lease is not lost until it has run out. */
export async function renewBackgroundJob(key: string, token: string, leaseSeconds: number): Promise<"held" | "lost" | "unknown"> {
  const { data, error } = await db.rpc("renew_background_job", { p_key: key, p_token: token, p_lease_seconds: leaseSeconds });
  if (error) {
    console.warn("[db/background-jobs renewBackgroundJob]", key, error.message ?? error);
    return "unknown";
  }
  return data === true ? "held" : "lost";
}

/** Frees the job; with a cooldown, it cannot be started again for that long. */
export async function finishBackgroundJob(key: string, token: string, cooldownSeconds = 0): Promise<void> {
  const { error } = await db.rpc("finish_background_job", { p_key: key, p_token: token, p_cooldown_seconds: cooldownSeconds });
  if (error) console.error("[db/background-jobs finishBackgroundJob]", key, error.message ?? error);
}

/** Milliseconds to wait for the next slot of an allowance every machine shares, or null when the
 *  database did not answer. */
export async function reserveRateSlot(name: string, perMinute: number, burst: number): Promise<number | null> {
  const { data, error } = await db.rpc("reserve_rate_slot", { p_name: name, p_per_minute: perMinute, p_burst: burst });
  if (error) {
    console.warn("[db/background-jobs reserveRateSlot]", name, error.message ?? error);
    return null;
  }
  return Number(data ?? 0);
}
