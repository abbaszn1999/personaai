/**
 * Work started without waiting for it, remembered until it ends.
 *
 * A web server lives on after the code that started such work returns. A background job's machine is
 * shut down the moment its job returns, which would cut the work off half-way, so the job waits for
 * everything here first (see `runBackgroundJob`).
 */
const pending = new Set<Promise<unknown>>();

export function trackBackgroundWork(work: Promise<unknown>): void {
  const tracked = work
    .catch((error) => console.error("[background work]", error))
    .finally(() => pending.delete(tracked));
  pending.add(tracked);
}

/** Resolves once nothing is left, including work started by the work being waited for. */
export async function settleBackgroundWork(): Promise<void> {
  while (pending.size > 0) await Promise.all(pending);
}
