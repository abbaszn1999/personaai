import { beforeEach, describe, expect, it, vi } from "vitest";

const rpc = vi.fn();
vi.mock("@/lib/supabase/server", () => ({ db: { rpc: (...args: unknown[]) => rpc(...args) } }));

import { enqueueCatalogMessages } from "./catalog-queue";

const message = { connectionId: "c", product: { externalId: "p" }, sourceCategoryIds: [] } as never;

describe("enqueueCatalogMessages", () => {
  beforeEach(() => {
    rpc.mockReset();
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    vi.spyOn(console, "error").mockImplementation(() => undefined);
  });

  it("retries a busy database and succeeds", async () => {
    vi.useFakeTimers();
    rpc
      .mockResolvedValueOnce({ data: null, error: { message: "canceling statement due to statement timeout" } })
      .mockResolvedValueOnce({ data: [1, 2], error: null });
    const sent = enqueueCatalogMessages([message, message]);
    await vi.runAllTimersAsync();
    await expect(sent).resolves.toBe(2);
    expect(rpc).toHaveBeenCalledTimes(2);
    vi.useRealTimers();
  });

  it("throws instead of silently dropping the batch when every attempt fails", async () => {
    vi.useFakeTimers();
    rpc.mockResolvedValue({ data: null, error: { message: "timeout" } });
    const sent = enqueueCatalogMessages([message]);
    const assertion = expect(sent).rejects.toThrow("Could not queue 1 product(s) for publishing: timeout");
    await vi.runAllTimersAsync();
    await assertion;
    expect(rpc).toHaveBeenCalledTimes(5);
    vi.useRealTimers();
  });
});
