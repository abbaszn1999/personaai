import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("google-auth-library", () => ({
  GoogleAuth: class {
    async getClient() {
      return { getAccessToken: async () => ({ token: "provisioner-token" }) };
    }
  },
}));

import { readBusiestSearchMinute, readSearchLimit, resetLimitsAuthForTests } from "./limits";

const calls: { url: string; headers: Record<string, string> }[] = [];
const saved = { ...process.env };

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

beforeEach(() => {
  calls.length = 0;
  resetLimitsAuthForTests();
  process.env.ACS_PROVISIONER_CLIENT_EMAIL = "persona-provisioner@control.iam.gserviceaccount.com";
  process.env.ACS_PROVISIONER_PRIVATE_KEY = "key";
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init: RequestInit) => {
      calls.push({ url, headers: { ...(init.headers as Record<string, string>) } });
      if (url.includes("cloudquotas.googleapis.com")) return json({ dimensionsInfos: [{ details: { value: "300" } }] });
      if (url.includes("monitoring.googleapis.com")) {
        return json({ timeSeries: [{ points: [{ value: { int64Value: "41" } }, { value: { int64Value: "212" } }, { value: { doubleValue: 7 } }] }] });
      }
      throw new Error(`unexpected call ${url}`);
    }),
  );
});

afterEach(() => {
  process.env = { ...saved };
  vi.unstubAllGlobals();
});

describe("search limit readings", () => {
  it("bills the busiest-minute reading to the store's own project, as Monitoring refuses the control project", async () => {
    await expect(readBusiestSearchMinute("ps-abc123")).resolves.toBe(212);
    expect(calls).toHaveLength(1);
    expect(calls[0].url).toContain("monitoring.googleapis.com/v3/projects/ps-abc123/timeSeries?");
    expect(calls[0].headers["x-goog-user-project"]).toBe("ps-abc123");
  });

  it("reads the search limit billed to the login's own project", async () => {
    await expect(readSearchLimit("ps-abc123")).resolves.toBe(300);
    expect(calls[0].url).toContain("/projects/ps-abc123/locations/global/services/retail.googleapis.com/quotaInfos/");
    expect(calls[0].headers["x-goog-user-project"]).toBeUndefined();
  });

  it("answers null when Google refuses, rather than throwing", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => json({ error: { message: "billing" } }, 403)));
    vi.spyOn(console, "warn").mockImplementation(() => {});
    await expect(readBusiestSearchMinute("ps-abc123")).resolves.toBeNull();
  });

  it("calls nothing without the provisioner login", async () => {
    delete process.env.ACS_PROVISIONER_CLIENT_EMAIL;
    await expect(readSearchLimit("ps-abc123")).resolves.toBeNull();
    expect(calls).toHaveLength(0);
  });
});
