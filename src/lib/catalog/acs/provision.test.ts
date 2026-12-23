import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { AcsProjectRow } from "@/lib/db/acs-projects";

/** The `acs_projects` table, in memory. */
const rows = new Map<string, AcsProjectRow>();
function row(projectId: string): AcsProjectRow {
  const found = rows.get(projectId);
  if (!found) throw new Error(`no row ${projectId}`);
  return found;
}
vi.mock("@/lib/db/acs-projects", () => ({
  getAcsProject: async (id: string) => (rows.has(id) ? structuredClone(rows.get(id)) : null),
  insertPreparingProject: async ({ projectId, billingAccount }: { projectId: string; billingAccount: string }) => {
    rows.set(projectId, {
      project_id: projectId,
      project_number: null,
      connection_id: null,
      status: "preparing",
      billing_account: billingAccount,
      search_quota_requested: null,
      search_quota_granted: null,
      setup_steps: {},
      last_error: null,
      usage: {},
      usage_checked_at: null,
      created_at: "",
      ready_at: null,
      assigned_at: null,
      serving_since: null,
      released_at: null,
      updated_at: "",
    });
  },
  recordSetupStep: async (id: string, step: string, columns: Record<string, unknown> = {}) => {
    const current = row(id);
    const { failures: _failures, ...steps } = current.setup_steps;
    void _failures;
    rows.set(id, { ...current, ...columns, setup_steps: { ...steps, [step]: "now" }, last_error: null });
  },
  recordStepFailure: async (id: string, step: string, reason: string) => {
    const current = row(id);
    const failures = Number(current.setup_steps.failures ?? 0) + 1;
    rows.set(id, { ...current, setup_steps: { ...current.setup_steps, failures: String(failures) }, last_error: `${step}: ${reason}` });
    return failures;
  },
  markProjectFailed: async (id: string, reason: string) => {
    rows.set(id, { ...row(id), status: "failed", last_error: reason });
  },
  markProjectReady: async (id: string) => {
    rows.set(id, { ...row(id), status: "ready" });
  },
  deleteUnusedProjectRow: async (id: string) => {
    rows.delete(id);
  },
}));

vi.mock("./auth", () => ({ getAcsAccessToken: async () => "runtime-token" }));
const ensureAcsCatalogAttributes = vi.fn<(config?: { projectId: string }) => Promise<unknown[]>>(async () => []);
vi.mock("./attributes-config", () => ({
  ensureAcsCatalogAttributes: (config?: { projectId: string }) => ensureAcsCatalogAttributes(config),
}));
vi.mock("google-auth-library", () => ({
  GoogleAuth: class {
    async getClient() {
      return { getAccessToken: async () => ({ token: "provisioner-token" }) };
    }
  },
}));

import {
  AcsLimitError,
  advanceStoreProject,
  newProjectId,
  resetProvisionerForTests,
  startStoreProject,
  wipeStoreProject,
} from "./provision";

/** Google, simulated: the first matching route answers. Every call is logged as "METHOD what". */
type Route = { method: string; pattern: RegExp; answer: (body: unknown) => { status?: number; body?: unknown } };
let routes: Route[] = [];
const calls: string[] = [];

function json(status: number, body: unknown): Response {
  return new Response(body === undefined ? "" : JSON.stringify(body), { status });
}

function googleAsUsual(): Route[] {
  return [
    { method: "POST", pattern: /cloudresourcemanager\.googleapis\.com\/v3\/projects$/, answer: () => ({ body: { name: "operations/cp.1", done: true, response: { name: "projects/123456" } } }) },
    { method: "PUT", pattern: /cloudbilling\.googleapis\.com\/v1\/projects\/[^/]+\/billingInfo$/, answer: () => ({ body: { billingEnabled: true } }) },
    { method: "POST", pattern: /serviceusage\.googleapis\.com\/v1\/projects\/[^/]+\/services:batchEnable$/, answer: () => ({ body: { name: "operations/acat.1", done: true } }) },
    { method: "POST", pattern: /retailProject:acceptTerms$/, answer: () => ({ body: {} }) },
    { method: "GET", pattern: /v2alpha\/projects\/[^/]+\/retailProject$/, answer: () => ({ body: { enrolledSolutions: ["SOLUTION_TYPE_RECOMMENDATION"] } }) },
    { method: "POST", pattern: /:enrollSolution$/, answer: () => ({ body: { name: "op", done: true } }) },
    { method: "POST", pattern: /cloudquotas\.googleapis\.com\/v1\/projects\/[^/]+\/locations\/global\/quotaPreferences/, answer: () => ({ body: {} }) },
    { method: "POST", pattern: /\/products:import$/, answer: () => ({ body: { name: "op", done: true } }) },
    {
      method: "POST",
      pattern: /:search$/,
      answer: () => ({ body: { results: [{ id: "persona-readiness-check", product: { title: "Persona readiness check" } }] } }),
    },
    { method: "DELETE", pattern: /\/products\/persona-readiness-check$/, answer: () => ({ body: {} }) },
  ];
}

function describeCall(method: string, url: string): string {
  if (url.includes("cloudresourcemanager")) return `${method} create`;
  if (url.includes("cloudbilling")) return `${method} billing`;
  if (url.includes("serviceusage")) return `${method} services`;
  if (url.includes("acceptTerms")) return `${method} terms`;
  if (url.includes("enrollSolution")) return `${method} enroll`;
  if (url.includes("retailProject")) return `${method} solutions`;
  if (url.includes("cloudquotas")) return `${method} quota`;
  if (url.includes(":import")) return `${method} canary-in`;
  if (url.includes(":search")) return `${method} search`;
  if (url.includes("/products/")) return `${method} canary-out`;
  return `${method} ${url}`;
}

const saved = { ...process.env };

beforeEach(() => {
  rows.clear();
  calls.length = 0;
  routes = googleAsUsual();
  ensureAcsCatalogAttributes.mockClear();
  resetProvisionerForTests();
  process.env.ACS_PROVISIONER_CLIENT_EMAIL = "persona-provisioner@control.iam.gserviceaccount.com";
  process.env.ACS_PROVISIONER_PRIVATE_KEY = "key";
  process.env.ACS_STORES_FOLDER_ID = "154914583340";
  process.env.ACS_BILLING_ACCOUNT_ID = "AAAAAA-BBBBBB-CCCCCC";
  process.env.ACS_CLIENT_EMAIL = "persona-runtime@control.iam.gserviceaccount.com";
  process.env.ACS_QUOTA_CONTACT_EMAIL = "owner@example.com";
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init: RequestInit) => {
      const method = init.method ?? "GET";
      calls.push(describeCall(method, url));
      const route = routes.find((candidate) => candidate.method === method && candidate.pattern.test(url));
      if (!route) throw new Error(`unexpected call ${method} ${url}`);
      const body = init.body ? JSON.parse(String(init.body)) : undefined;
      const { status = 200, body: answer } = route.answer(body);
      return json(status, answer);
    }),
  );
});

afterEach(() => {
  process.env = { ...saved };
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

/** Runs one preparation pass with every wait in it skipped. A refusal is caught as it happens and thrown
 *  again here, so it is never left unhandled while the waits run. */
async function advance(projectId: string) {
  vi.useFakeTimers();
  const outcome = advanceStoreProject(projectId).then(
    (value) => ({ value }),
    (error: unknown) => ({ error }),
  );
  await vi.runAllTimersAsync();
  const settled = await outcome;
  vi.useRealTimers();
  if ("error" in settled) throw settled.error;
  return settled.value;
}

describe("store project preparation", () => {
  it("names projects with the prefix and ten lowercase letters and digits", () => {
    expect(newProjectId("ps-")).toMatch(/^ps-[a-z0-9]{10}$/);
  });

  it("takes a new project from creation to ready, every step in order, and leaves no readiness product behind", async () => {
    const id = await startStoreProject();
    const result = await advance(id);

    expect(result).toEqual({ projectId: id, status: "ready" });
    expect(calls).toEqual([
      "POST create",
      "PUT billing",
      "POST services",
      "POST terms",
      "GET solutions",
      "POST enroll",
      "POST quota",
      "POST canary-in",
      "POST search",
      "POST search",
      "POST search",
      "POST search",
      "POST search",
      "DELETE canary-out",
    ]);
    expect(ensureAcsCatalogAttributes).toHaveBeenCalledWith(expect.objectContaining({ projectId: id }));
    expect(row(id)).toMatchObject({ status: "ready", project_number: "123456", search_quota_requested: 1_000 });
  });

  it("creates the project in the stores' folder, links it to the stores' billing account, and switches on search and Monitoring", async () => {
    const bodies: Record<string, unknown> = {};
    routes = routes.map((route) => ({
      ...route,
      answer: (body: unknown) => {
        bodies[route.pattern.source] = body;
        return route.answer(body);
      },
    }));
    const id = await startStoreProject();
    await advance(id);

    const create = Object.entries(bodies).find(([source]) => source.includes("cloudresourcemanager"))?.[1];
    const billing = Object.entries(bodies).find(([source]) => source.includes("cloudbilling"))?.[1];
    const services = Object.entries(bodies).find(([source]) => source.includes("batchEnable"))?.[1];
    expect(create).toEqual({ projectId: id, displayName: "Persona store", parent: "folders/154914583340" });
    expect(billing).toEqual({ billingAccountName: "billingAccounts/AAAAAA-BBBBBB-CCCCCC" });
    expect(services).toEqual({ serviceIds: ["retail.googleapis.com", "monitoring.googleapis.com"] });
  });

  it("stops at a full billing account and says so, for a person to raise", async () => {
    routes.unshift({
      method: "PUT",
      pattern: /billingInfo$/,
      answer: () => ({ status: 400, body: { error: { message: "Precondition check failed.", details: [{ description: "Cloud billing quota exceeded" }] } } }),
    });
    const id = await startStoreProject();

    await expect(advance(id)).rejects.toBeInstanceOf(AcsLimitError);
    expect(row(id).status).toBe("failed");
    expect(row(id).last_error).toMatch(/^billing-projects:/);
  });

  it("stops at a full organization and says so", async () => {
    routes.unshift({
      method: "POST",
      pattern: /cloudresourcemanager\.googleapis\.com\/v3\/projects$/,
      answer: () => ({ status: 400, body: { error: { message: "You have exceeded your allotted project quota." } } }),
    });
    const id = await startStoreProject();

    await expect(advance(id)).rejects.toMatchObject({ limit: "organization-projects" });
    expect(row(id).status).toBe("failed");
  });

  it("waits for a catalog that has not settled, then carries on from there without redoing anything", async () => {
    let settled = false;
    routes.unshift({
      method: "POST",
      pattern: /:search$/,
      answer: () =>
        settled
          ? { body: { results: [{ product: { title: "Persona readiness check" } }] } }
          : { status: 400, body: { error: { message: 'Unsupported field "attributes.merchant_id"' } } },
    });
    const id = await startStoreProject();

    expect(await advance(id)).toMatchObject({ status: "preparing", step: "settled" });
    expect(row(id).status).toBe("preparing");

    settled = true;
    calls.length = 0;
    expect(await advance(id)).toMatchObject({ status: "ready" });
    expect(calls).toEqual(["POST search", "POST search", "POST search", "POST search", "POST search", "DELETE canary-out"]);
  });

  it("stores the readiness product again when it comes back without its details, then settles", async () => {
    let restored = false;
    routes.unshift(
      {
        method: "POST",
        pattern: /:search$/,
        answer: () => ({
          body: { results: [{ id: "persona-readiness-check", product: restored ? { title: "Persona readiness check" } : { name: "x" } }] },
        }),
      },
      { method: "POST", pattern: /\/products:import$/, answer: () => ((restored = calls.filter((c) => c === "POST canary-in").length > 1), { body: { name: "op", done: true } }) },
    );
    const id = await startStoreProject();

    expect(await advance(id)).toMatchObject({ status: "preparing", step: "settled", detail: expect.stringMatching(/stored again/) });
    expect(calls.filter((call) => call === "POST canary-in")).toHaveLength(2);

    calls.length = 0;
    expect(await advance(id)).toMatchObject({ status: "ready" });
    expect(calls).toEqual(["POST search", "POST search", "POST search", "POST search", "POST search", "DELETE canary-out"]);
  });

  it("tries switching search on again while Google has not yet seen the accepted terms", async () => {
    let refusals = 2;
    routes.unshift({
      method: "POST",
      pattern: /:enrollSolution$/,
      answer: () =>
        refusals-- > 0
          ? { status: 400, body: { error: { message: "it hasn't accepted Retail data use terms" } } }
          : { body: { done: true } },
    });
    const id = await startStoreProject();

    expect(await advance(id)).toMatchObject({ status: "ready" });
    expect(calls.filter((call) => call === "POST enroll")).toHaveLength(3);
  });

  it("tries accepting the terms again while Google is still handing the new project's rights over", async () => {
    let refusals = 2;
    routes.unshift({
      method: "POST",
      pattern: /acceptTerms$/,
      answer: () =>
        refusals-- > 0
          ? { status: 403, body: { error: { message: "Caller does not have required permission to use project ps-x." } } }
          : { body: {} },
    });
    const id = await startStoreProject();

    expect(await advance(id)).toMatchObject({ status: "ready" });
    expect(calls.filter((call) => call === "POST terms")).toHaveLength(3);
  });

  it("drops the row of a project whose id belongs to someone else", async () => {
    routes.unshift(
      { method: "POST", pattern: /cloudresourcemanager\.googleapis\.com\/v3\/projects$/, answer: () => ({ status: 409, body: {} }) },
      { method: "GET", pattern: /cloudresourcemanager\.googleapis\.com\/v3\/projects\/[^/]+$/, answer: () => ({ status: 403, body: {} }) },
    );
    const id = await startStoreProject();

    expect(await advance(id)).toMatchObject({ status: "failed", step: "created" });
    expect(rows.has(id)).toBe(false);
  });

  it("gives a project up as failed after a step keeps failing", async () => {
    routes.unshift({ method: "POST", pattern: /acceptTerms$/, answer: () => ({ status: 500, body: { error: { message: "boom" } } }) });
    const id = await startStoreProject();

    for (let run = 1; run < 8; run++) expect(await advance(id)).toMatchObject({ status: "preparing", step: "terms" });
    expect(await advance(id)).toMatchObject({ status: "failed", step: "terms" });
    expect(row(id).status).toBe("failed");
  });

  it("empties a project whose store left, products and shopper events, and puts it back in stock", async () => {
    const bodies: Record<string, unknown> = {};
    routes.unshift(
      { method: "POST", pattern: /\/products:purge$/, answer: (body) => ((bodies.products = body), { body: { name: "op", done: true } }) },
      { method: "POST", pattern: /\/userEvents:purge$/, answer: (body) => ((bodies.events = body), { body: { name: "op2", done: false } }) },
    );
    const id = await startStoreProject();
    rows.set(id, { ...row(id), status: "wiping", setup_steps: { settled: "now" } });

    await wipeStoreProject(id);

    expect(bodies.products).toEqual({ filter: "*", force: true });
    expect(bodies.events).toMatchObject({ force: true, filter: expect.stringMatching(/^eventTime > "2000-01-01T00:00:00Z" eventTime < "/) });
    expect(row(id).status).toBe("ready");
  });

  it("leaves a project that is not being wiped alone", async () => {
    const id = await startStoreProject();
    await wipeStoreProject(id);
    expect(calls).toEqual([]);
    expect(row(id).status).toBe("preparing");
  });

  it("skips asking for a higher search limit when no contact address is set", async () => {
    delete process.env.ACS_QUOTA_CONTACT_EMAIL;
    delete process.env.ADMIN_EMAIL;
    const id = await startStoreProject();

    expect(await advance(id)).toMatchObject({ status: "ready" });
    expect(calls).not.toContain("POST quota");
    expect(row(id).search_quota_requested).toBeNull();
  });
});
