import { readMirrorDocumentPages } from "@/lib/catalog/acs/mirror";
import { readConnectionCatalogPages } from "@/lib/catalog/acs/stage-five-listing";
import { isAcsConfigured } from "@/lib/catalog/acs/config";
import { getStoreConnectionById } from "@/lib/db/store-connections";
import { brandFamilyKey } from "@/lib/sizing/brand-mapping";
import {
  getPersonaPathConfig,
  listStalePersonaPathConfigIds,
  markPersonaPathConfigFresh,
  markPersonaPathConfigStale,
  savePersonaPathConfig,
  updatePersonaPathConfigData,
} from "@/lib/db/persona-path-configs";
import { PERSONA_TAXONOMY_VERSION } from "@/modules/store/mapping/persona-taxonomy";
import { createPathConfigBuilder, pathConfigFingerprint, type BuildPathConfigOptions } from "./build";
import type { PersonaPathConfig } from "./types";
import { renderPathConfig } from "./render";
import { trackBackgroundWork } from "@/lib/runtime/background-work";

export interface RebuildResult {
  connectionId: string;
  changed: boolean;
  leafCount: number;
  inStock: number;
}

/** Rebuilds already in flight, so a settle, a reconcile tick and a chat turn cannot start three
 *  full catalog walks for the same store at once. */
const inFlight = new Map<string, Promise<RebuildResult | null>>();

/** When each store's last rebuild failed, in this process; cleared by a success. */
const recentFailures = new Map<string, number>();
const FAILURE_COOLDOWN_MS = 5 * 60 * 1000;

/** The config of the store's ACS documents: from its mirror when that is trusted, otherwise a walk
 *  of the shared catalog, which also reconciles the mirror for the next rebuild. A database too busy
 *  to answer throws rather than walking, and the rebuild is retried later. Read a page at a time
 *  either way: a large store's documents do not fit in memory together. */
async function buildFromCatalog(connectionId: string, options: BuildPathConfigOptions): Promise<PersonaPathConfig> {
  const fromMirror = createPathConfigBuilder(options);
  if (await readMirrorDocumentPages(connectionId, (page) => fromMirror.add(page))) return fromMirror.finish();
  // The mirror is not trusted, or holds a row without its document: start over from ACS.
  const fromAcs = createPathConfigBuilder(options);
  await readConnectionCatalogPages(connectionId, (page) => fromAcs.add(page));
  return fromAcs.finish();
}

/**
 * Rebuilds one store's path config from its ACS documents, with its brands grouped the way the
 * store's brand mapping groups them.
 *
 * An unchanged fingerprint leaves the row alone. A change only validation can see (sizes) rewrites
 * the config but keeps the Gemini cache, since the cached prefix is the unchanged text; only a
 * change in the text itself drops the cache.
 */
export function rebuildPersonaPathConfig(connectionId: string): Promise<RebuildResult | null> {
  const existing = inFlight.get(connectionId);
  if (existing) return existing;
  // A rebuild that just failed (ACS throttling, a timed-out read) is not retried by every chat
  // turn in the next minutes: that would only add load to whatever made it fail.
  const failedAt = recentFailures.get(connectionId);
  if (failedAt !== undefined && Date.now() - failedAt < FAILURE_COOLDOWN_MS) return Promise.resolve(null);

  const run = (async (): Promise<RebuildResult | null> => {
    if (!isAcsConfigured()) return null;
    const connection = await getStoreConnectionById(connectionId);
    const mapping = connection?.sizingBrandMapping;
    const config = await buildFromCatalog(
      connectionId,
      mapping ? { brandFamily: (brand) => brandFamilyKey(brand, mapping) } : {},
    );
    const renderedText = renderPathConfig(config);
    const fingerprint = pathConfigFingerprint(renderedText, PERSONA_TAXONOMY_VERSION, config);
    const leafCount = config.nodes.filter((node) => node.level === "leaf").length;

    recentFailures.delete(connectionId);
    const stored = await getPersonaPathConfig(connectionId);
    if (stored && stored.fingerprint === fingerprint) {
      if (stored.staleAt) await markPersonaPathConfigFresh(connectionId);
      return { connectionId, changed: false, leafCount, inStock: config.inStock };
    }

    const input = { connectionId, config, renderedText, fingerprint, taxonomyVersion: PERSONA_TAXONOMY_VERSION };
    if (stored && stored.renderedText === renderedText) await updatePersonaPathConfigData(input);
    else await savePersonaPathConfig(input);
    console.log(`[path-config] rebuilt ${connectionId}: ${leafCount} leaves, ${config.inStock} in stock`);
    return { connectionId, changed: true, leafCount, inStock: config.inStock };
  })()
    .catch(async (error) => {
      console.error("[path-config rebuild]", connectionId, error);
      recentFailures.set(connectionId, Date.now());
      // The stored config is now known to be out of date: flag it, so the next chat turn or the
      // hourly reconcile tries again instead of the agent reading the old one indefinitely.
      try {
        await markPersonaPathConfigStale(connectionId);
      } catch (markError) {
        console.error("[path-config rebuild] could not flag stale", connectionId, markError);
      }
      return null;
    })
    .finally(() => inFlight.delete(connectionId));

  inFlight.set(connectionId, run);
  return run;
}

/** Fire-and-forget variant for request paths that must not wait on a catalog walk. */
export function scheduleRebuildPersonaPathConfig(connectionId: string): void {
  trackBackgroundWork(rebuildPersonaPathConfig(connectionId));
}

const SOON_MS = 30_000;
const soon = new Map<string, ReturnType<typeof setTimeout>>();

/**
 * Flags the store's config stale and rebuilds it shortly after, once a burst of changes (a bulk
 * edit firing one webhook per product) has gone quiet. The flag stays the guarantee: if this
 * process stops before the timer fires, the next chat turn or the hourly reconcile rebuilds it.
 */
export async function markPathConfigStale(connectionId: string): Promise<void> {
  // A rebuild already waiting means the row was flagged moments ago and nothing has cleared it since:
  // a bulk edit's thousand webhooks write the flag once, not a thousand times.
  if (!soon.has(connectionId)) await markPersonaPathConfigStale(connectionId);
  clearTimeout(soon.get(connectionId));
  const timer = setTimeout(() => {
    soon.delete(connectionId);
    scheduleRebuildPersonaPathConfig(connectionId);
  }, SOON_MS);
  timer.unref?.();
  soon.set(connectionId, timer);
}

const STALE_REBUILD_BATCH = 10;
const STALE_REBUILD_BUDGET_MS = 120_000;

/**
 * Drains stale rows, oldest first, until none are left or the time budget runs out — invoked from
 * the hourly reconcile cron. Each row is tried once per call, so one that keeps failing cannot
 * spin the loop.
 */
export async function rebuildStalePathConfigs(budgetMs = STALE_REBUILD_BUDGET_MS): Promise<RebuildResult[]> {
  const deadline = Date.now() + budgetMs;
  const attempted = new Set<string>();
  const results: RebuildResult[] = [];
  while (Date.now() < deadline) {
    const ids = (await listStalePersonaPathConfigIds(attempted.size + STALE_REBUILD_BATCH)).filter(
      (id) => !attempted.has(id)
    );
    if (ids.length === 0) break;
    for (const id of ids) {
      if (Date.now() >= deadline) break;
      attempted.add(id);
      const result = await rebuildPersonaPathConfig(id);
      if (result) results.push(result);
    }
  }
  return results;
}
