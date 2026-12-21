import { addSharedCounts } from "@/lib/rate-limit/shared-counts";

/**
 * Request limits for the public `/api/embed/*` routes, in two layers:
 *
 * - per caller (the signed-in shopper's session, or the internet address when the request carries no
 *   session), so one browser — or one script holding a scraped embed token — cannot hammer a store;
 * - per store (embed token), a ceiling high enough for real traffic that still caps what any number
 *   of callers can cost the merchant in a minute.
 *
 * An address is not a person: a mall's Wi-Fi or a mobile network puts many shoppers behind one, and
 * heartbeats, cart adds and sales events are all sent without a session. Addresses therefore get a
 * larger budget than a shopper does.
 *
 * Kinds are budgeted separately. Telemetry (the 15-second heartbeat, analytics events) used to share
 * one 20-requests-a-minute budget per store with chat and try-on, so a handful of shoppers merely
 * having the widget open locked every one of them out of the paid features.
 *
 * Counted across all servers through Redis, or per server while Redis gives no answer (see
 * `rate-limit/shared-counts.ts`). The hard limit on spend is the merchant's wallet either way.
 */
export type EmbedRequestKind = "paid" | "standard" | "telemetry" | "auth";

export interface EmbedCaller {
  key: string;
  /** Known only by internet address, which many shoppers can share. */
  byAddress: boolean;
  /** The internet address of a caller known by its session, counted too: a session token is not
   *  checked before the limits, so a script sending a new made-up token with every request would
   *  otherwise be held back by nothing but the store's ceiling. */
  address?: string;
}

interface BucketLimit {
  burst: number;
  perMinute: number;
}

interface Budget {
  shopper: BucketLimit;
  address: BucketLimit;
  store: BucketLimit;
}

function envNumber(name: string, fallback: number): number {
  const value = Number(process.env[name]);
  return Number.isFinite(value) && value > 0 ? value : fallback;
}

function budgetFor(kind: EmbedRequestKind): Budget {
  switch (kind) {
    // Chat turns, image generation, live try-on tokens. Refused without a session anyway.
    case "paid": {
      const perMinute = envNumber("EMBED_STORE_PAID_PER_MINUTE", 6_000);
      return {
        shopper: { burst: 20, perMinute: 30 },
        address: { burst: 60, perMinute: 120 },
        store: { burst: Math.ceil(perMinute / 2), perMinute },
      };
    }
    // Cart writes, profile reads and edits.
    case "standard":
      return {
        shopper: { burst: 60, perMinute: 120 },
        address: { burst: 240, perMinute: 480 },
        store: { burst: 5_000, perMinute: 15_000 },
      };
    // Heartbeats and analytics events. An open widget alone sends 4 a minute.
    case "telemetry":
      return {
        shopper: { burst: 30, perMinute: 60 },
        address: { burst: 300, perMinute: 600 },
        store: { burst: 20_000, perMinute: 80_000 },
      };
    // Shopper sign-in (which has its own per-email and per-address limits on top).
    case "auth":
      return {
        shopper: { burst: 10, perMinute: 20 },
        address: { burst: 40, perMinute: 80 },
        store: { burst: 1_000, perMinute: 3_000 },
      };
  }
}

interface Bucket {
  availableTokens: number;
  lastRefillAt: number;
}

function buckets(): Map<string, Bucket> {
  const holder = globalThis as typeof globalThis & { __personaEmbedBuckets?: Map<string, Bucket> };
  holder.__personaEmbedBuckets ??= new Map();
  return holder.__personaEmbedBuckets;
}

const MAX_TRACKED_BUCKETS = 100_000;

function takeHere(key: string, limit: BucketLimit, cost: number): boolean {
  const all = buckets();
  const now = Date.now();
  let bucket = all.get(key);
  if (!bucket) {
    if (all.size >= MAX_TRACKED_BUCKETS) {
      // Oldest first: Map keeps insertion order, and an idle bucket is a full one anyway.
      const oldest = all.keys().next().value;
      if (oldest !== undefined) all.delete(oldest);
    }
    bucket = { availableTokens: limit.burst, lastRefillAt: now };
    all.set(key, bucket);
  }
  const elapsedSeconds = (now - bucket.lastRefillAt) / 1000;
  bucket.availableTokens = Math.min(limit.burst, bucket.availableTokens + elapsedSeconds * (limit.perMinute / 60));
  bucket.lastRefillAt = now;
  if (bucket.availableTokens < cost) return false;
  bucket.availableTokens -= cost;
  return true;
}

async function take(key: string, limit: BucketLimit, cost: number): Promise<boolean> {
  const totals = await addSharedCounts([{ key: `embed:${key}`, windowMs: 60_000, cost }]);
  return totals ? totals[0]! <= limit.perMinute : takeHere(key, limit, cost);
}

/** True when the request may proceed. `caller` is who sent it, within the store. */
export async function allowEmbedRequest(
  embedToken: string,
  options: { kind?: EmbedRequestKind; caller?: EmbedCaller; cost?: number } = {},
): Promise<boolean> {
  const kind = options.kind ?? "standard";
  const cost = options.cost ?? 1;
  const caller = options.caller ?? { key: "anonymous", byAddress: true };
  const budget = budgetFor(kind);

  // The caller first: what one caller is refused must not use up the store's ceiling.
  if (!(await take(`${kind}:${embedToken}:${caller.key}`, caller.byAddress ? budget.address : budget.shopper, cost))) {
    return false;
  }
  // A session's address shares the budget of requests sent from it without one.
  if (!caller.byAddress && caller.address && !(await take(`${kind}:${embedToken}:${caller.address}`, budget.address, cost))) {
    return false;
  }
  return take(`${kind}:${embedToken}`, budget.store, cost);
}
