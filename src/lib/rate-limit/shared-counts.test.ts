import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { startFakeRedis, type FakeRedis } from "./__fixtures__/fake-redis";
import { addSharedCounts, connectSharedCounts, resetSharedCountsForTests } from "./shared-counts";

const SHORT = { answerMs: 60, tcpMs: 150, connectMs: 300, retryMs: 200 };
const count = (key = "k", windowMs = 60_000, cost?: number) => addSharedCounts([{ key, windowMs, cost }]);
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** The first answer comes once the background connection is up. */
async function untilCounting(key = "warm-up"): Promise<void> {
  await vi.waitFor(async () => expect(await count(key)).not.toBeNull(), { timeout: 3_000, interval: 10 });
}

async function timed<T>(work: () => Promise<T>): Promise<{ result: T; ms: number }> {
  const from = performance.now();
  return { result: await work(), ms: performance.now() - from };
}

describe("shared counts", () => {
  let redis: FakeRedis;
  const strayErrors: unknown[] = [];
  const onStray = (error: unknown) => strayErrors.push(error);

  beforeEach(async () => {
    redis = await startFakeRedis();
    vi.stubEnv("REDIS_URL", redis.url);
    vi.spyOn(console, "log").mockImplementation(() => {});
    vi.spyOn(console, "warn").mockImplementation(() => {});
    resetSharedCountsForTests(SHORT);
    strayErrors.length = 0;
    process.on("unhandledRejection", onStray);
    process.on("uncaughtException", onStray);
  });

  afterEach(async () => {
    resetSharedCountsForTests();
    await redis.stop();
    await wait(20);
    process.off("unhandledRejection", onStray);
    process.off("uncaughtException", onStray);
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
    // The app ends the process on a stray error, so one of these would take a server down.
    expect(strayErrors).toEqual([]);
  });

  it("adds up, several counts and costs at a time", async () => {
    await untilCounting();
    expect(await count("a")).toEqual([1]);
    expect(await count("a", 60_000, 5)).toEqual([6]);
    expect(await addSharedCounts([{ key: "a", windowMs: 60_000 }, { key: "b", windowMs: 60_000 }])).toEqual([7, 1]);
  });

  it("starts over when the window that began with the first count ends, however busy it was", async () => {
    await untilCounting();
    const from = Date.now();
    expect(await count("short", 150)).toEqual([1]);
    let last = 1;
    while (Date.now() - from < 400 && last !== 0) {
      await wait(20);
      const [total] = (await count("short", 150))!;
      if (total === 1) last = 0;
    }
    expect(last).toBe(0);
  });

  it("gives every count an end, so nobody stays blocked", async () => {
    await untilCounting();
    await addSharedCounts([{ key: "a", windowMs: 60_000 }, { key: "b", windowMs: 1_000 }]);
    expect([...redis.values.values()].every((value) => value.endsAt !== null)).toBe(true);
  });

  it("keeps emails and addresses out of Redis, and keys short", async () => {
    await untilCounting();
    await count(`login:someone@example.com:${"x".repeat(50_000)}`);
    const keys = [...redis.values.keys()];
    expect(keys.some((key) => key.includes("example"))).toBe(false);
    expect(Math.max(...keys.map((key) => key.length))).toBeLessThan(60);
  });

  it("opens one connection, also for many requests at once", async () => {
    await Promise.all(Array.from({ length: 50 }, () => count()));
    await untilCounting();
    await Promise.all(Array.from({ length: 200 }, () => count()));
    expect(redis.connections()).toBe(1);
  });

  it("does nothing without REDIS_URL", async () => {
    vi.stubEnv("REDIS_URL", "");
    connectSharedCounts();
    expect(await count()).toBeNull();
    await wait(30);
    expect(redis.commands).toEqual([]);
  });

  it("survives a mistyped REDIS_URL", async () => {
    for (const url of ["not a url", "https://example.com", "redis://127.0.0.1:99999"]) {
      vi.stubEnv("REDIS_URL", url);
      resetSharedCountsForTests(SHORT);
      const { result, ms } = await timed(() => count());
      expect(result).toBeNull();
      expect(ms).toBeLessThan(30);
    }
    await wait(50);
  });

  it("never makes a request wait for Redis to come up, and tries again only now and then", async () => {
    await redis.stop();
    const from = Date.now();
    let slowest = 0;
    while (Date.now() - from < 500) {
      const { result, ms } = await timed(() => count());
      expect(result).toBeNull();
      slowest = Math.max(slowest, ms);
      await wait(2);
    }
    expect(slowest).toBeLessThan(30);
    expect(console.warn).toHaveBeenCalledTimes(1);

    redis = await startFakeRedis(redis.port);
    await untilCounting();
    expect(await count("a")).toEqual([1]);
  });

  it("never waits for a Redis that accepts the connection and then says nothing, and lets go of it", async () => {
    redis.frozen = true;
    const { result, ms } = await timed(() => count());
    expect(result).toBeNull();
    expect(ms).toBeLessThan(30);
    await vi.waitFor(() => expect(redis.connections()).toBe(1));
    // Given up on after connectMs; nothing asks again here, so no second connection replaces it.
    await vi.waitFor(() => expect(redis.connections()).toBe(0), { timeout: 1_000 });

    redis.frozen = false;
    await wait(SHORT.retryMs);
    await untilCounting();
  });

  it("waits only a moment when Redis freezes, then leaves it alone, then returns to it", async () => {
    await untilCounting();
    redis.frozen = true;
    const burst = await timed(() => Promise.all(Array.from({ length: 20 }, () => count())));
    expect(burst.result.every((totals) => totals === null)).toBe(true);
    expect(burst.ms).toBeLessThan(SHORT.answerMs + 60);

    const next = await timed(() => count());
    expect(next.result).toBeNull();
    expect(next.ms).toBeLessThan(30);
    expect(console.warn).toHaveBeenCalledTimes(1);

    redis.frozen = false;
    await untilCounting();
    expect(redis.connections()).toBe(1);
  });

  it("counts alone while Redis restarts, and together again after", async () => {
    await untilCounting();
    const pending = Promise.all(Array.from({ length: 20 }, () => count("a")));
    await redis.stop();
    await pending; // Whatever was on its way ends, with or without an answer.
    expect(await count("a")).toBeNull();

    redis = await startFakeRedis(redis.port);
    await untilCounting();
    expect(await count("a")).toEqual([1]);
  });

  it("counts alone while Redis refuses, and reconnects only now and then", async () => {
    await untilCounting();
    redis.refuseWith = "OOM command not allowed when used memory > 'maxmemory'.";
    const from = Date.now();
    while (Date.now() - from < SHORT.retryMs * 3) {
      expect(await count()).toBeNull();
      await wait(2);
    }
    expect(redis.accepted).toBeGreaterThan(1);
    expect(redis.accepted).toBeLessThanOrEqual(5);
    // One line for the whole outage, however often it reconnected, and it says why.
    expect(console.warn).toHaveBeenCalledTimes(1);
    expect(vi.mocked(console.warn).mock.calls[0]!.join(" ")).toContain("OOM");

    redis.refuseWith = null;
    await untilCounting();
  });

  it("uses an answer that arrived while this server was too busy to read it", async () => {
    await untilCounting();
    redis.onAnswered = () => {
      redis.onAnswered = null;
      // The answer is sent; from here this server is stuck on something else for far too long.
      const until = performance.now() + SHORT.answerMs * 3;
      while (performance.now() < until);
    };
    expect(await count("busy")).toEqual([1]);
    expect(console.warn).not.toHaveBeenCalled();
  });

  it("does not blame Redis when this server was too busy to even send the question", async () => {
    await untilCounting();
    const asked = count("busy");
    const until = performance.now() + SHORT.answerMs * 3;
    while (performance.now() < until); // Before the question leaves: it is sent a turn later.
    expect(await asked).toEqual([1]);
    expect(console.warn).not.toHaveBeenCalled();
  });

  it("says once when it starts counting together", async () => {
    connectSharedCounts();
    await vi.waitFor(() => expect(console.log).toHaveBeenCalledTimes(1));
    await count();
    await count();
    expect(console.log).toHaveBeenCalledTimes(1);
    expect(vi.mocked(console.log).mock.calls[0]![0]).toContain("together");
  });
});
