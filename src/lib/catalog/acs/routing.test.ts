import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const getStoreProject = vi.fn();
vi.mock("@/lib/db/acs-projects", () => ({ getStoreProject: (...args: unknown[]) => getStoreProject(...args) }));

import { acsReadConfig, acsWalkConfig, acsWriteConfigs, awaitingOwnProject, forgetAcsRoutes } from "./routing";

const STORE = "11111111-1111-1111-1111-111111111111";
const saved = { project: process.env.ACS_PROJECT_ID, folder: process.env.ACS_STORES_FOLDER_ID };

function projects(configs: Array<{ projectId: string }>): string[] {
  return configs.map((config) => config.projectId);
}

describe("acs routing", () => {
  beforeEach(() => {
    process.env.ACS_PROJECT_ID = "shared-project";
    process.env.ACS_STORES_FOLDER_ID = "123";
    getStoreProject.mockReset();
    forgetAcsRoutes();
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
  });

  afterEach(() => {
    if (saved.project) process.env.ACS_PROJECT_ID = saved.project;
    else delete process.env.ACS_PROJECT_ID;
    if (saved.folder) process.env.ACS_STORES_FOLDER_ID = saved.folder;
    else delete process.env.ACS_STORES_FOLDER_ID;
    vi.restoreAllMocks();
  });

  it("uses only the shared project, without reading the table, until store projects are switched on", async () => {
    delete process.env.ACS_STORES_FOLDER_ID;
    expect((await acsReadConfig(STORE)).projectId).toBe("shared-project");
    expect(projects(await acsWriteConfigs(STORE))).toEqual(["shared-project"]);
    await expect(acsWalkConfig(STORE)).resolves.toBeUndefined();
    expect(getStoreProject).not.toHaveBeenCalled();
  });

  it("keeps a store with no project of its own on the shared project", async () => {
    getStoreProject.mockResolvedValue(null);
    expect((await acsReadConfig(STORE)).projectId).toBe("shared-project");
    expect(projects(await acsWriteConfigs(STORE))).toEqual(["shared-project"]);
  });

  it("reads a filling store from the shared project and writes to both", async () => {
    getStoreProject.mockResolvedValue({ projectId: "ps-own", status: "filling" });
    expect((await acsReadConfig(STORE)).projectId).toBe("shared-project");
    expect(projects(await acsWriteConfigs(STORE))).toEqual(["shared-project", "ps-own"]);
  });

  it("uses only its own project once the store is serving", async () => {
    getStoreProject.mockResolvedValue({ projectId: "ps-own", status: "serving" });
    expect((await acsReadConfig(STORE)).projectId).toBe("ps-own");
    expect(projects(await acsWriteConfigs(STORE))).toEqual(["ps-own"]);
    expect((await acsWalkConfig(STORE))?.projectId).toBe("ps-own");
  });

  it("uses a filling store's own project for everything once the shared one is retired", async () => {
    delete process.env.ACS_PROJECT_ID;
    getStoreProject.mockResolvedValue({ projectId: "ps-own", status: "filling" });
    expect((await acsReadConfig(STORE)).projectId).toBe("ps-own");
    expect(projects(await acsWriteConfigs(STORE))).toEqual(["ps-own"]);
  });

  it("remembers a store's project for a minute, then reads it again", async () => {
    vi.useFakeTimers();
    getStoreProject.mockResolvedValueOnce(null).mockResolvedValueOnce({ projectId: "ps-own", status: "serving" });
    expect((await acsReadConfig(STORE)).projectId).toBe("shared-project");
    expect((await acsReadConfig(STORE)).projectId).toBe("shared-project");
    expect(getStoreProject).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(60_001);
    expect((await acsReadConfig(STORE)).projectId).toBe("ps-own");
    vi.useRealTimers();
  });

  it("keeps the last known project when the table cannot be read", async () => {
    vi.useFakeTimers();
    getStoreProject
      .mockResolvedValueOnce({ projectId: "ps-own", status: "serving" })
      .mockRejectedValueOnce(new Error("database down"));
    expect((await acsReadConfig(STORE)).projectId).toBe("ps-own");
    vi.advanceTimersByTime(60_001);
    expect(projects(await acsWriteConfigs(STORE))).toEqual(["ps-own"]);
    vi.useRealTimers();
  });

  it("searches the shared project when the table cannot be read and nothing is known, but never guesses a write", async () => {
    getStoreProject.mockRejectedValue(new Error("database down"));
    expect((await acsReadConfig(STORE)).projectId).toBe("shared-project");
    await expect(acsWriteConfigs(STORE)).rejects.toThrow("database down");
  });

  it("refuses a store with no project when there is no shared one either", async () => {
    delete process.env.ACS_PROJECT_ID;
    getStoreProject.mockResolvedValue(null);
    await expect(acsReadConfig(STORE)).rejects.toThrow(/no Google search project/);
    await expect(acsWriteConfigs(STORE)).rejects.toThrow(/no Google search project/);
  });

  it("refuses a malformed store id before reading anything", async () => {
    await expect(acsReadConfig("not-a-store")).rejects.toThrow(/malformed connection id/);
    expect(getStoreProject).not.toHaveBeenCalled();
  });

  describe("a store waiting for its own project", () => {
    it("waits on the live site, with no shared project and no project of its own", async () => {
      delete process.env.ACS_PROJECT_ID;
      getStoreProject.mockResolvedValue(null);
      await expect(awaitingOwnProject(STORE)).resolves.toBe(true);
    });

    it("stops waiting once it has a project, whatever its status", async () => {
      delete process.env.ACS_PROJECT_ID;
      getStoreProject.mockResolvedValue({ projectId: "ps-own", status: "serving" });
      await expect(awaitingOwnProject(STORE)).resolves.toBe(false);
    });

    it("never waits where a shared project still answers, or store projects are off, and reads nothing then", async () => {
      await expect(awaitingOwnProject(STORE)).resolves.toBe(false);
      delete process.env.ACS_STORES_FOLDER_ID;
      delete process.env.ACS_PROJECT_ID;
      await expect(awaitingOwnProject(STORE)).resolves.toBe(false);
      expect(getStoreProject).not.toHaveBeenCalled();
    });

    it("is answered from the same minute-long memory as the routes", async () => {
      delete process.env.ACS_PROJECT_ID;
      getStoreProject.mockResolvedValue(null);
      await awaitingOwnProject(STORE);
      await awaitingOwnProject(STORE);
      await expect(acsWriteConfigs(STORE)).rejects.toThrow(/no Google search project/);
      expect(getStoreProject).toHaveBeenCalledTimes(1);
    });
  });
});
