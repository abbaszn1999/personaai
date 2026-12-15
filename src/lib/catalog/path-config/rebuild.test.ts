import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { acsProduct } from "@/lib/agents/__fixtures__/catalog";
import { parseStoreBrandMapping } from "@/lib/sizing/brand-mapping";

const deps = vi.hoisted(() => ({
  stale: [] as string[],
  readConnectionCatalog: vi.fn(),
  readMirrorDocuments: vi.fn(),
  getStoreConnectionById: vi.fn(),
  getPersonaPathConfig: vi.fn(),
  savePersonaPathConfig: vi.fn(),
  markPersonaPathConfigStale: vi.fn(),
}));

vi.mock("@/lib/catalog/acs/config", () => ({ isAcsConfigured: () => true }));
vi.mock("@/lib/db/sizing-runs", () => ({ getLatestSizingRun: async () => null }));
// The rebuild reads a page at a time; these hand each mock's whole answer over as one page.
vi.mock("@/lib/catalog/acs/stage-five-listing", () => ({
  readConnectionCatalogPages: async (connectionId: string, onPage: (page: unknown[]) => void) => {
    onPage(await deps.readConnectionCatalog(connectionId, { publishedAt: null }));
  },
}));
vi.mock("@/lib/catalog/acs/mirror", () => ({
  readMirrorDocumentPages: async (connectionId: string, onPage: (page: unknown[]) => void) => {
    const documents = await deps.readMirrorDocuments(connectionId);
    if (!documents) return false;
    onPage(documents);
    return true;
  },
}));
vi.mock("@/lib/db/store-connections", () => ({ getStoreConnectionById: deps.getStoreConnectionById }));
vi.mock("@/lib/db/persona-path-configs", () => ({
  getPersonaPathConfig: deps.getPersonaPathConfig,
  savePersonaPathConfig: deps.savePersonaPathConfig,
  updatePersonaPathConfigData: vi.fn(),
  markPersonaPathConfigFresh: vi.fn(),
  markPersonaPathConfigStale: deps.markPersonaPathConfigStale,
  listStalePersonaPathConfigIds: async (limit: number) => deps.stale.slice(0, limit),
}));

import { markPathConfigStale, rebuildPersonaPathConfig, rebuildStalePathConfigs } from "./rebuild";

beforeEach(() => {
  deps.readConnectionCatalog.mockReset().mockResolvedValue([]);
  deps.readMirrorDocuments.mockReset().mockResolvedValue(null);
  deps.getStoreConnectionById.mockReset().mockResolvedValue(null);
  deps.getPersonaPathConfig.mockReset().mockResolvedValue(null);
  deps.markPersonaPathConfigStale.mockReset();
  deps.savePersonaPathConfig.mockReset().mockImplementation(async ({ connectionId }: { connectionId: string }) => {
    deps.stale = deps.stale.filter((id) => id !== connectionId);
  });
});

describe("rebuildPersonaPathConfig", () => {
  it("reads the store's mirror instead of walking the shared catalog when the mirror answers", async () => {
    deps.readMirrorDocuments.mockResolvedValue([acsProduct("a", "men > top > shirt", 30)]);
    const result = await rebuildPersonaPathConfig("store");
    expect(result).toMatchObject({ changed: true, inStock: 1 });
    expect(deps.readConnectionCatalog).not.toHaveBeenCalled();
  });

  it("walks ACS when the mirror cannot answer", async () => {
    deps.readConnectionCatalog.mockResolvedValue([acsProduct("a", "men > top > shirt", 30)]);
    const result = await rebuildPersonaPathConfig("store");
    expect(result).toMatchObject({ inStock: 1 });
    expect(deps.readConnectionCatalog).toHaveBeenCalledWith("store", { publishedAt: null });
  });

  it("does not walk ACS when the database could not answer, and flags the config for a retry", async () => {
    deps.readMirrorDocuments.mockRejectedValue(new Error("statement timeout"));
    expect(await rebuildPersonaPathConfig("busy-store")).toBeNull();
    expect(deps.readConnectionCatalog).not.toHaveBeenCalled();
    expect(deps.markPersonaPathConfigStale).toHaveBeenCalledWith("busy-store");
  });

  it("groups brands the way the store's brand mapping does", async () => {
    deps.readMirrorDocuments.mockResolvedValue([
      acsProduct("a", "men > bottom > jean", 30, { brands: ["tom tailor"] }),
      acsProduct("b", "men > bottom > jean", 40, { brands: ["Tom Tailor Men"] }),
      acsProduct("c", "men > bottom > jean", 50, { brands: ["Tom Tailor Men"] }),
    ]);
    deps.getStoreConnectionById.mockResolvedValue({
      sizingBrandMapping: parseStoreBrandMapping({
        confirmedAt: "2026-10-09T00:00:00.000Z",
        aliases: {
          tom_tailor: { canonicalKey: "tom_tailor", canonicalName: "tom tailor" },
          tom_tailor_men: { canonicalKey: "tom_tailor", canonicalName: "tom tailor" },
        },
      }),
    });

    await rebuildPersonaPathConfig("store");

    const saved = deps.savePersonaPathConfig.mock.calls[0][0];
    const jean = saved.config.nodes.find((node: { path: string }) => node.path === "men > bottom > jean");
    expect(jean.brands).toEqual([{ name: "Tom Tailor Men", count: 3, spellings: ["Tom Tailor Men", "tom tailor"] }]);
    expect(saved.renderedText).toContain("brands: Tom Tailor Men (3)");
  });

  it("flags the stored config stale when a rebuild fails, so it is retried", async () => {
    deps.readConnectionCatalog.mockRejectedValue(new Error("ACS API error 429"));
    expect(await rebuildPersonaPathConfig("throttled")).toBeNull();
    expect(deps.markPersonaPathConfigStale).toHaveBeenCalledWith("throttled");
    expect(deps.savePersonaPathConfig).not.toHaveBeenCalled();
  });

  it("does not retry a failed rebuild on every turn, then retries after the cool-down", async () => {
    vi.useFakeTimers();
    try {
      deps.readConnectionCatalog.mockRejectedValueOnce(new Error("ACS API error 429"));
      expect(await rebuildPersonaPathConfig("cooling")).toBeNull();
      expect(await rebuildPersonaPathConfig("cooling")).toBeNull();
      expect(deps.readConnectionCatalog).toHaveBeenCalledTimes(1);

      vi.advanceTimersByTime(5 * 60 * 1000 + 1);
      deps.readConnectionCatalog.mockResolvedValue([acsProduct("a", "men > top > shirt", 30)]);
      expect(await rebuildPersonaPathConfig("cooling")).toMatchObject({ inStock: 1 });
      expect(deps.readConnectionCatalog).toHaveBeenCalledTimes(2);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("rebuildStalePathConfigs", () => {
  it("drains every stale store, not just the first few", async () => {
    deps.stale = Array.from({ length: 23 }, (_, index) => `conn-${index}`);
    const results = await rebuildStalePathConfigs();
    expect(results).toHaveLength(23);
    expect(deps.stale).toEqual([]);
  });

  it("tries a failing store once per call instead of looping on it", async () => {
    deps.stale = ["broken", "fine"];
    deps.readConnectionCatalog.mockImplementation(async (connectionId: string) => {
      if (connectionId === "broken") throw new Error("ACS down");
      return [];
    });
    const results = await rebuildStalePathConfigs();
    expect(results.map((result) => result.connectionId)).toEqual(["fine"]);
    expect(deps.readConnectionCatalog.mock.calls.filter(([id]) => id === "broken")).toHaveLength(1);
  });

  it("stops at the time budget", async () => {
    deps.stale = ["a", "b"];
    expect(await rebuildStalePathConfigs(0)).toEqual([]);
  });
});

describe("markPathConfigStale", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("rebuilds once, shortly after a burst of changes goes quiet", async () => {
    vi.useFakeTimers();
    await markPathConfigStale("store");
    await vi.advanceTimersByTimeAsync(20_000);
    await markPathConfigStale("store");
    await vi.advanceTimersByTimeAsync(20_000);
    expect(deps.readMirrorDocuments).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(10_000);
    // The flag is written once per burst: the second change found a rebuild already waiting.
    expect(deps.markPersonaPathConfigStale).toHaveBeenCalledTimes(1);
    expect(deps.readMirrorDocuments).toHaveBeenCalledTimes(1);
    expect(deps.readMirrorDocuments).toHaveBeenCalledWith("store");
  });
});
