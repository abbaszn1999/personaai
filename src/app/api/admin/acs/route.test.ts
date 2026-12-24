import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const admin = vi.hoisted(() => ({ current: { email: "admin@example.com" } as { email: string } | null }));
vi.mock("@/modules/auth/lib/admin-session", () => ({ getCurrentAdmin: async () => admin.current }));
const writeAuditLog = vi.fn(async () => undefined);
vi.mock("@/lib/db/admin", () => ({ writeAuditLog: (...args: unknown[]) => writeAuditLog(...(args as [])) }));

const db = vi.hoisted(() => ({
  assignStoreProject: vi.fn(),
  getAcsProject: vi.fn(),
  getStoreProject: vi.fn(),
  retryFailedProject: vi.fn(),
  setStoreProjectFilling: vi.fn(),
  setStoreProjectServing: vi.fn(),
  getStoreConnectionById: vi.fn(),
  updateCatalogSyncState: vi.fn(),
  retryScheduledJobIn: vi.fn(),
  requestSearchLimitLater: vi.fn(),
}));
vi.mock("@/lib/db/acs-projects", () => ({
  assignStoreProject: db.assignStoreProject,
  getAcsProject: db.getAcsProject,
  getStoreProject: db.getStoreProject,
  requestSearchLimitLater: db.requestSearchLimitLater,
  retryFailedProject: db.retryFailedProject,
  setStoreProjectFilling: db.setStoreProjectFilling,
  setStoreProjectServing: db.setStoreProjectServing,
}));
vi.mock("@/lib/db/store-connections", () => ({
  getStoreConnectionById: db.getStoreConnectionById,
  updateCatalogSyncState: db.updateCatalogSyncState,
}));
vi.mock("@/lib/db/scheduled-jobs", () => ({ retryScheduledJobIn: db.retryScheduledJobIn }));
vi.mock("@/lib/catalog/acs/attributes-config", () => ({ ensureAcsCatalogAttributes: vi.fn(async () => [1, 2]) }));
vi.mock("@/lib/catalog/acs/auth", () => ({ getAcsAccessToken: async () => "t" }));
const after = vi.hoisted(() => ({ requestMirrorRecheck: vi.fn(async () => undefined), markPathConfigStale: vi.fn(async () => undefined) }));
vi.mock("@/lib/catalog/acs/mirror", () => ({ requestMirrorRecheck: after.requestMirrorRecheck }));
vi.mock("@/lib/catalog/path-config/rebuild", () => ({ markPathConfigStale: after.markPathConfigStale }));

import { POST } from "./route";

const STORE = "11111111-1111-1111-1111-111111111111";
const saved = { folder: process.env.ACS_STORES_FOLDER_ID, shared: process.env.ACS_PROJECT_ID };

function post(body: Record<string, unknown>): Promise<Response> {
  return POST(new Request("http://test/api/admin/acs", { method: "POST", body: JSON.stringify(body) }));
}

beforeEach(() => {
  admin.current = { email: "admin@example.com" };
  process.env.ACS_STORES_FOLDER_ID = "123";
  process.env.ACS_PROJECT_ID = "shared-project";
  for (const fn of Object.values(db)) fn.mockReset();
  for (const fn of Object.values(after)) fn.mockClear();
  writeAuditLog.mockClear();
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});

afterEach(() => {
  if (saved.folder === undefined) delete process.env.ACS_STORES_FOLDER_ID;
  else process.env.ACS_STORES_FOLDER_ID = saved.folder;
  if (saved.shared === undefined) delete process.env.ACS_PROJECT_ID;
  else process.env.ACS_PROJECT_ID = saved.shared;
  vi.restoreAllMocks();
});

describe("admin actions on store projects", () => {
  it("refuses anyone but an admin", async () => {
    admin.current = null;
    expect((await post({ action: "prepare-now" })).status).toBe(401);
  });

  it("refuses while store projects are off", async () => {
    delete process.env.ACS_STORES_FOLDER_ID;
    expect((await post({ action: "prepare-now" })).status).toBe(409);
  });

  it("starts moving a live store: takes a ready project and asks for a full publish, audited", async () => {
    db.getStoreConnectionById.mockResolvedValue({ id: STORE });
    db.getStoreProject.mockResolvedValue(null);
    db.assignStoreProject.mockResolvedValue("ps-new");

    const res = await post({ action: "start-move", connectionId: STORE });

    expect(res.status).toBe(200);
    expect(db.assignStoreProject).toHaveBeenCalledWith(STORE);
    expect(db.updateCatalogSyncState).toHaveBeenCalledWith(STORE, { status: "pending" });
    expect(writeAuditLog).toHaveBeenCalledWith(expect.objectContaining({ action: "acs_start-move" }));
  });

  it("says so when the stock is empty, and changes nothing", async () => {
    db.getStoreConnectionById.mockResolvedValue({ id: STORE });
    db.getStoreProject.mockResolvedValue(null);
    db.assignStoreProject.mockResolvedValue(null);

    const res = await post({ action: "start-move", connectionId: STORE });

    expect(res.status).toBe(409);
    expect(((await res.json()) as { error: string }).error).toMatch(/No ready project/);
    expect(db.updateCatalogSyncState).not.toHaveBeenCalled();
  });

  it("switches a filling store to its own project, and back", async () => {
    db.setStoreProjectServing.mockResolvedValue(true);
    db.setStoreProjectFilling.mockResolvedValue(true);
    expect((await post({ action: "switch", connectionId: STORE })).status).toBe(200);
    expect((await post({ action: "switch-back", connectionId: STORE })).status).toBe(200);
    expect(db.setStoreProjectServing).toHaveBeenCalledWith(STORE);
    expect(db.setStoreProjectFilling).toHaveBeenCalledWith(STORE);
    // Each way, the store's catalog copy and chat summary are rebuilt from the project it reads now.
    expect(after.requestMirrorRecheck.mock.calls).toEqual([[STORE], [STORE]]);
    expect(after.markPathConfigStale.mock.calls).toEqual([[STORE], [STORE]]);
  });

  it("rebuilds nothing when there was nothing to switch", async () => {
    db.setStoreProjectServing.mockResolvedValue(false);
    expect((await post({ action: "switch", connectionId: STORE })).status).toBe(409);
    expect(after.requestMirrorRecheck).not.toHaveBeenCalled();
    expect(after.markPathConfigStale).not.toHaveBeenCalled();
  });

  it("will not switch back once the shared project is retired", async () => {
    delete process.env.ACS_PROJECT_ID;
    expect((await post({ action: "switch-back", connectionId: STORE })).status).toBe(409);
    expect(db.setStoreProjectFilling).not.toHaveBeenCalled();
  });

  it("starts no move once the shared project is retired: stores take their project from stock", async () => {
    delete process.env.ACS_PROJECT_ID;
    const res = await post({ action: "start-move", connectionId: STORE });
    expect(res.status).toBe(409);
    expect(((await res.json()) as { error: string }).error).toMatch(/no shared project to move from/);
    expect(db.assignStoreProject).not.toHaveBeenCalled();
    expect(db.updateCatalogSyncState).not.toHaveBeenCalled();
  });

  it("retries a failed project and has the stock keeper run straight away", async () => {
    db.retryFailedProject.mockResolvedValue(true);
    expect((await post({ action: "retry", projectId: "ps-x" })).status).toBe(200);
    expect(db.retryScheduledJobIn).toHaveBeenCalledWith("acs-stock", 600, 0);
  });

  it("checks the search limit asked for, and leaves the asking to the stock keeper", async () => {
    expect((await post({ action: "request-limit", projectId: "ps-x", perMinute: 10 })).status).toBe(400);
    db.requestSearchLimitLater.mockResolvedValue(true);
    expect((await post({ action: "request-limit", projectId: "ps-x", perMinute: 2000 })).status).toBe(200);
    expect(db.requestSearchLimitLater).toHaveBeenCalledWith("ps-x", 2000);
    expect(db.retryScheduledJobIn).toHaveBeenCalledWith("acs-stock", 600, 0);
  });
});
