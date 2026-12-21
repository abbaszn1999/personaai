import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { startFakeRedis, type FakeRedis } from "@/lib/rate-limit/__fixtures__/fake-redis";
import { addSharedCounts, resetSharedCountsForTests } from "@/lib/rate-limit/shared-counts";
import { allowEmbedRequest, type EmbedCaller, type EmbedRequestKind } from "./rate-limiter";

const shopper = (key: string): EmbedCaller => ({ key, byAddress: false });
const address = (key: string): EmbedCaller => ({ key, byAddress: true });

async function allowedOf(times: number, kind: EmbedRequestKind, caller: EmbedCaller, token = "tok"): Promise<number> {
  let allowed = 0;
  for (let index = 0; index < times; index += 1) if (await allowEmbedRequest(token, { kind, caller })) allowed += 1;
  return allowed;
}

function forgetLocalCounts(): void {
  (globalThis as { __personaEmbedBuckets?: Map<string, unknown> }).__personaEmbedBuckets?.clear();
}

beforeEach(() => {
  vi.stubEnv("REDIS_URL", "");
  vi.spyOn(console, "log").mockImplementation(() => {});
  vi.spyOn(console, "warn").mockImplementation(() => {});
  forgetLocalCounts();
  resetSharedCountsForTests();
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("allowEmbedRequest without a shared store", () => {
  it("stops one shopper past their burst while other shoppers of the store carry on", async () => {
    expect(await allowedOf(21, "paid", shopper("a"))).toBe(20);
    expect(await allowedOf(1, "paid", shopper("b"))).toBe(1);
  });

  it("lets a store's ceiling be raised for its traffic", async () => {
    vi.stubEnv("EMBED_STORE_PAID_PER_MINUTE", "4");
    const allowed: boolean[] = [];
    for (let index = 0; index < 3; index += 1) {
      allowed.push(await allowEmbedRequest("small", { kind: "paid", caller: shopper(`c${index}`) }));
    }
    // A burst of half the per-minute ceiling: two shoppers through, the third stopped.
    expect(allowed).toEqual([true, true, false]);
  });
});

describe("allowEmbedRequest with Redis", () => {
  let redis: FakeRedis;
  beforeEach(async () => {
    redis = await startFakeRedis();
    vi.stubEnv("REDIS_URL", redis.url);
    resetSharedCountsForTests({ answerMs: 60, retryMs: 100 });
    await vi.waitFor(async () => expect(await addSharedCounts([{ key: "warm-up", windowMs: 1_000 }])).not.toBeNull());
  });
  afterEach(async () => {
    resetSharedCountsForTests();
    await redis.stop();
  });

  it("counts a shopper's requests wherever they land", async () => {
    expect(await allowedOf(25, "paid", shopper("a"))).toBe(25);
    forgetLocalCounts(); // The next ones land on another server, which has not seen this shopper.
    expect(await allowedOf(25, "paid", shopper("a"))).toBe(5);
    expect(await allowedOf(1, "paid", shopper("b"))).toBe(1);
  });

  it("gives an address, which many shoppers can share, more than one shopper", async () => {
    // Each open widget sends a heartbeat every 15 seconds, without a session: 150 of them at once.
    expect(await allowedOf(150 * 4, "telemetry", address("mall"))).toBe(600);
    expect(await allowedOf(1, "telemetry", address("mall"))).toBe(0);
    expect(await allowedOf(480, "standard", address("mall"))).toBe(480);
    expect(await allowedOf(80, "auth", address("mall"))).toBe(80);
  });

  it("does not let one caller use up the whole store", async () => {
    vi.stubEnv("EMBED_STORE_PAID_PER_MINUTE", "40");
    expect(await allowedOf(500, "paid", shopper("script"), "small")).toBe(30);
    expect(await allowedOf(10, "paid", shopper("real"), "small")).toBe(10);
    expect(await allowedOf(1, "paid", shopper("one more"), "small")).toBe(0);
  });

  // A session token is not checked before the limits: a script inventing a new one each time used to be
  // held back only by the store's ceiling.
  it("holds back a script that sends a new made-up token with every request, by its address", async () => {
    vi.stubEnv("EMBED_STORE_PAID_PER_MINUTE", "1000");
    let allowed = 0;
    for (let index = 0; index < 300; index += 1) {
      const fake: EmbedCaller = { key: `s:fake-${index}`, byAddress: false, address: "ip:script" };
      if (await allowEmbedRequest("small", { kind: "paid", caller: fake })) allowed += 1;
    }
    expect(allowed).toBe(120);
    // The store's real shoppers elsewhere carry on.
    expect(await allowedOf(10, "paid", { key: "s:real", byAddress: false, address: "ip:home" }, "small")).toBe(10);
  });

  it("lets shoppers signed in behind one address share that address's budget", async () => {
    let allowed = 0;
    for (let index = 0; index < 40; index += 1) {
      const signedIn: EmbedCaller = { key: `s:shopper-${index}`, byAddress: false, address: "ip:mall" };
      allowed += await allowedOf(15, "standard", signedIn);
    }
    expect(allowed).toBe(480);
  });

  it("goes on when Redis freezes mid-way", async () => {
    expect(await allowedOf(5, "paid", shopper("a"))).toBe(5);
    redis.frozen = true;
    const from = performance.now();
    expect(await allowedOf(20, "paid", shopper("a"))).toBe(20);
    expect(performance.now() - from).toBeLessThan(200);
  });
});
