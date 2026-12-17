import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { startFakeRedis, type FakeRedis } from "./__fixtures__/fake-redis";
import { allowAttempt, type AttemptLimit } from "./attempts";
import { addSharedCounts, resetSharedCountsForTests } from "./shared-counts";

const THREE: AttemptLimit = { max: 3, windowMs: 60_000 };

type Holder = typeof globalThis & { __personaAttempts?: Map<string, unknown>; __personaSharedCounts?: unknown };
const server = globalThis as Holder;

async function attempts(times: number, key: string, limit = THREE): Promise<boolean[]> {
  const results: boolean[] = [];
  for (let index = 0; index < times; index += 1) results.push(await allowAttempt([key, limit]));
  return results;
}

async function untilCounting(): Promise<void> {
  await vi.waitFor(async () => expect(await addSharedCounts([{ key: "warm-up", windowMs: 1_000 }])).not.toBeNull());
}

beforeEach(() => {
  vi.stubEnv("REDIS_URL", "");
  vi.spyOn(console, "log").mockImplementation(() => {});
  vi.spyOn(console, "warn").mockImplementation(() => {});
  server.__personaAttempts?.clear();
  resetSharedCountsForTests();
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("allowAttempt on one server", () => {
  it("allows up to the limit and refuses after it", async () => {
    expect(await attempts(5, "a")).toEqual([true, true, true, false, false]);
    expect(await attempts(1, "someone else")).toEqual([true]);
  });

  it("refuses when any of several limits is reached, and counts the attempt against all of them", async () => {
    const many: AttemptLimit = { max: 100, windowMs: 60_000 };
    for (let index = 0; index < 3; index += 1) await allowAttempt(["email", THREE], ["address", many]);
    expect(await allowAttempt(["email", THREE], ["address", many])).toBe(false);
    expect(await allowAttempt(["address", { max: 5, windowMs: 60_000 }])).toBe(true);
    expect(await allowAttempt(["address", { max: 5, windowMs: 60_000 }])).toBe(false);
  });

  it("starts over when the window ends, however often it was tried meanwhile", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    await attempts(10, "a");
    vi.advanceTimersByTime(59_000);
    expect(await attempts(1, "a")).toEqual([false]);
    vi.advanceTimersByTime(2_000);
    expect(await attempts(4, "a")).toEqual([true, true, true, false]);
  });

  it("does not grow without end, and forgets the oldest first", async () => {
    await attempts(3, "first");
    await attempts(3, "recent");
    for (let index = 0; index < 49_999; index += 1) await allowAttempt([`flood-${index}`, THREE]);
    expect(server.__personaAttempts!.size).toBe(50_000);
    expect(await attempts(1, "recent")).toEqual([false]);
    expect(await attempts(1, "first")).toEqual([true]);
  });
});

describe("allowAttempt across servers", () => {
  let redis: FakeRedis;
  beforeEach(async () => {
    redis = await startFakeRedis();
    vi.stubEnv("REDIS_URL", redis.url);
    resetSharedCountsForTests({ answerMs: 60, retryMs: 100 });
  });
  afterEach(async () => {
    resetSharedCountsForTests();
    await redis.stop();
  });

  /** Another web server: the same code with a memory and a connection of its own. */
  async function onAnotherServer<T>(work: () => Promise<T>): Promise<T> {
    const here = { attempts: server.__personaAttempts, shared: server.__personaSharedCounts };
    server.__personaAttempts = undefined;
    server.__personaSharedCounts = undefined;
    try {
      await untilCounting();
      return await work();
    } finally {
      resetSharedCountsForTests();
      server.__personaAttempts = here.attempts;
      server.__personaSharedCounts = here.shared;
    }
  }

  it("holds one limit between them", async () => {
    await untilCounting();
    expect(await attempts(2, "a")).toEqual([true, true]);
    expect(await onAnotherServer(() => attempts(2, "a"))).toEqual([true, false]);
    expect(await attempts(1, "a")).toEqual([false]);
  });

  it("is not reset by a deploy, which replaces every server", async () => {
    await untilCounting();
    await attempts(3, "a");
    expect(await onAnotherServer(() => attempts(1, "a"))).toEqual([false]);
  });

  it("goes on limiting, per server, while Redis is gone", async () => {
    await untilCounting();
    await redis.stop();
    expect(await attempts(5, "a")).toEqual([true, true, true, false, false]);
    redis = await startFakeRedis(redis.port);
  });
});
