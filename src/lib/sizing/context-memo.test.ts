import { afterEach, describe, expect, it, vi } from "vitest";
import { forgetSizingContext, rememberSizingContext, SIZING_CONTEXT_MEMO_MS } from "./context-memo";

afterEach(() => {
  forgetSizingContext();
  vi.useRealTimers();
});

describe("rememberSizingContext", () => {
  it("shares one load between concurrent callers for the same store and settings", async () => {
    const load = vi.fn(async () => ({ charts: 1 }));
    const results = await Promise.all(Array.from({ length: 50 }, () => rememberSizingContext("store", "s1", load)));
    expect(load).toHaveBeenCalledTimes(1);
    expect(new Set(results).size).toBe(1);
  });

  it("loads again when the store's settings change", async () => {
    const load = vi.fn(async () => ({}));
    await rememberSizingContext("store", "s1", load);
    await rememberSizingContext("store", "s2", load);
    expect(load).toHaveBeenCalledTimes(2);
  });

  it("loads again after the window, or at once after a write forgets it", async () => {
    vi.useFakeTimers();
    const load = vi.fn(async () => ({}));
    await rememberSizingContext("store", "s1", load);
    vi.advanceTimersByTime(SIZING_CONTEXT_MEMO_MS + 1);
    await rememberSizingContext("store", "s1", load);
    expect(load).toHaveBeenCalledTimes(2);
    forgetSizingContext("store");
    await rememberSizingContext("store", "s1", load);
    expect(load).toHaveBeenCalledTimes(3);
  });

  it("keeps stores apart and does not remember a failed load", async () => {
    const failing = vi.fn(async () => { throw new Error("db down"); });
    await expect(rememberSizingContext("a", "s", failing)).rejects.toThrow("db down");
    const ok = vi.fn(async () => ({ store: "a" }));
    await expect(rememberSizingContext("a", "s", ok)).resolves.toEqual({ store: "a" });
    const other = vi.fn(async () => ({ store: "b" }));
    await expect(rememberSizingContext("b", "s", other)).resolves.toEqual({ store: "b" });
    expect(ok).toHaveBeenCalledTimes(1);
  });
});
