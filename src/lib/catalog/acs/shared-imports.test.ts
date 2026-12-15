import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const reserveRateSlot = vi.fn<(...args: unknown[]) => Promise<number | null>>(async () => 0);
vi.mock("@/lib/db/background-jobs", () => ({ reserveRateSlot: (...args: unknown[]) => reserveRateSlot(...args) }));
vi.mock("./auth", () => ({ getAcsAccessToken: async () => "test-token" }));

const { acquireImportSlot, resetImportSlotsForTests } = await import("./client");

beforeEach(() => {
  reserveRateSlot.mockReset().mockResolvedValue(0);
  resetImportSlotsForTests();
  vi.stubEnv("BACKGROUND_JOBS", "workflows");
  vi.stubEnv("ACS_IMPORTS_PER_MINUTE", "2");
});

afterEach(() => {
  resetImportSlotsForTests();
  vi.unstubAllEnvs();
  vi.useRealTimers();
});

// Jobs on separate machines cannot see each other's imports, so they take turns from the database.
describe("acquireImportSlot with jobs on Workflows", () => {
  it("waits for its turn in the allowance every machine shares", async () => {
    reserveRateSlot.mockResolvedValue(40);
    const before = performance.now();
    await acquireImportSlot();
    expect(performance.now() - before).toBeGreaterThanOrEqual(35);
    expect(reserveRateSlot).toHaveBeenCalledWith("acs-imports", 90, 5);
  });

  it("is not held by this machine's own ceiling", async () => {
    await Promise.all([1, 2, 3, 4].map(() => acquireImportSlot()));
    expect(reserveRateSlot).toHaveBeenCalledTimes(4);
  });

  it("falls back to its own ceiling when the database does not answer", async () => {
    reserveRateSlot.mockResolvedValue(null);
    let granted = 0;
    for (let i = 0; i < 3; i++) void acquireImportSlot().then(() => (granted += 1));
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(granted).toBe(2);
  });

  it("does not ask the database when jobs run in-process", async () => {
    vi.stubEnv("BACKGROUND_JOBS", "");
    await acquireImportSlot();
    expect(reserveRateSlot).not.toHaveBeenCalled();
  });
});
