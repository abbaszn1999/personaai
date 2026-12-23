import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const getStoreProject = vi.fn();
const assignStoreProject = vi.fn();
const setStoreProjectServing = vi.fn();
vi.mock("@/lib/db/acs-projects", () => ({
  getStoreProject: (...args: unknown[]) => getStoreProject(...args),
  assignStoreProject: (...args: unknown[]) => assignStoreProject(...args),
  setStoreProjectServing: (...args: unknown[]) => setStoreProjectServing(...args),
}));

import { claimProjectForNewStore, ownServingProject } from "./store-projects";

const STORE = "11111111-1111-1111-1111-111111111111";
const savedFolder = process.env.ACS_STORES_FOLDER_ID;
const savedSharedProject = process.env.ACS_PROJECT_ID;

describe("a store's own project", () => {
  beforeEach(() => {
    process.env.ACS_STORES_FOLDER_ID = "123";
    process.env.ACS_PROJECT_ID = "shared-project";
    getStoreProject.mockReset().mockResolvedValue(null);
    assignStoreProject.mockReset().mockResolvedValue("ps-new");
    setStoreProjectServing.mockReset().mockResolvedValue(true);
  });

  afterEach(() => {
    if (savedFolder === undefined) delete process.env.ACS_STORES_FOLDER_ID;
    else process.env.ACS_STORES_FOLDER_ID = savedFolder;
    if (savedSharedProject === undefined) delete process.env.ACS_PROJECT_ID;
    else process.env.ACS_PROJECT_ID = savedSharedProject;
  });

  it("hands a new store a ready project, serving straight away", async () => {
    await expect(claimProjectForNewStore(STORE, "idle")).resolves.toBe("ps-new");
    expect(assignStoreProject).toHaveBeenCalledWith(STORE);
    expect(setStoreProjectServing).toHaveBeenCalledWith(STORE);
  });

  it("never moves a store that already published: that is the planned move's job", async () => {
    await expect(claimProjectForNewStore(STORE, "ready")).resolves.toBeNull();
    expect(assignStoreProject).not.toHaveBeenCalled();
  });

  it("hands any store a project, whatever its catalog's state, once there is no shared project", async () => {
    const savedShared = process.env.ACS_PROJECT_ID;
    delete process.env.ACS_PROJECT_ID;
    await expect(claimProjectForNewStore(STORE, "indexing")).resolves.toBe("ps-new");
    if (savedShared !== undefined) process.env.ACS_PROJECT_ID = savedShared;
  });

  it("keeps the project a store already has", async () => {
    getStoreProject.mockResolvedValue({ projectId: "ps-had", status: "filling" });
    await expect(claimProjectForNewStore(STORE, "idle")).resolves.toBe("ps-had");
    expect(assignStoreProject).not.toHaveBeenCalled();
    expect(setStoreProjectServing).not.toHaveBeenCalled();
  });

  it("leaves a store waiting, on nothing, when the stock is empty", async () => {
    assignStoreProject.mockResolvedValue(null);
    await expect(claimProjectForNewStore(STORE, "idle")).resolves.toBeNull();
    expect(setStoreProjectServing).not.toHaveBeenCalled();
  });

  it("does nothing while store projects are off", async () => {
    delete process.env.ACS_STORES_FOLDER_ID;
    await expect(claimProjectForNewStore(STORE, "idle")).resolves.toBeNull();
    await expect(ownServingProject(STORE)).resolves.toBeNull();
    expect(getStoreProject).not.toHaveBeenCalled();
  });

  it("names a store's own project only once it serves there", async () => {
    getStoreProject.mockResolvedValueOnce({ projectId: "ps-own", status: "serving" }).mockResolvedValueOnce({ projectId: "ps-own", status: "filling" });
    await expect(ownServingProject(STORE)).resolves.toBe("ps-own");
    await expect(ownServingProject(STORE)).resolves.toBeNull();
  });
});
