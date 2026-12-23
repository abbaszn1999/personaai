import { randomBytes } from "node:crypto";
import { GoogleAuth } from "google-auth-library";
import {
  deleteUnusedProjectRow,
  getAcsProject,
  insertPreparingProject,
  markProjectFailed,
  markProjectReady,
  recordSetupStep,
  recordStepFailure,
  type AcsProjectRow,
} from "@/lib/db/acs-projects";
import { ensureAcsCatalogAttributes } from "./attributes-config";
import { getAcsAccessToken } from "./auth";
import { acsConfigFor, branchPath, chargeHeadersFor, defaultPlacementPath } from "./config";

/**
 * Prepares a Google Cloud project for one store's catalog (Documentation/Scalability/ACS_PER_STORE_PROJECTS.md):
 * created in the stores' folder, paid for by the stores' billing account, AI Commerce Search switched on with
 * its data terms accepted, the catalog's fields set up, a higher search limit asked for, and settled. Only
 * a settled project is handed to a store: Google applies the catalog's field settings to a product when it
 * stores it, and a new catalog takes about half an hour before its filters and fields answer reliably.
 *
 * Every step is recorded on the project's row as it finishes, so a run that stops (a refusal, a machine
 * that dies, a catalog not settled yet) is picked up by the next run at the first step not yet done.
 */

export const PREPARATION_STEPS = [
  "created",
  "billing",
  "services",
  "terms",
  "search",
  "fields",
  "quota",
  "canary",
  "settled",
] as const;
export type PreparationStep = (typeof PREPARATION_STEPS)[number];

export interface PreparationResult {
  projectId: string;
  status: "preparing" | "ready" | "failed";
  /** The step the run stopped at, when not ready. */
  step?: PreparationStep;
  detail?: string;
}

/** Google refused for a limit only a person can raise: a billing account or an organization full. */
export class AcsLimitError extends Error {
  constructor(
    public readonly limit: "billing-projects" | "organization-projects",
    message: string,
  ) {
    super(message);
  }
}

class GoogleCallError extends Error {
  constructor(
    public readonly status: number,
    public readonly body: string,
    label: string,
  ) {
    super(`${label}: ${status} ${body.slice(0, 500)}`);
  }
}

/** Failures in a row at one step before the project is given up as failed. A settling catalog does not
 *  count: waiting for it is expected. */
const MAX_STEP_FAILURES = 8;

/** The search limit asked of Google for every new store project. */
function searchQuotaTarget(): number {
  const value = Number(process.env.ACS_SEARCH_QUOTA_TARGET);
  return Number.isInteger(value) && value > 0 ? value : 1_000;
}

function requireSetting(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`[acs/provision] ${name} is not set`);
  return value;
}

let provisionerAuth: GoogleAuth | null = null;

/** The robot login that creates projects and links them to billing (`ACS_PROVISIONER_*`). Kept apart
 *  from the app's own login, which only searches and writes catalogs. */
async function provisionerToken(): Promise<string> {
  if (!provisionerAuth) {
    const email = requireSetting("ACS_PROVISIONER_CLIENT_EMAIL");
    const key = requireSetting("ACS_PROVISIONER_PRIVATE_KEY").replace(/\\n/g, "\n");
    provisionerAuth = new GoogleAuth({
      credentials: { client_email: email, private_key: key },
      scopes: ["https://www.googleapis.com/auth/cloud-platform"],
    });
  }
  const { token } = await (await provisionerAuth.getClient()).getAccessToken();
  if (!token) throw new Error("[acs/provision] the provisioner login returned no access token");
  return token;
}

/** Test hook. */
export function resetProvisionerForTests(): void {
  provisionerAuth = null;
}

/** A Google call that has not answered by now is given up, and its step tried again on the next run: a
 *  request stalled by a network blip must never hold a run forever (seen on 23 December 2026). */
export const GOOGLE_CALL_TIMEOUT_MS = 60_000;

async function call<T>(
  label: string,
  url: string,
  init: { method: string; body?: unknown; token: string; headers?: Record<string, string> },
): Promise<T> {
  const res = await fetch(url, {
    method: init.method,
    headers: { Authorization: `Bearer ${init.token}`, "Content-Type": "application/json", ...init.headers },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
    signal: AbortSignal.timeout(GOOGLE_CALL_TIMEOUT_MS),
  });
  const text = await res.text();
  if (!res.ok) throw new GoogleCallError(res.status, text, label);
  return (text ? JSON.parse(text) : {}) as T;
}

interface Operation {
  name?: string;
  done?: boolean;
  error?: { message?: string };
  response?: Record<string, unknown>;
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Polls a long-running operation on the given API until it is done, for up to `timeoutMs`. */
async function waitForOperation(base: string, operation: Operation, token: string, label: string, timeoutMs = 120_000): Promise<Operation> {
  const deadline = Date.now() + timeoutMs;
  let current = operation;
  while (!current.done) {
    if (!current.name) throw new Error(`${label}: no operation to wait for`);
    if (Date.now() > deadline) throw new Error(`${label}: still running after ${Math.round(timeoutMs / 1000)} s`);
    await sleep(2_000);
    current = await call<Operation>(label, `${base}/${current.name}`, { method: "GET", token });
  }
  if (current.error) throw new Error(`${label}: ${current.error.message ?? JSON.stringify(current.error)}`);
  return current;
}

/** A new project id: the prefix and ten random letters and digits, starting with a letter as Google
 *  requires (6 to 30 characters in all). */
export function newProjectId(prefix = process.env.ACS_PROJECT_PREFIX || "ps-"): string {
  const alphabet = "abcdefghijklmnopqrstuvwxyz0123456789";
  const bytes = randomBytes(10);
  let id = "";
  for (const byte of bytes) id += alphabet[byte % alphabet.length];
  return `${prefix}${id}`;
}

/** Records a new project row before anything is created at Google, so a run that dies half way leaves a
 *  row the next run finishes, never a Google project nobody knows about. */
export async function startStoreProject(): Promise<string> {
  const projectId = newProjectId();
  await insertPreparingProject({ projectId, billingAccount: requireSetting("ACS_BILLING_ACCOUNT_ID") });
  return projectId;
}

const RESOURCE_MANAGER = "https://cloudresourcemanager.googleapis.com/v3";
const BILLING = "https://cloudbilling.googleapis.com/v1";
const SERVICE_USAGE = "https://serviceusage.googleapis.com/v1";
const RETAIL_ALPHA = "https://retail.googleapis.com/v2alpha";
const RETAIL = "https://retail.googleapis.com/v2";
const QUOTAS = "https://cloudquotas.googleapis.com/v1";

/** A merchant id no store has: the readiness product carries it, so no store's search can ever find it. */
const CANARY_STORE = "00000000-0000-4000-8000-000000000000";
const CANARY_ID = "persona-readiness-check";
/** Consecutive answers a settled catalog must give before it is trusted. */
const SETTLED_CHECKS = 5;

async function createProject(row: AcsProjectRow): Promise<{ number: string }> {
  const token = await provisionerToken();
  const folder = requireSetting("ACS_STORES_FOLDER_ID");
  try {
    const operation = await call<Operation>("create project", `${RESOURCE_MANAGER}/projects`, {
      method: "POST",
      token,
      body: { projectId: row.project_id, displayName: "Persona store", parent: `folders/${folder}` },
    });
    const done = await waitForOperation(RESOURCE_MANAGER, operation, token, "create project");
    const name = String(done.response?.name ?? "");
    return { number: name.replace(/^projects\//, "") };
  } catch (error) {
    if (error instanceof GoogleCallError && error.status === 409) {
      // Created by an earlier run that died before recording it, or an id another account owns.
      const existing = await call<{ name?: string; parent?: string }>(
        "read project",
        `${RESOURCE_MANAGER}/projects/${row.project_id}`,
        { method: "GET", token },
      ).catch(() => null);
      if (existing?.name && existing.parent === `folders/${folder}`) return { number: existing.name.replace(/^projects\//, "") };
      throw new Error("project id already taken");
    }
    if (error instanceof GoogleCallError && /quota/i.test(error.body)) {
      throw new AcsLimitError("organization-projects", "Google refused a new project: the organization's project limit is reached");
    }
    throw error;
  }
}

async function linkBilling(row: AcsProjectRow): Promise<void> {
  const token = await provisionerToken();
  const account = row.billing_account ?? requireSetting("ACS_BILLING_ACCOUNT_ID");
  try {
    await call("link billing", `${BILLING}/projects/${row.project_id}/billingInfo`, {
      method: "PUT",
      token,
      body: { billingAccountName: `billingAccounts/${account}` },
    });
  } catch (error) {
    if (error instanceof GoogleCallError && /billing quota exceeded/i.test(error.body)) {
      throw new AcsLimitError(
        "billing-projects",
        `Google refused to link another project to billing account ${account}: its project limit is reached`,
      );
    }
    throw error;
  }
}

/** Search, and Monitoring for the limit watcher, whose readings are billed to the store's own project. */
async function enableServices(row: AcsProjectRow): Promise<void> {
  const token = await provisionerToken();
  const operation = await call<Operation>("switch on search", `${SERVICE_USAGE}/projects/${row.project_id}/services:batchEnable`, {
    method: "POST",
    token,
    body: { serviceIds: ["retail.googleapis.com", "monitoring.googleapis.com"] },
  });
  await waitForOperation(SERVICE_USAGE, operation, token, "switch on search", 300_000);
}

/** Retail calls go through the app's own login, charged to the store's project. */
async function retailHeaders(projectId: string): Promise<{ token: string; headers: Record<string, string> }> {
  return { token: await getAcsAccessToken(), headers: chargeHeadersFor(projectId) };
}

/** A brand-new project answers "Caller does not have required permission to use project" for a minute
 *  or two while Google hands its creator the project's rights. */
function rightsNotYetGranted(error: unknown): boolean {
  return error instanceof GoogleCallError && error.status === 403 && /permission to use project/i.test(error.body);
}

async function acceptTerms(row: AcsProjectRow): Promise<void> {
  for (let attempt = 1; ; attempt++) {
    const { token, headers } = await retailHeaders(row.project_id);
    try {
      await call("accept data terms", `${RETAIL_ALPHA}/projects/${row.project_id}/retailProject:acceptTerms`, {
        method: "POST",
        token,
        headers,
        body: {},
      });
      return;
    } catch (error) {
      if (!rightsNotYetGranted(error) || attempt >= ENROLL_ATTEMPTS) throw error;
      await sleep(ENROLL_RETRY_MS);
    }
  }
}

async function enrollSearch(row: AcsProjectRow): Promise<void> {
  const { token, headers } = await retailHeaders(row.project_id);
  const project = await call<{ enrolledSolutions?: string[] }>(
    "read solutions",
    `${RETAIL_ALPHA}/projects/${row.project_id}/retailProject`,
    { method: "GET", token, headers },
  );
  if (project.enrolledSolutions?.includes("SOLUTION_TYPE_SEARCH")) return;
  // Google refuses this for a minute or so after the terms are accepted ("hasn't accepted Retail data use
  // terms"), so it is tried a few times before the step is left for the next run.
  for (let attempt = 1; ; attempt++) {
    try {
      await call("switch on search", `${RETAIL_ALPHA}/projects/${row.project_id}:enrollSolution`, {
        method: "POST",
        token,
        headers,
        body: { solution: "SOLUTION_TYPE_SEARCH" },
      });
      return;
    } catch (error) {
      const notYet = error instanceof GoogleCallError && error.status === 400 && /data use terms/i.test(error.body);
      if (!notYet || attempt >= ENROLL_ATTEMPTS) throw error;
      await sleep(ENROLL_RETRY_MS);
    }
  }
}

const ENROLL_ATTEMPTS = 5;
const ENROLL_RETRY_MS = 20_000;

async function setUpFields(row: AcsProjectRow): Promise<void> {
  await ensureAcsCatalogAttributes(acsConfigFor(row.project_id));
}

/** Asks Google for the higher search limit. Skipped when no contact address is set: Google asks for one
 *  with every increase. The answer arrives later; the limit watcher records what was granted. */
async function requestSearchQuota(row: AcsProjectRow): Promise<{ requested: number | null }> {
  const contact = process.env.ACS_QUOTA_CONTACT_EMAIL || process.env.ADMIN_EMAIL;
  if (!contact) return { requested: null };
  const token = await provisionerToken();
  const target = searchQuotaTarget();
  try {
    await call(
      "ask for search limit",
      `${QUOTAS}/projects/${row.project_id}/locations/global/quotaPreferences?quotaPreferenceId=retail-search-per-minute`,
      {
        method: "POST",
        token,
        body: {
          service: "retail.googleapis.com",
          quotaId: "SearchPerMinutePerProject",
          quotaConfig: { preferredValue: String(target) },
          dimensions: {},
          justification:
            "Product search for one online store's shopping assistant. Each store has its own project, so this project serves one store's shoppers.",
          contactEmail: contact,
        },
      },
    );
  } catch (error) {
    // Already asked by an earlier run.
    if (!(error instanceof GoogleCallError && error.status === 409)) throw error;
  }
  return { requested: target };
}

function canaryProduct() {
  return {
    id: CANARY_ID,
    type: "PRIMARY",
    title: "Persona readiness check",
    categories: ["persona"],
    priceInfo: { price: 1, currencyCode: "USD" },
    availability: "IN_STOCK",
    attributes: { merchant_id: { text: [CANARY_STORE] } },
  };
}

/** Puts in the readiness product, after the fields are set up, so it is stored the way a store's
 *  products will be. */
async function importCanary(row: AcsProjectRow): Promise<void> {
  const config = acsConfigFor(row.project_id);
  const { token, headers } = await retailHeaders(row.project_id);
  const operation = await call<Operation>("put in readiness product", `${RETAIL}/${branchPath(config)}/products:import`, {
    method: "POST",
    token,
    headers,
    body: { inputConfig: { productInlineSource: { products: [canaryProduct()] } }, reconciliationMode: "INCREMENTAL" },
  });
  let current = operation;
  const deadline = Date.now() + 60_000;
  while (!current.done) {
    if (!current.name || Date.now() > deadline) throw new Error("put in readiness product: did not finish");
    await sleep(1_000);
    current = await call<Operation>("put in readiness product", `${RETAIL}/${current.name}`, { method: "GET", token, headers });
  }
  if (current.error) throw new Error(`put in readiness product: ${current.error.message ?? "failed"}`);
}

/**
 * Whether the catalog answers a store-filtered search with the product's details, several times in a
 * row: what a store's shoppers will need from the first minute.
 *
 * - `not-yet`: the store filter is still refused or finds nothing; a new catalog takes about half an hour.
 * - `details-missing`: the filter works but the product comes back without its title. It was stored
 *   before the catalog's field settings took effect, and Google applies them only when a product is
 *   stored, so it has to be stored again (found 23 December 2026 on a real project).
 * - `settled`: every check found it with its details.
 */
async function catalogReadiness(row: AcsProjectRow): Promise<"settled" | "not-yet" | "details-missing"> {
  const config = acsConfigFor(row.project_id);
  const placement = defaultPlacementPath(config);
  for (let check = 0; check < SETTLED_CHECKS; check++) {
    const { token, headers } = await retailHeaders(row.project_id);
    const res = await fetch(`${RETAIL}/${placement}:search`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", ...headers },
      signal: AbortSignal.timeout(GOOGLE_CALL_TIMEOUT_MS),
      body: JSON.stringify({
        placement,
        visitorId: "system:readiness",
        query: "",
        pageSize: 5,
        filter: `(attributes.merchant_id: ANY("${CANARY_STORE}"))`,
      }),
    });
    if (!res.ok) return "not-yet";
    const body = (await res.json()) as { results?: Array<{ id?: string; product?: { title?: string } }> };
    const found = body.results?.[0];
    if (!found) return "not-yet";
    if (found.product?.title !== "Persona readiness check") return "details-missing";
    if (check < SETTLED_CHECKS - 1) await sleep(3_000);
  }
  return "settled";
}

async function removeCanary(row: AcsProjectRow): Promise<void> {
  const config = acsConfigFor(row.project_id);
  const { token, headers } = await retailHeaders(row.project_id);
  try {
    await call("remove readiness product", `${RETAIL}/${branchPath(config)}/products/${CANARY_ID}`, {
      method: "DELETE",
      token,
      headers,
    });
  } catch (error) {
    if (!(error instanceof GoogleCallError && error.status === 404)) throw error;
  }
}

function errorText(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/**
 * Empties a project whose store left, and puts it back in stock (`wiping` to `ready`). Every product is
 * deleted at once, and every shopper event too: the next store starts with nothing of this one's. The
 * products are waited for; the events Google may take longer to delete, and nothing reads them.
 *
 * The project is reused rather than deleted: a deleted project still counts against the organization's
 * limit for 30 days. Its catalog settings, search switch and search limit all stay.
 */
/** Deletes every product in one store project at once, and waits until Google has. For a store's own
 *  project only: its whole catalog is that one store's. */
export async function purgeStoreProjectProducts(projectId: string): Promise<void> {
  const config = acsConfigFor(projectId);
  const { token, headers } = await retailHeaders(projectId);
  const purge = await call<Operation>("delete every product", `${RETAIL}/${branchPath(config)}/products:purge`, {
    method: "POST",
    token,
    headers,
    body: { filter: "*", force: true },
  });
  let current = purge;
  const deadline = Date.now() + 10 * 60_000;
  while (!current.done) {
    if (!current.name || Date.now() > deadline) throw new Error("delete every product: still running");
    await sleep(5_000);
    current = await call<Operation>("delete every product", `${RETAIL}/${current.name}`, { method: "GET", ...(await retailHeaders(projectId)) });
  }
  if (current.error) throw new Error(`delete every product: ${current.error.message ?? "failed"}`);
}

export async function wipeStoreProject(projectId: string): Promise<void> {
  const row = await getAcsProject(projectId);
  if (!row || row.status !== "wiping") return;
  const { token, headers } = await retailHeaders(projectId);

  await purgeStoreProjectProducts(projectId);

  await call("delete every shopper event", `${RETAIL}/projects/${projectId}/locations/global/catalogs/default_catalog/userEvents:purge`, {
    method: "POST",
    token,
    headers,
    body: { filter: `eventTime > "2000-01-01T00:00:00Z" eventTime < "${new Date().toISOString()}"`, force: true },
  });

  await markProjectReady(projectId);
}

/**
 * Takes one project as far as it goes now. Returns where it stopped: `ready`, still `preparing` (a step
 * to retry, or a catalog not settled yet), or `failed` (a limit only a person can raise, or a step that
 * kept failing).
 */
export async function advanceStoreProject(projectId: string): Promise<PreparationResult> {
  let row = await getAcsProject(projectId);
  if (!row) return { projectId, status: "failed", detail: "no such project" };
  if (row.status === "ready") return { projectId, status: "ready" };
  if (row.status !== "preparing") return { projectId, status: "failed", detail: `project is ${row.status}` };

  for (const step of PREPARATION_STEPS) {
    if (row.setup_steps[step]) continue;
    try {
      switch (step) {
        case "created": {
          const { number } = await createProject(row);
          await recordSetupStep(projectId, step, { project_number: number || null });
          break;
        }
        case "billing":
          await linkBilling(row);
          await recordSetupStep(projectId, step);
          break;
        case "services":
          await enableServices(row);
          await recordSetupStep(projectId, step);
          break;
        case "terms":
          await acceptTerms(row);
          await recordSetupStep(projectId, step);
          break;
        case "search":
          await enrollSearch(row);
          await recordSetupStep(projectId, step);
          break;
        case "fields":
          await setUpFields(row);
          await recordSetupStep(projectId, step);
          break;
        case "quota": {
          const { requested } = await requestSearchQuota(row);
          await recordSetupStep(projectId, step, { search_quota_requested: requested });
          break;
        }
        case "canary":
          await importCanary(row);
          await recordSetupStep(projectId, step);
          break;
        case "settled": {
          const readiness = await catalogReadiness(row);
          if (readiness === "not-yet") return { projectId, status: "preparing", step, detail: "catalog not settled yet" };
          if (readiness === "details-missing") {
            // Stored again now that the fields are in effect; the next run sees it with its details.
            await importCanary(row);
            return { projectId, status: "preparing", step, detail: "readiness product stored again: the fields were not in effect when it was first stored" };
          }
          await removeCanary(row);
          await recordSetupStep(projectId, step);
          break;
        }
      }
    } catch (error) {
      if (error instanceof AcsLimitError) {
        await markProjectFailed(projectId, `${error.limit}: ${error.message}`);
        throw error;
      }
      if (step === "created" && errorText(error) === "project id already taken") {
        await deleteUnusedProjectRow(projectId);
        return { projectId, status: "failed", step, detail: "project id already taken; the row was dropped" };
      }
      const failures = await recordStepFailure(projectId, step, errorText(error));
      if (failures >= MAX_STEP_FAILURES) {
        await markProjectFailed(projectId, `${step}: ${errorText(error)}`);
        return { projectId, status: "failed", step, detail: errorText(error) };
      }
      return { projectId, status: "preparing", step, detail: errorText(error) };
    }
    row = (await getAcsProject(projectId)) ?? row;
  }

  await markProjectReady(projectId);
  return { projectId, status: "ready" };
}

export { CANARY_ID, CANARY_STORE };
