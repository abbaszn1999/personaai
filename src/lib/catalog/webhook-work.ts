/**
 * Shopify product webhooks, worked off in the background a few at a time per store.
 *
 * The webhook used to do all of its work before answering: look the product up, load the store's
 * sizing, write it to ACS and the mirror. A merchant's bulk edit fires one webhook per product, and
 * a thousand of them at once, each opening its own run of database calls, overwhelmed the database
 * and took it down mid-publish. Each also took far longer than the five seconds Shopify waits, so
 * Shopify counted them as failed and sent them again, adding to the load.
 *
 * Now the route answers as soon as the delivery is verified and hands the work here:
 *   - at most `CONCURRENCY` products per store are processed at a time;
 *   - a product updated again before its turn keeps only its latest payload (a bulk edit that
 *     touches one product five times is written once);
 *   - one product is never processed twice at once, so an older payload cannot overwrite a newer.
 *
 * Work still waiting is lost if the process stops. That is the same as a webhook Shopify never
 * delivered: the hourly reconcile compares every product against what ACS holds and writes whatever
 * a webhook missed.
 */

type Work = () => Promise<void>;

/** Products processed at the same time for one store. Each does a handful of database writes and
 *  one ACS write; two keeps a bulk edit moving without crowding out the store's other traffic. */
export const WEBHOOK_CONCURRENCY = 2;

interface StoreLane {
  /** Waiting work by product, in arrival order. A later delivery replaces an earlier one in place. */
  waiting: Map<string, Work>;
  /** Products being processed right now. */
  running: Set<string>;
}

function lanes(): Map<string, StoreLane> {
  const holder = globalThis as typeof globalThis & { __personaWebhookLanes?: Map<string, StoreLane> };
  holder.__personaWebhookLanes ??= new Map();
  return holder.__personaWebhookLanes;
}

function laneFor(connectionId: string): StoreLane {
  let lane = lanes().get(connectionId);
  if (!lane) {
    lane = { waiting: new Map(), running: new Set() };
    lanes().set(connectionId, lane);
  }
  return lane;
}

/** Queues one product's webhook work. Returns at once; the work runs in the background. */
export function scheduleWebhookWork(connectionId: string, productKey: string, work: Work): void {
  const lane = laneFor(connectionId);
  lane.waiting.set(productKey, work);
  pump(connectionId, lane);
}

function pump(connectionId: string, lane: StoreLane): void {
  while (lane.running.size < WEBHOOK_CONCURRENCY) {
    // The first waiting product that is not already being processed.
    const next = [...lane.waiting.keys()].find((key) => !lane.running.has(key));
    if (next === undefined) break;
    const work = lane.waiting.get(next)!;
    lane.waiting.delete(next);
    lane.running.add(next);
    void work()
      .catch((error) => console.error("[webhooks/shopify background]", connectionId, next, error))
      .finally(() => {
        lane.running.delete(next);
        if (lane.waiting.size === 0 && lane.running.size === 0) lanes().delete(connectionId);
        else pump(connectionId, lane);
      });
  }
}

/** For tests and diagnostics: how much is waiting and running for a store. */
export function webhookWorkDepth(connectionId: string): { waiting: number; running: number } {
  const lane = lanes().get(connectionId);
  return { waiting: lane?.waiting.size ?? 0, running: lane?.running.size ?? 0 };
}

/** Resolves once a store has nothing waiting or running. For tests. */
export async function webhookWorkIdle(connectionId: string): Promise<void> {
  for (;;) {
    const { waiting, running } = webhookWorkDepth(connectionId);
    if (waiting === 0 && running === 0) return;
    await new Promise((resolve) => setTimeout(resolve, 1));
  }
}
