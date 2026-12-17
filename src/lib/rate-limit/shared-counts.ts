import { createHash } from "node:crypto";
import { createClient, MultiErrorReply } from "redis";

/**
 * Counts that all servers share, kept in Redis (`REDIS_URL`, a Render Key Value instance), so running
 * more servers does not multiply the rate limits.
 *
 * A limit must never be what stops the app. A request never waits for a connection, waits at most
 * `answerMs` for an answer, and gets `null` whenever there is none; the caller then counts on its own
 * server, exactly as without Redis. After any trouble the connection is dropped and Redis is left
 * alone for `retryMs`, so a frozen Redis costs a few requests a moment and the rest nothing.
 */
export interface SharedCount {
  key: string;
  /** How long a count lasts, from the first one. */
  windowMs: number;
  cost?: number;
}

/** Connecting may take long: nothing waits for it, and a server that is starting is busy for seconds. */
const TIMING = { answerMs: 250, tcpMs: 8_000, connectMs: 10_000, retryMs: 10_000 };
/** `answerMs` is waited in this many parts. */
const PARTS = 5;

type Client = ReturnType<typeof createClient>;

interface Shared {
  client: Client | null;
  retryAt: number;
  /** Logged when it changes, not on every request. */
  counting: "together" | "alone" | null;
  timing: typeof TIMING;
}

/** On globalThis because Next.js may load this module once per route, and every copy would open a
 *  connection of its own; a small Redis allows few of them. */
function shared(): Shared {
  const holder = globalThis as typeof globalThis & { __personaSharedCounts?: Shared };
  return (holder.__personaSharedCounts ??= { client: null, retryAt: 0, counting: null, timing: TIMING });
}

/** Connects in the background if it is time to. Never waits and never throws. */
export function connectSharedCounts(): void {
  const url = process.env.REDIS_URL;
  const state = shared();
  if (!url || state.client || Date.now() < state.retryAt) return;

  let client: Client;
  try {
    client = createClient({
      url,
      // When to connect again is decided here, and a command never queues for a connection.
      disableOfflineQueue: true,
      socket: { connectTimeout: state.timing.tcpMs, reconnectStrategy: false },
    });
  } catch (error) {
    drop(null, error); // A mistyped REDIS_URL.
    return;
  }
  state.client = client;
  // Must stay attached: an "error" event nobody listens to ends the process.
  client.on("error", (error: unknown) => drop(client, error));

  const deadline = setTimeout(() => drop(client, new Error("no answer while connecting")), state.timing.connectMs);
  deadline.unref();
  client
    .connect()
    // Proves that counting works before a shopper needs it, and logs it.
    .then(() => addSharedCounts([{ key: "connected", windowMs: 60_000 }]))
    .catch((error: unknown) => drop(client, error))
    .finally(() => clearTimeout(deadline));
}

/** Adds to every count in one round trip and returns the new totals, or null when Redis gave none. */
export async function addSharedCounts(counts: readonly SharedCount[]): Promise<number[] | null> {
  connectSharedCounts();
  const { client } = shared();
  if (!client?.isReady) return null;

  try {
    const batch = client.multi();
    for (const { key, windowMs, cost = 1 } of counts) {
      const name = redisKey(key);
      batch.incrBy(name, cost);
      // NX: only a count without an end gets one, so later counts never push the window back.
      batch.pExpire(name, windowMs, "NX");
    }
    const replies: readonly unknown[] = await inTime(batch.exec());
    const totals = counts.map((_, index) => Number(replies[index * 2]));
    if (!totals.every(Number.isFinite)) throw new Error("unexpected answer");
    report("together");
    return totals;
  } catch (error) {
    drop(client, error);
    return null;
  }
}

/** Hashed because a key holds an email or an address, and is as long as whatever the caller typed. */
function redisKey(key: string): string {
  return `persona:rl:${createHash("sha256").update(key).digest("hex").slice(0, 32)}`;
}

/**
 * Waits in parts, so that only time in which this server could have read an answer counts. A server busy
 * with something else for a second has not given Redis a second: the question may not even be sent yet.
 */
async function inTime<T>(work: Promise<T>): Promise<T> {
  const { answerMs } = shared().timing;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const tooLate = new Promise<never>((_, reject) => {
    let left = PARTS;
    const wait = () => {
      timer = setTimeout(() => {
        left -= 1;
        if (left > 0) wait();
        else reject(new Error(`no answer in ${answerMs} ms`));
      }, answerMs / PARTS);
    };
    wait();
  });
  try {
    return await Promise.race([work, tooLate]);
  } finally {
    clearTimeout(timer);
  }
}

function drop(client: Client | null, error: unknown): void {
  const state = shared();
  if (state.client !== client) return; // Already dropped, for an earlier sign of the same trouble.
  state.client = null;
  state.retryAt = Date.now() + state.timing.retryMs;
  try {
    client?.destroy();
  } catch {
    // It had already closed itself.
  }
  report("alone", error);
}

function report(counting: "together" | "alone", error?: unknown): void {
  const state = shared();
  if (state.counting === counting) return;
  state.counting = counting;
  if (counting === "together") {
    console.log("[rate limits] counting together with the other servers through Redis");
    return;
  }
  console.warn("[rate limits] Redis is not answering; this server counts on its own until it does:", reason(error));
}

function reason(error: unknown): unknown {
  // Says only how many commands failed; why is in the answers themselves.
  if (error instanceof MultiErrorReply) return error.errors().next().value?.message ?? error.message;
  return error instanceof Error ? error.message || error.name : error;
}

/** Test hook: a fresh server, with shorter waits. */
export function resetSharedCountsForTests(timing: Partial<typeof TIMING> = {}): void {
  const state = shared();
  const { client } = state;
  Object.assign(state, { client: null, retryAt: 0, counting: null, timing: { ...TIMING, ...timing } });
  try {
    client?.destroy();
  } catch {
    // It had already closed itself.
  }
}
