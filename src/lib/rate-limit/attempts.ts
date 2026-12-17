import { addSharedCounts } from "./shared-counts";

/** At most `max` attempts in `windowMs`, counted from the first one. */
export interface AttemptLimit {
  max: number;
  windowMs: number;
}

export type AttemptCheck = [key: string, limit: AttemptLimit];

interface Counter {
  count: number;
  startedAt: number;
}

const MAX_TRACKED_KEYS = 50_000;

/** On globalThis because Next.js may load this module once per route. */
function counters(): Map<string, Counter> {
  const holder = globalThis as typeof globalThis & { __personaAttempts?: Map<string, Counter> };
  return (holder.__personaAttempts ??= new Map());
}

/**
 * Counts one attempt against every given key; false when any of them is over its limit. Counted across
 * all servers through Redis, or on this server alone while Redis gives no answer.
 *
 * Always await it: an unawaited call is a promise, which reads as "allowed".
 */
export async function allowAttempt(...checks: AttemptCheck[]): Promise<boolean> {
  const shared = await addSharedCounts(checks.map(([key, { windowMs }]) => ({ key: `attempt:${key}`, windowMs })));
  const totals = shared ?? checks.map(([key, { windowMs }]) => countHere(key, windowMs));
  return checks.every(([, { max }], index) => totals[index]! <= max);
}

function countHere(key: string, windowMs: number): number {
  const all = counters();
  const now = Date.now();
  const existing = all.get(key);
  if (existing && now - existing.startedAt <= windowMs) return ++existing.count;

  // Set anew rather than changed in place, so that the map stays ordered from the oldest window on.
  all.delete(key);
  if (all.size >= MAX_TRACKED_KEYS) all.delete(all.keys().next().value!);
  all.set(key, { count: 1, startedAt: now });
  return 1;
}
