import { beforeEach, describe, expect, it, vi } from "vitest";

const rpc = vi.fn();
vi.mock("@/lib/supabase/server", () => ({ db: { rpc: (...args: unknown[]) => rpc(...args) } }));

import { enqueueCatalogMessages, listWaitingQueueConnections, readCatalogMessagesForConnection } from "./catalog-queue";

describe("one store's work on the queue", () => {
  beforeEach(() => {
    rpc.mockReset();
    vi.spyOn(console, "error").mockImplementation(() => undefined);
  });

  it("claims only that store's messages", async () => {
    rpc.mockResolvedValueOnce({ data: [{ msg_id: "5", read_ct: 2, message: { connectionId: "s" } }], error: null });
    await expect(readCatalogMessagesForConnection("s", 10, 900)).resolves.toEqual([
      { msgId: 5, readCount: 2, body: { connectionId: "s" } },
    ]);
    expect(rpc).toHaveBeenCalledWith("catalog_queue_read_for_connection", { p_connection_id: "s", qty: 10, visibility_seconds: 900 });
  });

  it("lists the stores with work waiting, and answers null rather than 'none' when it cannot", async () => {
    rpc.mockResolvedValueOnce({ data: [{ connection_id: "s", waiting: "12" }], error: null });
    await expect(listWaitingQueueConnections()).resolves.toEqual([{ connectionId: "s", waiting: 12 }]);
    rpc.mockResolvedValueOnce({ data: null, error: { message: "timeout" } });
    await expect(listWaitingQueueConnections()).resolves.toBeNull();
  });
});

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
