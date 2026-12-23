import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { AcsConfig } from "./config";

/** Which project each catalog page was read from. */
const walkedProjects: string[] = [];
const listProducts = vi.fn(async (_token?: string, options?: { config?: AcsConfig }) => {
  walkedProjects.push(options?.config?.projectId ?? "(default)");
  return { products: [{ id: `${STORE_A}_p`, attributes: { merchant_id: { text: [STORE_A] } } }] };
});
vi.mock("./client", () => ({ listProducts: (...args: Parameters<typeof listProducts>) => listProducts(...args) }));
vi.mock("./mirror", () => ({
  createMirrorReconciler: vi.fn(() => ({ add: async () => true, finish: async () => true })),
}));
vi.mock("@/lib/cache/snapshot-store", () => ({
  loadSnapshot: vi.fn(async () => null),
  saveSnapshot: vi.fn(async () => undefined),
}));
const getStoreProject = vi.fn();
vi.mock("@/lib/db/acs-projects", () => ({ getStoreProject: (...args: unknown[]) => getStoreProject(...args) }));

const STORE_A = "aaaaaaaa-0000-0000-0000-00000000000a";
const STORE_B = "bbbbbbbb-0000-0000-0000-00000000000b";
const STORE_C = "cccccccc-0000-0000-0000-00000000000c";

const { reconcileMirrors } = await import("./stage-five-listing");
const { forgetAcsRoutes } = await import("./routing");

const saved = { project: process.env.ACS_PROJECT_ID, folder: process.env.ACS_STORES_FOLDER_ID };

describe("catalog walks per project", () => {
  beforeEach(() => {
    process.env.ACS_PROJECT_ID = "shared-project";
    process.env.ACS_STORES_FOLDER_ID = "123";
    walkedProjects.length = 0;
    forgetAcsRoutes();
    getStoreProject.mockReset();
    getStoreProject.mockImplementation(async (store: string) =>
      store === STORE_C ? { projectId: "ps-c", status: "serving" } : null,
    );
  });

  afterEach(() => {
    if (saved.project === undefined) delete process.env.ACS_PROJECT_ID;
    else process.env.ACS_PROJECT_ID = saved.project;
    if (saved.folder === undefined) delete process.env.ACS_STORES_FOLDER_ID;
    else process.env.ACS_STORES_FOLDER_ID = saved.folder;
  });

  it("walks the shared project once for every store still on it, and a moved store's own project alone", async () => {
    const trusted = await reconcileMirrors([STORE_A, STORE_B, STORE_C]);

    expect(walkedProjects).toEqual(["shared-project", "ps-c"]);
    expect(trusted.sort()).toEqual([STORE_A, STORE_B, STORE_C].sort());
  });

  it("walks as it always did, one walk of the shared project, while store projects are off", async () => {
    delete process.env.ACS_STORES_FOLDER_ID;

    await reconcileMirrors([STORE_A, STORE_C]);

    expect(walkedProjects).toEqual(["(default)"]);
    expect(getStoreProject).not.toHaveBeenCalled();
  });
});
