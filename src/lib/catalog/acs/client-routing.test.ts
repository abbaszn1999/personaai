import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const auth = vi.hoisted(() => ({ getAcsAccessToken: vi.fn(() => Promise.resolve("test-token")) }));
vi.mock("./auth", () => ({ getAcsAccessToken: auth.getAcsAccessToken }));
vi.mock("./mirror", () => ({
  mirrorImported: vi.fn(async () => undefined),
  mirrorUntrusted: vi.fn(async () => undefined),
  mirrorAvailability: vi.fn(async () => undefined),
  mirrorDeleted: vi.fn(async () => undefined),
}));
const getStoreProject = vi.fn();
vi.mock("@/lib/db/acs-projects", () => ({ getStoreProject: (...args: unknown[]) => getStoreProject(...args) }));

import { deleteProduct, getProduct, importProducts, markOutOfStock, resetImportSlotsForTests, searchProducts, writeUserEvent } from "./client";
import { forgetAcsRoutes } from "./routing";
import type { AcsProduct } from "./types";

const STORE = "11111111-1111-1111-1111-111111111111";
const saved = {
  project: process.env.ACS_PROJECT_ID,
  folder: process.env.ACS_STORES_FOLDER_ID,
  email: process.env.ACS_CLIENT_EMAIL,
};

function restore(name: string, value: string | undefined): void {
  if (value === undefined) delete process.env[name];
  else process.env[name] = value;
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status });
}

/** Every call made: which project its path names, and which project it is charged to. */
function callsOf(fetchSpy: { mock: { calls: unknown[][] } }): Array<{ path: string; charged: string | null; method: string }> {
  return fetchSpy.mock.calls.map(([url, init]) => {
    const headers = new Headers((init as RequestInit).headers);
    return {
      path: String(url).replace("https://retail.googleapis.com/v2/", "").split("/").slice(0, 2).join("/"),
      charged: headers.get("x-goog-user-project"),
      method: (init as RequestInit).method ?? "GET",
    };
  });
}

describe("client routing per store", () => {
  beforeEach(() => {
    process.env.ACS_PROJECT_ID = "shared-project";
    process.env.ACS_STORES_FOLDER_ID = "123";
    // The app's login lives in the control project, so every call to another project names it.
    process.env.ACS_CLIENT_EMAIL = "persona-runtime@control-project.iam.gserviceaccount.com";
    getStoreProject.mockReset();
    forgetAcsRoutes();
    resetImportSlotsForTests();
  });

  afterEach(() => {
    restore("ACS_PROJECT_ID", saved.project);
    restore("ACS_STORES_FOLDER_ID", saved.folder);
    restore("ACS_CLIENT_EMAIL", saved.email);
    vi.restoreAllMocks();
  });

  it("searches a serving store's own project, charged to it", async () => {
    getStoreProject.mockResolvedValue({ projectId: "ps-own", status: "serving" });
    const fetchSpy = vi.spyOn(global, "fetch").mockResolvedValue(json({ results: [] }));

    await searchProducts({ connectionId: STORE, categoryScope: ["424"], visitorId: "v1", query: "dress" });

    expect(callsOf(fetchSpy)).toEqual([{ path: "projects/ps-own", charged: "ps-own", method: "POST" }]);
  });

  it("searches the shared project while a store is filling", async () => {
    getStoreProject.mockResolvedValue({ projectId: "ps-own", status: "filling" });
    const fetchSpy = vi.spyOn(global, "fetch").mockResolvedValue(json({ results: [] }));

    await searchProducts({ connectionId: STORE, categoryScope: ["424"], visitorId: "v1", query: "dress" });

    expect(callsOf(fetchSpy)[0].path).toBe("projects/shared-project");
  });

  it("publishes a filling store's documents into both projects, each charged to itself", async () => {
    getStoreProject.mockResolvedValue({ projectId: "ps-own", status: "filling" });
    const fetchSpy = vi
      .spyOn(global, "fetch")
      .mockImplementation(async () => json({ name: "projects/1/operations/import-1", done: true, response: {} }));
    const products = [{ id: `${STORE}_a`, title: "Shirt", categories: ["Men"] }] as AcsProduct[];

    await importProducts(products);

    expect(callsOf(fetchSpy)).toEqual([
      { path: "projects/shared-project", charged: "shared-project", method: "POST" },
      { path: "projects/ps-own", charged: "ps-own", method: "POST" },
    ]);
  });

  it("does not name a project when the login's own project is the one called", async () => {
    process.env.ACS_CLIENT_EMAIL = "persona@shared-project.iam.gserviceaccount.com";
    getStoreProject.mockResolvedValue(null);
    const fetchSpy = vi.spyOn(global, "fetch").mockResolvedValue(json({ results: [] }));

    await searchProducts({ connectionId: STORE, categoryScope: ["424"], visitorId: "v1", query: "dress" });

    expect(callsOf(fetchSpy)).toEqual([{ path: "projects/shared-project", charged: null, method: "POST" }]);
  });

  it("takes a product out of stock in both projects while filling, even before the new one has it", async () => {
    getStoreProject.mockResolvedValue({ projectId: "ps-own", status: "filling" });
    const fetchSpy = vi
      .spyOn(global, "fetch")
      .mockResolvedValueOnce(json({}))
      .mockResolvedValueOnce(json({ error: { code: 404 } }, 404));

    await expect(markOutOfStock(`${STORE}_a`)).resolves.toBeUndefined();
    expect(callsOf(fetchSpy).map((call) => call.path)).toEqual(["projects/shared-project", "projects/ps-own"]);
  });

  it("still fails an update the store's own serving project refuses", async () => {
    getStoreProject.mockResolvedValue({ projectId: "ps-own", status: "serving" });
    vi.spyOn(global, "fetch").mockResolvedValue(json({ error: { code: 404 } }, 404));

    await expect(markOutOfStock(`${STORE}_a`)).rejects.toThrow(/404/);
  });

  it("deletes from both projects while filling, and reads a single product from where the store searches", async () => {
    getStoreProject.mockResolvedValue({ projectId: "ps-own", status: "filling" });
    const fetchSpy = vi.spyOn(global, "fetch").mockImplementation(async () => json({}));

    await deleteProduct(`${STORE}_a`);
    await getProduct(`${STORE}_a`);

    expect(callsOf(fetchSpy).map((call) => `${call.method} ${call.path}`)).toEqual([
      "DELETE projects/shared-project",
      "DELETE projects/ps-own",
      "GET projects/shared-project",
    ]);
  });

  it("records a shopper event where the store's shoppers search", async () => {
    getStoreProject.mockResolvedValue({ projectId: "ps-own", status: "serving" });
    const fetchSpy = vi.spyOn(global, "fetch").mockResolvedValue(json({}));

    await writeUserEvent({ eventType: "search", visitorId: `${STORE}:visitor-1`, searchQuery: "dress" });

    expect(callsOf(fetchSpy)).toEqual([{ path: "projects/ps-own", charged: "ps-own", method: "POST" }]);
  });
});
