import { db } from "@/lib/supabase/server";

/**
 * Google Cloud projects for AI Commerce Search, one per store, plus the prepared ones in stock
 * (`acs_projects`, see Documentation/Scalability/ACS_PER_STORE_PROJECTS.md).
 *
 * - `preparing`: being created and set up by the stock keeper.
 * - `ready`: in stock, settled, belongs to no store.
 * - `filling`: given to a store whose catalog is going in. The store still searches the shared project,
 *   and its writes go to both.
 * - `serving`: the store searches and writes here only.
 * - `wiping`: the store left; the project is being emptied before it returns to stock.
 * - `failed`: a preparation or wipe stopped and needs a person.
 */
export type AcsProjectStatus = "preparing" | "ready" | "filling" | "serving" | "wiping" | "failed";

export interface AcsProjectRow {
  project_id: string;
  project_number: string | null;
  connection_id: string | null;
  status: AcsProjectStatus;
  billing_account: string | null;
  search_quota_requested: number | null;
  search_quota_granted: number | null;
  /** Each preparation step done, with when it finished. */
  setup_steps: Record<string, string>;
  last_error: string | null;
  usage: Record<string, unknown>;
  usage_checked_at: string | null;
  created_at: string;
  ready_at: string | null;
  assigned_at: string | null;
  serving_since: string | null;
  released_at: string | null;
  updated_at: string;
}

/** A store's own project and how far its move has gone. */
export interface StoreProject {
  projectId: string;
  status: "filling" | "serving";
}

export class AcsProjectsError extends Error {
  constructor(operation: string, cause: unknown) {
    const message = (cause as { message?: string } | null)?.message ?? String(cause);
    super(`[db/acs-projects ${operation}] ${message}`);
  }
}

/**
 * The store's project while it is filling or serving; null when the store has none yet. Throws when the
 * table cannot be read: "no project" sends a store's searches to the shared project, so a database
 * outage must never be mistaken for it.
 */
export async function getStoreProject(connectionId: string): Promise<StoreProject | null> {
  const { data, error } = await db
    .from("acs_projects")
    .select("project_id, status")
    .eq("connection_id", connectionId)
    .in("status", ["filling", "serving"])
    .maybeSingle();
  if (error) throw new AcsProjectsError("getStoreProject", error);
  if (!data) return null;
  return { projectId: data.project_id as string, status: data.status as StoreProject["status"] };
}

/** Gives the store its project: the one it already has, or the oldest ready one in stock, which turns
 *  `filling`. Null when the stock is empty. */
export async function assignStoreProject(connectionId: string): Promise<string | null> {
  const { data, error } = await db.rpc("acs_project_assign", { p_connection_id: connectionId });
  if (error) throw new AcsProjectsError("assignStoreProject", error);
  return (data as string | null) ?? null;
}

/** The switch: the store searches and writes only in its own project from now on. False when the store
 *  had no filling project to switch. */
export async function setStoreProjectServing(connectionId: string): Promise<boolean> {
  const { data, error } = await db
    .from("acs_projects")
    .update({ status: "serving", serving_since: new Date().toISOString() })
    .eq("connection_id", connectionId)
    .eq("status", "filling")
    .select("project_id");
  if (error) throw new AcsProjectsError("setStoreProjectServing", error);
  return (data ?? []).length > 0;
}

/** The way back during the move: the store searches the shared project again, and keeps writing to
 *  both, so it can be switched forward again at any time. */
export async function setStoreProjectFilling(connectionId: string): Promise<boolean> {
  const { data, error } = await db
    .from("acs_projects")
    .update({ status: "filling", serving_since: null })
    .eq("connection_id", connectionId)
    .eq("status", "serving")
    .select("project_id");
  if (error) throw new AcsProjectsError("setStoreProjectFilling", error);
  return (data ?? []).length > 0;
}

/** The store left: its project is to be emptied (the table's trigger turns it `wiping`). */
export async function releaseStoreProject(connectionId: string): Promise<string | null> {
  const { data, error } = await db
    .from("acs_projects")
    .update({ connection_id: null })
    .eq("connection_id", connectionId)
    .select("project_id");
  if (error) throw new AcsProjectsError("releaseStoreProject", error);
  return ((data ?? [])[0]?.project_id as string | undefined) ?? null;
}

export async function listAcsProjects(): Promise<AcsProjectRow[]> {
  const { data, error } = await db.from("acs_projects").select("*").order("created_at", { ascending: true });
  if (error) throw new AcsProjectsError("listAcsProjects", error);
  return (data ?? []) as AcsProjectRow[];
}

export async function getAcsProject(projectId: string): Promise<AcsProjectRow | null> {
  const { data, error } = await db.from("acs_projects").select("*").eq("project_id", projectId).maybeSingle();
  if (error) throw new AcsProjectsError("getAcsProject", error);
  return (data as AcsProjectRow | null) ?? null;
}

/** A project the stock keeper is about to create at Google. Recorded first, so a run that dies half way
 *  is found and resumed rather than leaving a project nobody knows about. */
export async function insertPreparingProject(input: { projectId: string; billingAccount: string }): Promise<void> {
  const { error } = await db
    .from("acs_projects")
    .insert({ project_id: input.projectId, billing_account: input.billingAccount, status: "preparing" });
  if (error) throw new AcsProjectsError("insertPreparingProject", error);
}

/** Records one finished preparation step, plus any columns it settled (the project number, the search
 *  limit asked for). One writer per project, the stock keeper, so read-then-write is safe. */
export async function recordSetupStep(
  projectId: string,
  step: string,
  columns: Partial<Pick<AcsProjectRow, "project_number" | "search_quota_requested" | "search_quota_granted">> = {},
): Promise<void> {
  const current = await getAcsProject(projectId);
  if (!current) throw new AcsProjectsError("recordSetupStep", `no project ${projectId}`);
  // A finished step clears the run of failures before it.
  const { failures: _failures, ...steps } = current.setup_steps;
  void _failures;
  const { error } = await db
    .from("acs_projects")
    .update({ ...columns, setup_steps: { ...steps, [step]: new Date().toISOString() }, last_error: null })
    .eq("project_id", projectId);
  if (error) throw new AcsProjectsError("recordSetupStep", error);
}

/** Prepared and settled, or emptied after a store left: back in stock. */
export async function markProjectReady(projectId: string): Promise<void> {
  const { error } = await db
    .from("acs_projects")
    .update({ status: "ready", ready_at: new Date().toISOString(), last_error: null })
    .eq("project_id", projectId)
    .in("status", ["preparing", "wiping"]);
  if (error) throw new AcsProjectsError("markProjectReady", error);
}

export async function markProjectFailed(projectId: string, reason: string): Promise<void> {
  const { error } = await db
    .from("acs_projects")
    .update({ status: "failed", last_error: reason.slice(0, 2000) })
    .eq("project_id", projectId);
  if (error) throw new AcsProjectsError("markProjectFailed", error);
}

/** Keeps the last failure on the row without changing its status, for a step that will be retried. */
export async function recordProjectError(projectId: string, reason: string): Promise<void> {
  const { error } = await db
    .from("acs_projects")
    .update({ last_error: reason.slice(0, 2000) })
    .eq("project_id", projectId);
  if (error) throw new AcsProjectsError("recordProjectError", error);
}

/** Records a failed attempt at a preparation step and returns how many times in a row a step has now
 *  failed. Kept in `setup_steps.failures`, which every finished step resets. */
export async function recordStepFailure(projectId: string, step: string, reason: string): Promise<number> {
  const current = await getAcsProject(projectId);
  if (!current) throw new AcsProjectsError("recordStepFailure", `no project ${projectId}`);
  const failures = Number(current.setup_steps.failures ?? 0) + 1;
  const { error } = await db
    .from("acs_projects")
    .update({
      setup_steps: { ...current.setup_steps, failures: String(failures) },
      last_error: `${step}: ${reason}`.slice(0, 2000),
    })
    .eq("project_id", projectId);
  if (error) throw new AcsProjectsError("recordStepFailure", error);
  return failures;
}

/** Puts a failed project back to preparing, keeping every step it already did, so the next run carries on
 *  from where it failed: after a person raised the Google limit that stopped it, say. */
export async function retryFailedProject(projectId: string): Promise<boolean> {
  const current = await getAcsProject(projectId);
  if (!current || current.status !== "failed") return false;
  const { failures: _failures, ...steps } = current.setup_steps;
  void _failures;
  const { error } = await db
    .from("acs_projects")
    .update({ status: current.connection_id ? "wiping" : "preparing", setup_steps: steps })
    .eq("project_id", projectId)
    .eq("status", "failed");
  if (error) throw new AcsProjectsError("retryFailedProject", error);
  return true;
}

/** Drops a project row that never became a Google project (its id was taken, say). */
export async function deleteUnusedProjectRow(projectId: string): Promise<void> {
  const { error } = await db
    .from("acs_projects")
    .delete()
    .eq("project_id", projectId)
    .eq("status", "preparing")
    .is("connection_id", null);
  if (error) throw new AcsProjectsError("deleteUnusedProjectRow", error);
}

/** The limit watcher's latest reading, shown in the admin panel. */
export async function updateProjectUsage(projectId: string, usage: Record<string, unknown>): Promise<void> {
  const { error } = await db
    .from("acs_projects")
    .update({ usage, usage_checked_at: new Date().toISOString() })
    .eq("project_id", projectId);
  if (error) throw new AcsProjectsError("updateProjectUsage", error);
}

/** Connected stores that have never published and have no project yet: new stores that connected while
 *  the stock was empty. Stores that already published are moved by hand, never handed a project here,
 *  unless `anyStage`: once the shared project is retired every store without a project needs one. */
export async function listNewStoresWithoutProject(anyStage = false): Promise<string[]> {
  const connected = db.from("store_connections").select("id").eq("status", "connected");
  const [{ data: stores, error: storesError }, { data: taken, error: takenError }] = await Promise.all([
    anyStage ? connected : connected.eq("catalog_sync_status", "idle"),
    db.from("acs_projects").select("connection_id").not("connection_id", "is", null),
  ]);
  if (storesError) throw new AcsProjectsError("listNewStoresWithoutProject", storesError);
  if (takenError) throw new AcsProjectsError("listNewStoresWithoutProject", takenError);
  const withProject = new Set((taken ?? []).map((row) => String(row.connection_id)));
  return (stores ?? []).map((row) => String(row.id)).filter((id) => !withProject.has(id));
}

/** Records a higher search limit to ask Google for. The stock keeper sends it (`usage.pendingLimitRequest`):
 *  only the jobs machine holds the login that may ask. */
export async function requestSearchLimitLater(projectId: string, perMinute: number): Promise<boolean> {
  const current = await getAcsProject(projectId);
  if (!current) return false;
  const { error } = await db
    .from("acs_projects")
    .update({ usage: { ...current.usage, pendingLimitRequest: perMinute }, search_quota_requested: perMinute })
    .eq("project_id", projectId);
  if (error) throw new AcsProjectsError("requestSearchLimitLater", error);
  return true;
}

/** Projects by stage, for the stock keeper. */
export async function countAcsProjectsByStatus(): Promise<Record<AcsProjectStatus, number>> {
  const counts: Record<AcsProjectStatus, number> = {
    preparing: 0,
    ready: 0,
    filling: 0,
    serving: 0,
    wiping: 0,
    failed: 0,
  };
  for (const row of await listAcsProjects()) counts[row.status] += 1;
  return counts;
}
