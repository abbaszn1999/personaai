/**
 * A short-lived, in-process memory of each store's loaded sizing context (coverage, brand types and
 * every chart for its brands, a few MB for a large store).
 *
 * Without it every publish batch and every Shopify product webhook loaded the whole set again: a bulk
 * edit firing a thousand webhooks during a publish made the database serve thousands of copies of
 * the same charts and fall over. One load is now shared by everything that resolves sizing for that
 * store within the window, and concurrent callers wait on the same read instead of each starting one.
 *
 * Writes clear it (`forgetSizingContext`): a saved chart or coverage row is seen by the next resolve,
 * not after the window. The window only bounds how long a change made somewhere this process cannot
 * see (another instance) takes to arrive — the same 15 seconds the coverage memo already allows.
 */
import { isCacheDisabled } from "@/lib/utils/disable-cache";

export const SIZING_CONTEXT_MEMO_MS = 15_000;

interface Entry<T> {
  at: number;
  /** The settings the context was built from: a store whose brand mapping or size settings changed
   *  must not be served a context built from the old ones. */
  settingsKey: string;
  value: Promise<T>;
}

function memo<T>(): Map<string, Entry<T>> {
  const holder = globalThis as typeof globalThis & { __personaSizingContextMemo?: Map<string, Entry<unknown>> };
  holder.__personaSizingContextMemo ??= new Map();
  return holder.__personaSizingContextMemo as Map<string, Entry<T>>;
}

export async function rememberSizingContext<T>(
  connectionId: string,
  settingsKey: string,
  load: () => Promise<T>,
): Promise<T> {
  if (isCacheDisabled()) return load();
  const entries = memo<T>();
  const now = Date.now();
  const hit = entries.get(connectionId);
  if (hit && hit.settingsKey === settingsKey && now - hit.at <= SIZING_CONTEXT_MEMO_MS) return hit.value;

  // Expired entries for other stores are dropped here rather than on a timer, so an idle process
  // does not keep a large store's charts in memory.
  for (const [key, entry] of entries) if (now - entry.at > SIZING_CONTEXT_MEMO_MS) entries.delete(key);

  const entry: Entry<T> = { at: now, settingsKey, value: load() };
  entries.set(connectionId, entry);
  try {
    return await entry.value;
  } catch (error) {
    // A failed load is not remembered, so the next caller tries again.
    if (entries.get(connectionId) === entry) entries.delete(connectionId);
    throw error;
  }
}

/** Drops one store's remembered context, or every store's when no id is given (a shared chart
 *  serves many stores, so saving one clears them all). */
export function forgetSizingContext(connectionId?: string): void {
  if (connectionId === undefined) memo().clear();
  else memo().delete(connectionId);
}
