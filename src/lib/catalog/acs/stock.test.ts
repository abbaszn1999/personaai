import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { AcsProjectRow } from "@/lib/db/acs-projects";

let rows: AcsProjectRow[] = [];
const updateProjectUsage = vi.fn<(id: string, usage: Record<string, unknown>) => Promise<void>>(async () => undefined);
const retryFailedProject = vi.fn(async (id: string) => {
  rows = rows.map((row) => (row.project_id === id ? { ...row, status: "preparing" } : row));
  return true;
});
const recordProjectError = vi.fn<(id: string, reason: string) => Promise<void>>(async () => undefined);
let waitingStores: string[] = [];
const claimProjectForNewStore = vi.fn(async (connectionId: string) => {
  const ready = rows.find((row) => row.status === "ready");
  if (!ready) return null;
  rows = rows.map((row) => (row === ready ? { ...row, status: "serving", connection_id: connectionId } : row));
  return ready.project_id;
});
vi.mock("./store-projects", () => ({ claimProjectForNewStore: (id: string) => claimProjectForNewStore(id) }));
vi.mock("@/lib/db/acs-projects", () => ({
  listNewStoresWithoutProject: async () => waitingStores,
  listAcsProjects: async () => rows.map((row) => ({ ...row })),
  updateProjectUsage: (id: string, usage: Record<string, unknown>) => updateProjectUsage(id, usage),
  retryFailedProject: (id: string) => retryFailedProject(id),
  recordProjectError: (id: string, reason: string) => recordProjectError(id, reason),
}));
vi.mock("@/lib/supabase/server", () => ({
  db: { from: () => ({ update: () => ({ eq: async () => ({ error: null }) }) }) },
}));

const sendAcsAlert = vi.fn<(...args: unknown[]) => Promise<boolean>>(async () => true);
vi.mock("./alerts", () => ({ sendAcsAlert: (...args: unknown[]) => sendAcsAlert(...args) }));

const readSearchLimit = vi.fn<(id: string) => Promise<number | null>>(async () => 1_000);
const readBusiestSearchMinute = vi.fn<(id: string) => Promise<number | null>>(async () => 10);
const requestSearchLimit = vi.fn<(id: string, perMinute: number) => Promise<boolean>>(async () => true);
vi.mock("./limits", () => ({
  readSearchLimit: (id: string) => readSearchLimit(id),
  readBusiestSearchMinute: (id: string) => readBusiestSearchMinute(id),
  requestSearchLimit: (id: string, perMinute: number) => requestSearchLimit(id, perMinute),
}));

const { FakeLimitError } = vi.hoisted(() => {
  class FakeLimitError extends Error {
    constructor(public readonly limit: "billing-projects" | "organization-projects") {
      super(limit);
    }
  }
  return { FakeLimitError };
});
let nextId = 0;
const advanceStoreProject = vi.fn(async (id: string) => {
  rows = rows.map((row) => (row.project_id === id ? { ...row, status: "ready" } : row));
  return { projectId: id, status: "ready" };
});
const startStoreProject = vi.fn(async () => {
  const id = `ps-new-${++nextId}`;
  rows.push(project(id, "preparing"));
  return id;
});
const wipeStoreProject = vi.fn(async (id: string) => {
  rows = rows.map((row) => (row.project_id === id ? { ...row, status: "ready", connection_id: null } : row));
});
vi.mock("./provision", () => ({
  AcsLimitError: FakeLimitError,
  advanceStoreProject: (id: string) => advanceStoreProject(id),
  startStoreProject: () => startStoreProject(),
  wipeStoreProject: (id: string) => wipeStoreProject(id),
}));

import { runAcsStock } from "./stock";

function project(id: string, status: AcsProjectRow["status"], extra: Partial<AcsProjectRow> = {}): AcsProjectRow {
  return {
    project_id: id,
    project_number: null,
    connection_id: status === "serving" || status === "filling" ? "11111111-1111-1111-1111-111111111111" : null,
    status,
    billing_account: "B",
    search_quota_requested: null,
    search_quota_granted: null,
    setup_steps: {},
    last_error: null,
    usage: {},
    usage_checked_at: null,
    created_at: "2026-12-23T00:00:00Z",
    ready_at: null,
    assigned_at: null,
    serving_since: null,
    released_at: null,
    updated_at: new Date().toISOString(),
    ...extra,
  };
}

const saved = { ...process.env };

beforeEach(() => {
  rows = [];
  waitingStores = [];
  nextId = 0;
  vi.clearAllMocks();
  process.env.ACS_STORES_FOLDER_ID = "123";
  process.env.ACS_PROVISIONER_CLIENT_EMAIL = "p@control.iam.gserviceaccount.com";
  process.env.ACS_PROVISIONER_PRIVATE_KEY = "key";
  process.env.ACS_BILLING_ACCOUNT_ID = "B";
  process.env.ACS_RESERVE_SIZE = "1";
});

afterEach(() => {
  process.env = { ...saved };
});

describe("the stock keeper", () => {
  it("does nothing until store projects and the provisioner are set up", async () => {
    delete process.env.ACS_PROVISIONER_PRIVATE_KEY;
    await expect(runAcsStock()).resolves.toBeNull();
    expect(startStoreProject).not.toHaveBeenCalled();
  });

  it("empties a project whose store left and counts it back in stock, without starting another", async () => {
    rows = [project("ps-left", "wiping")];
    const report = await runAcsStock();
    expect(wipeStoreProject).toHaveBeenCalledWith("ps-left");
    expect(startStoreProject).not.toHaveBeenCalled();
    expect(report).toMatchObject({ wiped: 1, ready: 1, started: 0 });
  });

  it("hands a new store waiting since the stock was empty the next ready project, then tops the stock up again", async () => {
    rows = [project("ps-ready", "ready")];
    waitingStores = ["22222222-2222-2222-2222-222222222222"];

    const report = await runAcsStock();

    expect(claimProjectForNewStore).toHaveBeenCalledWith("22222222-2222-2222-2222-222222222222");
    expect(rows.find((row) => row.project_id === "ps-ready")?.status).toBe("serving");
    expect(report).toMatchObject({ assigned: 1, started: 1, ready: 1 });
  });

  it("tops the stock up to its target, at most two new projects in one run", async () => {
    process.env.ACS_RESERVE_SIZE = "5";
    const report = await runAcsStock();
    expect(startStoreProject).toHaveBeenCalledTimes(2);
    expect(report).toMatchObject({ started: 2, ready: 2 });
  });

  it("carries on preparing a project left half way, before starting any new one", async () => {
    rows = [project("ps-half", "preparing")];
    const report = await runAcsStock();
    expect(advanceStoreProject).toHaveBeenCalledWith("ps-half");
    expect(startStoreProject).not.toHaveBeenCalled();
    expect(report).toMatchObject({ advanced: 1, ready: 1 });
  });

  it("stops starting projects and emails the admin when Google's billing limit is reached", async () => {
    process.env.ACS_RESERVE_SIZE = "3";
    advanceStoreProject.mockImplementationOnce(async (id: string) => {
      rows = rows.map((row) => (row.project_id === id ? { ...row, status: "failed", last_error: "billing-projects: full" } : row));
      throw new FakeLimitError("billing-projects");
    });
    const report = await runAcsStock();
    expect(startStoreProject).toHaveBeenCalledTimes(1);
    expect(report?.limit).toBe("billing-projects");
    expect(sendAcsAlert).toHaveBeenCalledWith("billing-projects", "B", expect.stringContaining("payment account is full"), expect.any(Array));
  });

  it("keeps a recent limit refusal standing, and tries an old one again rather than starting a new project", async () => {
    rows = [project("ps-stopped", "failed", { last_error: "billing-projects: full", updated_at: new Date().toISOString() })];
    let report = await runAcsStock();
    expect(retryFailedProject).not.toHaveBeenCalled();
    expect(startStoreProject).not.toHaveBeenCalled();
    expect(report?.limit).toBe("billing-projects");

    rows = [project("ps-stopped", "failed", { last_error: "billing-projects: full", updated_at: "2026-12-22T00:00:00Z" })];
    report = await runAcsStock();
    expect(retryFailedProject).toHaveBeenCalledWith("ps-stopped");
    expect(advanceStoreProject).toHaveBeenCalledWith("ps-stopped");
    expect(startStoreProject).not.toHaveBeenCalled();
    expect(report?.limit).toBeNull();
  });

  it("sends a search-limit request recorded from the admin panel, then clears it", async () => {
    rows = [project("ps-asked", "serving", { usage: { pendingLimitRequest: 3_000 }, usage_checked_at: new Date().toISOString() })];

    await runAcsStock();

    expect(requestSearchLimit).toHaveBeenCalledWith("ps-asked", 3_000);
    const recorded = updateProjectUsage.mock.calls.find(([id]) => id === "ps-asked")?.[1] ?? {};
    expect(recorded).not.toHaveProperty("pendingLimitRequest");
    expect(recorded).toHaveProperty("lastIncreaseAskedAt");
  });

  it("records a live store's search limit and busiest minute, and asks for more when it is near", async () => {
    rows = [project("ps-ready", "ready"), project("ps-busy", "serving"), project("ps-quiet", "serving", { usage_checked_at: new Date().toISOString() })];
    readBusiestSearchMinute.mockResolvedValueOnce(800);

    const report = await runAcsStock();

    expect(report?.watched).toBe(1);
    expect(readSearchLimit).toHaveBeenCalledWith("ps-busy");
    expect(requestSearchLimit).toHaveBeenCalledWith("ps-busy", 2_000);
    expect(updateProjectUsage).toHaveBeenCalledWith("ps-busy", expect.objectContaining({ searchLimitPerMinute: 1_000, busiestSearchMinute24h: 800 }));
    expect(sendAcsAlert).toHaveBeenCalledWith("search-limit", "ps-busy", expect.any(String), expect.any(Array));
  });
});
