import {
  listAcsProjects,
  listNewStoresWithoutProject,
  recordProjectError,
  retryFailedProject,
  updateProjectUsage,
  type AcsProjectRow,
} from "@/lib/db/acs-projects";
import { claimProjectForNewStore } from "./store-projects";
import { db } from "@/lib/supabase/server";
import { sendAcsAlert } from "./alerts";
import { sharedAcsProjectId, storeProjectsEnabled } from "./config";
import { readBusiestSearchMinute, readSearchLimit, requestSearchLimit } from "./limits";
import { AcsLimitError, advanceStoreProject, startStoreProject, wipeStoreProject } from "./provision";

/**
 * The stock keeper (Documentation/Scalability/ACS_PER_STORE_PROJECTS.md). Every run:
 *
 * 1. empties the projects whose store left and puts them back in stock;
 * 2. carries on preparing the projects not ready yet;
 * 3. hands a ready project to each new store that connected while the stock was empty;
 * 4. starts new ones until `ACS_RESERVE_SIZE` projects are ready or being prepared;
 * 5. about once an hour, reads every store's search limit and busiest minute, and asks Google for more
 *    before a store runs short.
 *
 * A Google limit only a person can raise (a full billing account or organization) stops new projects:
 * the project it stopped is tried again every few hours, never a new one, and the admin is emailed.
 */

const BILLING_FORM = "https://support.google.com/code/contact/billing_quota_increase";

/** Projects started in one run at most, so a misconfiguration cannot create many at once. */
const MAX_NEW_PER_RUN = 2;
/** How long a project stopped by a Google limit waits before it is tried again. */
const LIMIT_RETRY_MS = 6 * 60 * 60_000;
/** How often each store's limits are read. */
const WATCH_EVERY_MS = 55 * 60_000;
/** Share of the limit a store's busiest minute may reach before more is asked for. */
const NEAR_LIMIT = 0.7;

export function provisioningConfigured(): boolean {
  return (
    storeProjectsEnabled() &&
    Boolean(process.env.ACS_PROVISIONER_CLIENT_EMAIL && process.env.ACS_PROVISIONER_PRIVATE_KEY && process.env.ACS_BILLING_ACCOUNT_ID)
  );
}

function reserveSize(): number {
  const value = Number(process.env.ACS_RESERVE_SIZE);
  return Number.isInteger(value) && value >= 0 ? value : 1;
}

export interface StockReport {
  wiped: number;
  advanced: number;
  /** New stores handed a project that had been waiting for one. */
  assigned: number;
  started: number;
  ready: number;
  preparing: number;
  failed: number;
  watched: number;
  limit: AcsLimitError["limit"] | null;
}

function errorText(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/** The Google limit a failed project was stopped by, read off its recorded reason. */
function limitOf(row: AcsProjectRow): AcsLimitError["limit"] | null {
  const match = /^(billing-projects|organization-projects):/.exec(row.last_error ?? "");
  return (match?.[1] as AcsLimitError["limit"] | undefined) ?? null;
}

async function alertLimit(limit: AcsLimitError["limit"]): Promise<void> {
  const account = process.env.ACS_BILLING_ACCOUNT_ID ?? "";
  if (limit === "billing-projects") {
    await sendAcsAlert("billing-projects", account, "Google refused a new store project: the payment account is full", [
      `Google will not link another project to payment account ${account}: it has reached the number of projects it may pay for.`,
      "New stores cannot get a project until it is raised. Stores already live are not affected.",
      `Ask Google for more with the billing quota increase form: ${BILLING_FORM}`,
      "Once Google approves, the waiting project carries on by itself within a few hours, or straight away with Retry on the admin page.",
    ]);
  } else {
    await sendAcsAlert("organization-projects", "autommerce.com", "Google refused a new store project: the organization is full", [
      "Google will not create another project in the organization: it has reached its project limit.",
      "New stores cannot get a project until it is raised. Stores already live are not affected.",
      "Ask for more in Google Cloud: IAM & Admin, Quotas & System Limits, with the organization selected, the projects_count quota, Edit quota.",
    ]);
  }
}

/** Prepares one project as far as it goes now; a Google limit is returned rather than thrown. */
async function advance(projectId: string): Promise<{ status: string; limit: AcsLimitError["limit"] | null }> {
  try {
    const result = await advanceStoreProject(projectId);
    if (result.status === "failed" && result.detail && !/already taken/.test(result.detail)) {
      await sendAcsAlert("project-failed", projectId, `A store project could not be prepared: ${projectId}`, [
        `Preparing ${projectId} stopped at "${result.step ?? "?"}" after failing again and again: ${result.detail}`,
        "It needs a look. Retry on the admin page carries on from that step.",
      ]);
    }
    return { status: result.status, limit: null };
  } catch (error) {
    if (error instanceof AcsLimitError) return { status: "failed", limit: error.limit };
    console.error("[acs/stock] preparing", projectId, errorText(error));
    return { status: "preparing", limit: null };
  }
}

/** Sends the search-limit requests recorded from the admin panel, which cannot ask Google itself. */
async function sendRecordedLimitRequests(projects: AcsProjectRow[]): Promise<void> {
  for (const project of projects) {
    const pending = Number(project.usage.pendingLimitRequest);
    if (!Number.isFinite(pending) || pending <= 0) continue;
    const asked = await requestSearchLimit(project.project_id, pending);
    const { pendingLimitRequest: _sent, ...usage } = project.usage;
    void _sent;
    await updateProjectUsage(
      project.project_id,
      asked ? { ...usage, lastIncreaseAskedAt: new Date().toISOString() } : { ...usage, pendingLimitRequest: pending, lastIncreaseError: "no contact address" },
    );
    if (!asked) {
      await sendAcsAlert("search-limit", project.project_id, `A search-limit request could not be sent (${project.project_id})`, [
        `The admin panel asked for ${pending} searches a minute, but Google could not be asked automatically: set ACS_QUOTA_CONTACT_EMAIL or ADMIN_EMAIL on the jobs service, or ask in Google Cloud (Quotas & System Limits for this project, SearchPerMinutePerProject).`,
      ]);
    }
  }
}

/** Reads every live store's search limit and busiest minute, and asks for more when it is near. */
async function watchLimits(projects: AcsProjectRow[]): Promise<number> {
  let watched = 0;
  for (const project of projects) {
    if (project.status !== "serving" && project.status !== "filling") continue;
    const checked = project.usage_checked_at ? Date.parse(project.usage_checked_at) : 0;
    if (Date.now() - checked < WATCH_EVERY_MS) continue;

    const [limit, busiest] = await Promise.all([readSearchLimit(project.project_id), readBusiestSearchMinute(project.project_id)]);
    const usage: Record<string, unknown> = { ...project.usage, searchLimitPerMinute: limit, busiestSearchMinute24h: busiest };
    if (limit && busiest !== null && busiest >= limit * NEAR_LIMIT) {
      const asked = await requestSearchLimit(project.project_id, limit * 2);
      usage.lastIncreaseAskedAt = asked ? new Date().toISOString() : project.usage.lastIncreaseAskedAt ?? null;
      await sendAcsAlert("search-limit", project.project_id, `A store is nearing its search limit (${project.project_id})`, [
        `Its busiest minute in the last day was ${busiest} searches; the limit is ${limit} a minute.`,
        asked
          ? `Google was asked to raise it to ${limit * 2} a minute. Its answer shows on the admin page within the hour.`
          : "Google could not be asked automatically (no contact address set). Ask in Google Cloud: Quotas & System Limits for this project, SearchPerMinutePerProject.",
      ]);
    }
    await updateProjectUsage(project.project_id, usage);
    if (limit) await db.from("acs_projects").update({ search_quota_granted: limit }).eq("project_id", project.project_id);
    watched += 1;
  }
  return watched;
}

export async function runAcsStock(): Promise<StockReport | null> {
  if (!provisioningConfigured()) return null;
  const report: StockReport = { wiped: 0, advanced: 0, assigned: 0, started: 0, ready: 0, preparing: 0, failed: 0, watched: 0, limit: null };

  // 1. Projects whose store left go back to stock.
  for (const project of (await listAcsProjects()).filter((row) => row.status === "wiping")) {
    try {
      await wipeStoreProject(project.project_id);
      report.wiped += 1;
    } catch (error) {
      await recordProjectError(project.project_id, `wipe: ${errorText(error)}`);
    }
  }

  // 2. A project stopped by a Google limit is tried again now and then: the limit may have been raised.
  for (const project of (await listAcsProjects()).filter((row) => row.status === "failed" && limitOf(row))) {
    if (Date.now() - Date.parse(project.updated_at) >= LIMIT_RETRY_MS) await retryFailedProject(project.project_id);
    else report.limit = limitOf(project);
  }

  // 3. Carry on preparing.
  for (const project of (await listAcsProjects()).filter((row) => row.status === "preparing")) {
    const outcome = await advance(project.project_id);
    report.advanced += 1;
    if (outcome.limit) report.limit = outcome.limit;
  }

  // 4. New stores that connected while the stock was empty take the projects now ready.
  for (const connectionId of await listNewStoresWithoutProject(!sharedAcsProjectId())) {
    if (!(await claimProjectForNewStore(connectionId, "idle"))) break;
    report.assigned += 1;
  }

  // 5. Top up the stock, unless a Google limit stands in the way.
  let projects = await listAcsProjects();
  const count = (status: string) => projects.filter((row) => row.status === status).length;
  while (!report.limit && count("ready") + count("preparing") < reserveSize() && report.started < MAX_NEW_PER_RUN) {
    const projectId = await startStoreProject();
    report.started += 1;
    const outcome = await advance(projectId);
    if (outcome.limit) report.limit = outcome.limit;
    projects = await listAcsProjects();
  }

  if (report.limit) await alertLimit(report.limit);
  report.ready = count("ready");
  report.preparing = count("preparing");
  report.failed = count("failed");
  if (report.ready === 0 && reserveSize() > 0) {
    await sendAcsAlert("stock-empty", "stock", "No ready store project in stock", [
      report.limit
        ? "A Google limit stops new projects; see the other email."
        : `${report.preparing} project(s) are being prepared; a new store waits for one (about an hour).`,
    ]);
  }

  await sendRecordedLimitRequests(projects);
  report.watched = await watchLimits(await listAcsProjects());
  return report;
}
