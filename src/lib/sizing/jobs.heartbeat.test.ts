import { afterEach, describe, expect, it, vi } from "vitest";

const updateSizingRun = vi.fn(async () => null);
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({ db: {} }));
vi.mock("@/lib/db/sizing-runs", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  updateSizingRun: (...args: unknown[]) => updateSizingRun(...(args as [])),
}));

const { RUN_HEARTBEAT_MS, withRunHeartbeat } = await import("./jobs");

afterEach(() => {
  vi.useRealTimers();
  updateSizingRun.mockClear();
});

describe("withRunHeartbeat", () => {
  it("touches the run while a long step runs, and stops when it ends", async () => {
    vi.useFakeTimers();
    let finish!: (value: string) => void;
    const step = withRunHeartbeat("run-1", () => new Promise<string>((resolve) => { finish = resolve; }));

    await vi.advanceTimersByTimeAsync(RUN_HEARTBEAT_MS * 3 + 1);
    expect(updateSizingRun).toHaveBeenCalledTimes(3);
    // Only the timestamp: never a status that could undo a cancel or failure.
    expect(updateSizingRun).toHaveBeenCalledWith("run-1", {});

    finish("done");
    await expect(step).resolves.toBe("done");
    await vi.advanceTimersByTimeAsync(RUN_HEARTBEAT_MS * 2);
    expect(updateSizingRun).toHaveBeenCalledTimes(3);
  });

  it("stops touching the run when the step fails", async () => {
    vi.useFakeTimers();
    await expect(withRunHeartbeat("run-1", async () => { throw new Error("walk failed"); })).rejects.toThrow("walk failed");
    await vi.advanceTimersByTimeAsync(RUN_HEARTBEAT_MS * 2);
    expect(updateSizingRun).not.toHaveBeenCalled();
  });
});
