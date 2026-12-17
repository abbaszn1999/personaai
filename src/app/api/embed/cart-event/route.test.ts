import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { hashVisitorSignal } from "@/lib/utils/internal-auth";

const recordCartEvent = vi.hoisted(() => vi.fn(async (event: { ipHash: string | null }) => void event));
vi.mock("@/lib/db/cart-events", () => ({ recordCartEvent }));
vi.mock("@/lib/embed/resolve", () => ({ resolveEmbedRequest: vi.fn(async () => ({ workspace: { workspaceId: "owner-1" }, shopper: null })) }));

import { POST } from "./route";

async function recordedAddress(headers: Record<string, string>): Promise<string | null> {
  const response = await POST(
    new NextRequest("http://localhost/api/embed/cart-event", {
      method: "POST",
      headers,
      body: JSON.stringify({ embedToken: "t", sessionId: "s", productId: "p", productName: "Shirt", price: 10, success: true }),
    }),
  );
  expect(response.status).toBe(200);
  return recordCartEvent.mock.lastCall![0].ipHash;
}

describe("POST /api/embed/cart-event", () => {
  beforeEach(() => vi.stubEnv("INTERNAL_JOB_SECRET", "secret"));
  afterEach(() => vi.unstubAllEnvs());

  it("records the address WooCommerce will store on the order, so the sale can be matched", async () => {
    const shopper = hashVisitorSignal("owner-1", "ip", "203.0.113.5");
    const claimed = { "x-forwarded-for": "198.51.100.7, 203.0.113.5" };
    expect(await recordedAddress({ ...claimed, "true-client-ip": "203.0.113.5" })).toBe(shopper);
    expect(await recordedAddress({ ...claimed, "cf-connecting-ip": "203.0.113.5" })).toBe(shopper);
  });

  it("records no address rather than a made-up one", async () => {
    expect(await recordedAddress({})).toBeNull();
  });
});
