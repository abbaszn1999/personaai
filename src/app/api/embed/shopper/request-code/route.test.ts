import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const codes = vi.hoisted(() => ({
  latest: null as { id: string; createdAt: string } | null,
  getLatestShopperLoginCode: vi.fn(),
  createShopperLoginCode: vi.fn(async () => {}),
  consumeShopperLoginCode: vi.fn(async () => {}),
}));
const sendShopperLoginCode = vi.hoisted(() => vi.fn(async () => true));
vi.mock("@/lib/db/shopper-accounts", () => codes);
vi.mock("@/lib/shopper-auth/email", () => ({ sendShopperLoginCode }));
vi.mock("@/lib/shopper-auth/session", () => ({ extractBearerToken: () => null, resolveShopperSession: vi.fn() }));
vi.mock("@/lib/db/workspaces", () => ({
  getWorkspaceByEmbedToken: vi.fn(async (token: string) => ({
    workspaceId: token,
    embedEnabled: true,
    branding: { agentName: "Persona" },
  })),
}));

import { POST } from "./route";

let claims = 0;

function ask(from: { email?: string; address?: string; store?: string } = {}): Promise<Response> {
  return POST(
    new NextRequest("http://localhost/api/embed/shopper/request-code", {
      method: "POST",
      // As a script would: someone new in every request, by its own account.
      headers: { "true-client-ip": from.address ?? "203.0.113.1", "x-forwarded-for": `198.51.100.${(claims += 1) % 256}` },
      body: JSON.stringify({ embedToken: from.store ?? "store-1", email: from.email ?? "a@example.com" }),
    }),
  );
}

/** The real limiter runs here: a route that forgets to await it would allow everything. */
describe("POST /api/embed/shopper/request-code", () => {
  beforeEach(() => {
    vi.stubEnv("REDIS_URL", "");
    const server = globalThis as { __personaAttempts?: Map<string, unknown>; __personaEmbedBuckets?: Map<string, unknown> };
    server.__personaAttempts?.clear();
    server.__personaEmbedBuckets?.clear();
    vi.clearAllMocks();
    codes.latest = null;
    codes.getLatestShopperLoginCode.mockImplementation(async () => codes.latest);
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
  });

  it("emails at most five codes an hour to one inbox", async () => {
    for (let index = 0; index < 5; index += 1) expect((await ask({ address: `203.0.113.${index}` })).status).toBe(200);
    expect((await ask({ address: "203.0.113.200" })).status).toBe(429);
    expect(sendShopperLoginCode).toHaveBeenCalledTimes(5);
    expect((await ask({ email: "b@example.com", address: "203.0.113.200" })).status).toBe(200);
  });

  it("does not count a tap that came too soon, so an impatient shopper keeps their codes", async () => {
    expect((await ask()).status).toBe(200);
    codes.latest = { id: "c-1", createdAt: new Date().toISOString() };
    for (let tap = 0; tap < 20; tap += 1) expect((await ask()).status).toBe(429);
    expect(sendShopperLoginCode).toHaveBeenCalledTimes(1);

    codes.latest = { id: "c-1", createdAt: new Date(Date.now() - 61_000).toISOString() };
    for (let index = 0; index < 4; index += 1) expect((await ask()).status).toBe(200);
    expect((await ask()).status).toBe(429);
  });

  it("lets a hundred shoppers behind one address in, per store, and stops a script after that", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    for (let index = 0; index < 100; index += 1) {
      vi.advanceTimersByTime(1_000); // Within the per-minute limit on sign-in requests.
      expect((await ask({ email: `shopper-${index}@example.com` })).status).toBe(200);
    }
    vi.advanceTimersByTime(60_000);
    expect((await ask({ email: "one-more@example.com" })).status).toBe(429);
    expect((await ask({ email: "one-more@example.com", store: "store-2" })).status).toBe(200);
    expect((await ask({ email: "one-more@example.com", address: "203.0.113.9" })).status).toBe(200);
  });
});
