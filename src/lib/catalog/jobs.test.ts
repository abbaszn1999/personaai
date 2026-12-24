import { beforeEach, describe, expect, it, vi } from "vitest";

const startCatalogBackfill = vi.hoisted(() => vi.fn(async () => ({ enqueued: 5 })));
const listConnectionsBySyncStatus = vi.hoisted(() => vi.fn());
const awaitingOwnProject = vi.hoisted(() => vi.fn<(connectionId: string) => Promise<boolean>>(async () => false));

vi.mock("./enqueue-sync", () => ({ startCatalogBackfill }));
vi.mock("@/lib/db/store-connections", () => ({ listConnectionsBySyncStatus }));
vi.mock("./acs/routing", () => ({ awaitingOwnProject: (id: string) => awaitingOwnProject(id) }));

const { runCatalogEnqueuePass } = await import("./jobs");

function pendingStore(id: string) {
  return { id, catalogPendingCategoryIds: [] as string[] };
}

beforeEach(() => {
  vi.clearAllMocks();
  awaitingOwnProject.mockReset().mockResolvedValue(false);
});

describe("runCatalogEnqueuePass", () => {
  it("starts every pending store's walk except one still waiting for its own Google project, which stays pending", async () => {
    listConnectionsBySyncStatus.mockResolvedValue([pendingStore("waiting"), pendingStore("ready")]);
    awaitingOwnProject.mockImplementation(async (id) => id === "waiting");

    const started = await runCatalogEnqueuePass();

    expect(started).toEqual([{ connectionId: "ready", enqueued: 5 }]);
    expect(startCatalogBackfill).toHaveBeenCalledTimes(1);
    expect(startCatalogBackfill).toHaveBeenCalledWith(expect.objectContaining({ id: "ready" }), { onlyCategoryIds: undefined });
  });

  it("starts the waiting store on the first pass after it has a project", async () => {
    listConnectionsBySyncStatus.mockResolvedValue([pendingStore("waiting")]);
    awaitingOwnProject.mockResolvedValueOnce(true).mockResolvedValueOnce(false);

    expect(await runCatalogEnqueuePass()).toEqual([]);
    expect(await runCatalogEnqueuePass()).toEqual([{ connectionId: "waiting", enqueued: 5 }]);
  });
});
