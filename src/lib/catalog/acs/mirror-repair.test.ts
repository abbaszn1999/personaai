import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AcsProduct } from "./types";

const A = "11111111-1111-1111-1111-111111111111";
const B = "22222222-2222-2222-2222-222222222222";

const listProducts = vi.fn();
const readMirrorPage = vi.fn();
const requestMirrorRepair = vi.fn(async () => undefined);
const listMirrorsToRepair = vi.fn(async () => [] as string[]);
const claimScheduledJob = vi.fn<(name: string, everySeconds: number) => Promise<boolean>>(async () => true);
const getLatestSizingRun = vi.fn<(id: string, kind?: string) => Promise<{ stage: string; status: string } | null>>(async () => null);
/** What each store's reconciler was given, and whether its writes succeed. */
const written = new Map<string, string[]>();
const failing = new Set<string>();
const finished: string[] = [];

vi.mock("./client", () => ({ listProducts: (...args: unknown[]) => listProducts(...args) }));
vi.mock("@/lib/db/scheduled-jobs", () => ({
  claimScheduledJob: (name: string, everySeconds: number) => claimScheduledJob(name, everySeconds),
}));
vi.mock("@/lib/db/sizing-runs", () => ({ getLatestSizingRun: (...args: [string, string?]) => getLatestSizingRun(...args) }));
vi.mock("@/lib/cache/snapshot-store", () => ({
  loadSnapshot: vi.fn(async () => null),
  saveSnapshot: vi.fn(async () => undefined),
}));
vi.mock("./mirror", () => ({
  MirrorReadError: class extends Error {},
  listMirrorsToRepair: () => listMirrorsToRepair(),
  readMirrorPage: () => readMirrorPage(),
  requestMirrorRepair: () => requestMirrorRepair(),
  forgetMirrorCounts: () => undefined,
  createMirrorReconciler: (id: string) => ({
    add: async (products: AcsProduct[]) => {
      if (failing.has(id)) return false;
      written.set(id, [...(written.get(id) ?? []), ...products.map((product) => product.id)]);
      return true;
    },
    finish: async () => {
      finished.push(id);
      return true;
    },
  }),
}));

const { runMirrorRepairPass } = await import("./mirror-repair");
const { listAcsStageFiveProducts } = await import("./stage-five-listing");

const document = (store: string, id: string) => ({ id: `${store}_${id}`, title: id }) as AcsProduct;
const PAGE = { offset: 0, limit: 25, publishedAt: "2026-10-01T00:00:00.000Z" };

beforeEach(() => {
  vi.clearAllMocks();
  claimScheduledJob.mockReset().mockResolvedValue(true);
  getLatestSizingRun.mockReset().mockResolvedValue(null);
  listProducts.mockReset().mockResolvedValue({ products: [] });
  listMirrorsToRepair.mockReset().mockResolvedValue([]);
  written.clear();
  failing.clear();
  finished.length = 0;
});

describe("mirror repair pass", () => {
  it("reads ACS not at all when no store needs it", async () => {
    expect(await runMirrorRepairPass()).toEqual([]);
    expect(listProducts).not.toHaveBeenCalled();
  });

  // ACS lists every tenant to find one store: a walk per store would cost stores x catalog.
  it("repairs every store that needs it in one walk of the shared catalog", async () => {
    listMirrorsToRepair.mockResolvedValue([A, B]);
    listProducts
      .mockResolvedValueOnce({ products: [document(A, "1"), document(B, "1"), document("other", "1")], nextPageToken: "2" })
      .mockResolvedValueOnce({ products: [document(A, "2")] });

    expect(await runMirrorRepairPass()).toEqual([A, B]);
    expect(listProducts).toHaveBeenCalledTimes(2);
    expect(written).toEqual(new Map([[A, [`${A}_1`, `${A}_2`]], [B, [`${B}_1`]]]));
  });

  it("does not trust a store whose write failed, and stops walking once none is left", async () => {
    listMirrorsToRepair.mockResolvedValue([A, B]);
    failing.add(A);
    listProducts.mockResolvedValueOnce({ products: [document(A, "1"), document(B, "1")] });
    expect(await runMirrorRepairPass()).toEqual([B]);
    expect(finished).toEqual([B]);

    failing.add(B);
    listProducts.mockReset().mockImplementation(async () => ({ products: [document(A, "1"), document(B, "1")], nextPageToken: String(Math.random()) }));
    expect(await runMirrorRepairPass()).toEqual([]);
    expect(listProducts).toHaveBeenCalledTimes(1);
  });

  it("trusts nothing when the walk is cut short", async () => {
    listMirrorsToRepair.mockResolvedValue([A]);
    listProducts.mockResolvedValueOnce({ products: [document(A, "1")], nextPageToken: "2" }).mockRejectedValueOnce(new Error("429"));
    await expect(runMirrorRepairPass()).rejects.toThrow("429");
    expect(finished).toEqual([]);
  });

  it("leaves out a store that is publishing, and one attempted recently", async () => {
    listMirrorsToRepair.mockResolvedValue([A, B]);
    getLatestSizingRun.mockImplementation(async (id, kind) => (id === A && kind === "delta" ? { stage: "publish", status: "running" } : null));
    claimScheduledJob.mockImplementation(async (name) => name !== `mirror-repair:${B}`);

    expect(await runMirrorRepairPass()).toEqual([]);
    expect(listProducts).not.toHaveBeenCalled();
  });
});

describe("opening Step 5", () => {
  const rows = { rows: [], total: 0, counts: { primary: 0, variant: 0, inStock: 0, outOfStock: 0, otherAvailability: 0 } };

  it("never walks ACS, however old the mirror is", async () => {
    readMirrorPage.mockResolvedValue({ ...rows, completeAt: 1 });
    expect(await listAcsStageFiveProducts(A, PAGE)).toMatchObject({ refreshing: false });
    expect(requestMirrorRepair).not.toHaveBeenCalled();
    expect(listProducts).not.toHaveBeenCalled();
  });

  it("asks for a repair and shows the published rows when the mirror is not trusted", async () => {
    readMirrorPage.mockResolvedValue({ ...rows, completeAt: null });
    expect(await listAcsStageFiveProducts(A, PAGE)).toMatchObject({ refreshing: true });
    expect(requestMirrorRepair).toHaveBeenCalledTimes(1);
    expect(listProducts).not.toHaveBeenCalled();
  });

  it("fails rather than walking when the database timed out", async () => {
    readMirrorPage.mockRejectedValue(new Error("statement timeout"));
    await expect(listAcsStageFiveProducts(A, PAGE)).rejects.toThrow("statement timeout");
    expect(listProducts).not.toHaveBeenCalled();
  });
});
