import { describe, expect, it } from "vitest";
import { storeSyncMinute, storeSyncSlotAt } from "./schedule";

const HOUR = 60 * 60_000;
const at = (iso: string) => Date.parse(iso);

describe("a store's minute of the hour", () => {
  it("is the same every time for a store, and spreads stores over the hour", () => {
    const ids = Array.from({ length: 200 }, (_, index) => `00000000-0000-4000-8000-${String(index).padStart(12, "0")}`);
    expect(ids.map(storeSyncMinute)).toEqual(ids.map(storeSyncMinute));
    const minutes = new Set(ids.map(storeSyncMinute));
    expect(Math.min(...minutes)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...minutes)).toBeLessThan(60);
    // 200 stores over 60 minutes: nearly every minute has one.
    expect(minutes.size).toBeGreaterThan(50);
  });
});

describe("when a store's sync is recorded", () => {
  const store = "d8bc2a24-00e6-4bbd-a05c-757fdc5eaa31";
  const minute = storeSyncMinute(store);

  it("is the store's minute nearest to now, never more than half an hour away", () => {
    for (let step = 0; step < 120; step += 1) {
      const now = at("2026-12-21T10:00:00Z") + step * 60_000 + 17_000;
      const slot = storeSyncSlotAt(store, now);
      expect(new Date(slot).getUTCMinutes()).toBe(minute);
      expect(new Date(slot).getUTCSeconds()).toBe(0);
      expect(Math.abs(slot - now)).toBeLessThanOrEqual(HOUR / 2);
    }
  });

  it("puts a store that synced off its minute back on it, with its syncs at least half an hour apart", () => {
    let now = at("2026-12-21T10:04:00Z");
    const starts: number[] = [];
    for (let hour = 0; hour < 4; hour += 1) {
      starts.push(now);
      // Due an hour after the recorded time, and started a minute or so after falling due.
      now = storeSyncSlotAt(store, now) + HOUR + 70_000;
    }
    for (let index = 1; index < starts.length; index += 1) {
      expect(starts[index]! - starts[index - 1]!).toBeGreaterThanOrEqual(HOUR / 2);
    }
    expect(starts.slice(1).map((start) => new Date(start).getUTCMinutes())).toEqual(
      starts.slice(1).map(() => (minute + 1) % 60),
    );
  });
});
