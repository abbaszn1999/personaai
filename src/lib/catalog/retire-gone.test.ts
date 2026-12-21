import { beforeEach, describe, expect, it, vi } from "vitest";
import type { StoreConnectionRow } from "@/lib/db/store-connections";

const listInStockMirrorProductIds = vi.fn<(connectionId: string) => Promise<string[] | null>>();
const markAcsProductOutOfStock = vi.fn<(connectionId: string, externalId: string) => Promise<void>>(async () => undefined);
vi.mock("./acs/mirror", () => ({ listInStockMirrorProductIds: (id: string) => listInStockMirrorProductIds(id) }));
vi.mock("./acs/sync", () => ({
  markAcsProductOutOfStock: (connectionId: string, externalId: string) => markAcsProductOutOfStock(connectionId, externalId),
}));

const { retireGoneProducts } = await import("./retire-gone");

const STORE = "dab4cb95-d31a-4f56-8e8e-499ccf6d7d96";
const store = { id: STORE } as StoreConnectionRow;
const product = (n: number) => `gid://shopify/Product/${n}`;
const acsIds = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => `${STORE}_${product(from + i)}`);
const walked = (from: number, to: number) => new Set(Array.from({ length: to - from + 1 }, (_, i) => product(from + i)));

beforeEach(() => {
  listInStockMirrorProductIds.mockReset();
  markAcsProductOutOfStock.mockClear();
  vi.spyOn(console, "log").mockImplementation(() => {});
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

describe("retireGoneProducts", () => {
  it("takes out of stock what ACS still sells and the store no longer has, and nothing else", async () => {
    listInStockMirrorProductIds.mockResolvedValue(acsIds(1, 100));

    expect(await retireGoneProducts(store, walked(3, 100))).toBe(2);
    expect(markAcsProductOutOfStock.mock.calls).toEqual([
      [STORE, product(1)],
      [STORE, product(2)],
    ]);
  });

  it("does nothing when everything in stock was found", async () => {
    listInStockMirrorProductIds.mockResolvedValue(acsIds(1, 10));

    expect(await retireGoneProducts(store, walked(1, 12))).toBe(0);
    expect(markAcsProductOutOfStock).not.toHaveBeenCalled();
  });

  it("takes nothing out on the word of a copy that is not trusted", async () => {
    listInStockMirrorProductIds.mockResolvedValue(null);

    expect(await retireGoneProducts(store, new Set())).toBe(0);
    expect(markAcsProductOutOfStock).not.toHaveBeenCalled();
  });

  it("leaves a mass disappearance to the next publish instead of emptying the shelf", async () => {
    // 1,000 in stock: up to 100 (a tenth) may go at once.
    listInStockMirrorProductIds.mockResolvedValue(acsIds(1, 1_000));

    expect(await retireGoneProducts(store, walked(102, 1_000))).toBe(0);
    expect(markAcsProductOutOfStock).not.toHaveBeenCalled();

    expect(await retireGoneProducts(store, walked(101, 1_000))).toBe(100);
  });

  it("lets a small store lose up to 50 at once", async () => {
    listInStockMirrorProductIds.mockResolvedValue(acsIds(1, 60));

    expect(await retireGoneProducts(store, walked(51, 60))).toBe(50);
    expect(await retireGoneProducts(store, walked(52, 60))).toBe(0);
  });

  it("never touches another store's products", async () => {
    listInStockMirrorProductIds.mockResolvedValue([...acsIds(1, 3), `11111111-1111-1111-1111-111111111111_${product(9)}`]);

    expect(await retireGoneProducts(store, walked(1, 3))).toBe(0);
    expect(markAcsProductOutOfStock).not.toHaveBeenCalled();
  });
});
