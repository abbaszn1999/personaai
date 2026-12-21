import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { CatalogQueueMessage } from "@/lib/db/catalog-queue";
import type { CatalogSyncState } from "@/lib/db/catalog-sync-state";
import type { StoreConnectionRow } from "@/lib/db/store-connections";
import type { RawCatalogProduct } from "./sync-types";

/**
 * One store living through weeks of random changes, synced every hour by two merchants: one reads every
 * product each time, the other asks for what changed and reads everything once a day. What Google holds for
 * them has to be the same, but for what the store did not report, and that for a day at most.
 */
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const START = Date.parse("2026-12-01T00:00:00.000Z");

interface StoreProduct {
  price: number;
  note: string;
  collections: Set<string>;
  active: boolean;
  updatedAt: number;
  /** When it last changed without the store counting that as a change. */
  silentAt: number | null;
}

const store = {
  products: new Map<string, StoreProduct>(),
  /** When each collection was last edited, and whether its rules fill it or the merchant does. */
  collections: new Map<string, { editedAt: number; automatic: boolean }>(),
  /** The store's search shows a change this much later. */
  searchLagMs: 0,
  /** How many more questions the store answers before it fails one; null while it is well. */
  failsAfter: null as number | null,
};

/** Everything kept per merchant: the database tables and what Google was given. */
interface Merchant {
  connection: StoreConnectionRow;
  publishId: string;
  hashes: Map<string, string>;
  queue: CatalogQueueMessage[];
  state: CatalogSyncState;
  rechecks: Set<string>;
  /** The merchant's list of new products, and the ones they let into Google. */
  pending: Set<string>;
  letIn: Set<string>;
  google: Map<string, string>;
}
const merchants = new Map<string, Merchant>();
/** `picks` is filled by hand, the others by rules. */
const SELECTED = ["tops", "jeans", "picks"];
const ELSEWHERE = ["homeware", "sale"];
/** Where products are filed when they are made or edited; `picks` only gets them added by hand. */
const FILED = ["tops", "jeans", ...ELSEWHERE];
/** Products from other categories that nearly got onto a merchant's list of new products. */
const outside: string[] = [];
const of = (connectionId: string) => merchants.get(connectionId)!;

function storeCall(): void {
  if (store.failsAfter === null) return;
  if (store.failsAfter > 0) {
    store.failsAfter -= 1;
    return;
  }
  store.failsAfter = null;
  throw Object.assign(new Error("Internal error. Looks like something went wrong on our end."), { status: 200, transient: false });
}

function raw(id: string): RawCatalogProduct {
  const product = store.products.get(id)!;
  return {
    externalId: id, productGroupId: id, sku: null, title: id, description: null, brand: null, rawCategories: [],
    sourceCategoryIds: [...product.collections], price: product.price, currency: "USD", inStock: true, productUrl: null,
    imageUrl: `https://img/${id}`, images: [], variantOptions: {},
    customFields: { "field.status": product.active ? "ACTIVE" : "DRAFT", "metafield.note": product.note },
    updatedAt: new Date(product.updatedAt).toISOString(), variants: [],
  };
}

vi.mock("@/lib/shopify/client", () => ({
  getShopifyAccessToken: async () => "token",
  normalizeShopifyDomain: (url: string) => url,
  listShopifyCatalogIdsPage: async (
    _domain: string,
    _token: string,
    options: { categoryIds?: string[]; updatedAfter?: string; cursor?: string },
  ) => {
    storeCall();
    const PAGE = 3;
    const after = options.updatedAfter ? Date.parse(options.updatedAfter) : null;
    const ids = [...store.products]
      .filter(([, product]) => product.active)
      .filter(([, product]) => !options.categoryIds?.length || product.collections.has(options.categoryIds[0]!))
      .filter(([, product]) => after === null || (product.updatedAt > after && product.updatedAt <= Date.now() - store.searchLagMs))
      .map(([id]) => id)
      .sort();
    const from = Number(options.cursor ?? 0);
    return { ids: ids.slice(from, from + PAGE), nextCursor: from + PAGE < ids.length ? String(from + PAGE) : null };
  },
  listShopifyProductsByIds: async (_domain: string, _token: string, ids: string[]) => {
    storeCall();
    return ids.filter((id) => store.products.has(id)).map(raw);
  },
  listShopifyCollectionStates: async (_domain: string, _token: string, ids: string[]) => {
    storeCall();
    return ids.flatMap((id) => {
      const collection = store.collections.get(id);
      if (!collection) return [];
      const productsCount = [...store.products.values()].filter((product) => product.collections.has(id)).length;
      return [{ id, updatedAt: new Date(collection.editedAt).toISOString(), automatic: collection.automatic, productsCount }];
    });
  },
}));
vi.mock("@/lib/utils/crypto", () => ({ decodeCredentials: () => ({ clientId: "a", clientSecret: "b" }) }));
vi.mock("./timeout", () => ({ sleep: async () => {} }));
vi.mock("./path-config/rebuild", () => ({ rebuildStalePathConfigs: vi.fn() }));
// What leaves the store is retired the same way by both merchants: retire-gone.test.ts.
vi.mock("./retire-gone", () => ({ retireGoneProducts: async () => 0 }));
vi.mock("@/lib/db/session-usage", () => ({ findBillingGaps: vi.fn() }));

vi.mock("@/lib/db/catalog-queue", () => ({
  enqueueCatalogMessages: async (messages: CatalogQueueMessage[]) => {
    for (const message of messages) of(message.connectionId).queue.push(message);
    return messages.length;
  },
}));
vi.mock("@/lib/db/catalog-source-hashes", () => ({
  loadSourceHashes: async (id: string) => new Map(of(id).hashes),
  loadSourceHashesOf: async (id: string, ids: string[]) =>
    new Map(ids.flatMap((one) => (of(id).hashes.has(one) ? [[one, of(id).hashes.get(one)!] as const] : []))),
}));
vi.mock("@/lib/db/catalog-sync-state", () => ({
  loadCatalogSyncState: async (id: string) => ({ ...of(id).state }),
  saveCatalogSyncState: async (id: string, patch: Partial<CatalogSyncState>) => void Object.assign(of(id).state, patch),
  listSyncRechecks: async (id: string) => [...of(id).rechecks],
  clearSyncRechecks: async (id: string, ids: string[]) => ids.forEach((one) => of(id).rechecks.delete(one)),
}));
vi.mock("@/lib/db/sizing-runs", () => ({
  getAcsPublishStampId: async (id: string) => of(id).publishId,
  getPublishInProgress: async () => null,
}));
vi.mock("@/lib/db/store-connections", () => ({ updateCatalogSyncState: async () => true, listConnectedStores: async () => [] }));
vi.mock("@/lib/db/sync-new-products", () => ({
  listHeldSyncProductIds: async (id: string) => new Set(of(id).pending),
  markSyncProductsRemoved: async (id: string, ids: string[]) => ids.forEach((one) => of(id).pending.delete(one)),
}));
vi.mock("@/lib/sync/detect", () => {
  type Entry = { product: RawCatalogProduct; sourceCategoryIds: string[] };
  const known = (id: string) => new Set([...of(id).hashes.keys(), ...of(id).google.keys(), ...of(id).pending]);
  const newProductsAmong = (entries: Entry[], among: Set<string>) => entries.filter(({ product }) => !among.has(product.externalId));
  return {
    syncHoldActive: async () => true,
    loadKnownProductIds: async (id: string) => known(id),
    loadKnownProductIdsAmong: async (id: string, ids: string[]) => new Set(ids.filter((one) => known(id).has(one))),
    newProductsAmong,
    detectNewProducts: async (connection: { id: string }, entries: Entry[], _source: string, among: Set<string>) => {
      for (const { product, sourceCategoryIds } of entries) {
        if (!sourceCategoryIds.some((one) => SELECTED.includes(one))) outside.push(product.externalId);
      }
      const fresh = newProductsAmong(entries, among).map(({ product }) => product.externalId);
      fresh.forEach((one) => of(connection.id).pending.add(one));
      return { recorded: fresh.length, heldIds: new Set(fresh) };
    },
  };
});

const { reconcileStore } = await import("./reconcile");
const { computeSourceHash, sourceConfigKey } = await import("./source-hash");

/** A small, repeatable source of chance. */
function chance(seed: number) {
  let state = seed;
  const next = () => {
    state = (state * 1_664_525 + 1_013_904_223) % 4_294_967_296;
    return state / 4_294_967_296;
  };
  return { next, maybe: (p: number) => next() < p, pick: <T>(list: readonly T[]): T => list[Math.floor(next() * list.length)]! };
}

function merchant(id: string, mode: CatalogSyncState["mode"]): Merchant {
  return {
    connection: {
      id, platform: "shopify", storeUrl: "shop", apiKeyEncrypted: "x", status: "connected", catalogSyncStatus: "ready", catalogSyncTotal: 0,
      selectedCategoryIds: [...SELECTED], categories: [...SELECTED, ...ELSEWHERE].map((one) => ({ id: one, name: one, productCount: 0, parentId: null })),
      acsFieldMapping: { sources: {}, customAttributes: [], optionRoles: {} },
    } as unknown as StoreConnectionRow,
    publishId: "publish-1",
    hashes: new Map(), queue: [], rechecks: new Set(), pending: new Set(), letIn: new Set(), google: new Map(),
    state: { mode, checkedAt: null, fullReadAt: null, settingsKey: null, categoriesKey: null, failures: 0, comparison: null },
  };
}

/** What the publish job does with the queue. `fails` picks the products whose write is given up on. */
function publish(one: Merchant, fails: (id: string) => boolean): void {
  const configKey = sourceConfigKey(one.connection, one.publishId);
  for (const { product, sourceCategoryIds } of one.queue.splice(0)) {
    const id = product.externalId;
    expect(one.letIn.has(id), `${id} is new and has to wait for the merchant's Sync (${one.connection.id})`).toBe(true);
    expect(sourceCategoryIds.some((collection) => SELECTED.includes(collection)), `${id} is not in the selection (${one.connection.id})`).toBe(true);
    if (fails(id)) {
      one.rechecks.add(id);
      continue;
    }
    one.google.set(id, shown(product, one));
    one.hashes.set(id, computeSourceHash(product, sourceCategoryIds, configKey));
  }
}

const onSale = (product: StoreProduct) => product.active && SELECTED.some((collection) => product.collections.has(collection));

/** The merchant's Sync: the new products they were shown go to Google. */
function syncNewProducts(one: Merchant): void {
  const configKey = sourceConfigKey(one.connection, one.publishId);
  for (const id of one.pending) {
    const product = store.products.get(id);
    if (!product || !onSale(product)) continue;
    one.letIn.add(id);
    one.google.set(id, shown(raw(id), one));
    one.hashes.set(id, computeSourceHash(raw(id), raw(id).sourceCategoryIds, configKey));
  }
  one.pending.clear();
}

/** What a shopper would be told, which depends on the merchant's settings too. */
const shown = (product: RawCatalogProduct, { connection }: Merchant) =>
  JSON.stringify([
    product.price, product.customFields["metafield.note"], [...product.sourceCategoryIds].sort(), connection.acsFieldMapping.sources,
  ]);

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"], now: START });
  vi.spyOn(console, "log").mockImplementation(() => {});
  vi.spyOn(console, "warn").mockImplementation(() => {});
  store.products.clear();
  store.collections = new Map([...SELECTED, ...ELSEWHERE].map((id) => [id, { editedAt: START - 48 * HOUR, automatic: id !== "picks" }]));
  store.searchLagMs = 0;
  store.failsAfter = null;
  merchants.clear();
  outside.length = 0;
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

async function live(seed: number, days: number, { silentChanges = true } = {}) {
  const { next, maybe, pick } = chance(seed);
  let made = 0;
  /** What happened to each product, for the message when one ends up different. */
  const history = new Map<string, string[]>();
  const note = (id: string, what: string) => void history.set(id, [...(history.get(id) ?? []), what]);
  const create = (at: number) => {
    const collections = new Set([pick(FILED)]);
    if (maybe(0.3)) collections.add(pick(FILED));
    store.products.set(`p${String(made++).padStart(4, "0")}`, { price: 10, note: "", collections, active: true, updatedAt: at, silentAt: null });
  };
  for (let index = 0; index < 60; index += 1) create(START - 48 * HOUR);
  for (let index = 0; index < 60; index += 10) store.products.get(`p${String(index).padStart(4, "0")}`)!.collections.add("picks");
  const picked = () => [...store.products.values()].filter((product) => product.collections.has("picks")).length;
  let rulesEdited = 0;
  let pickedByHand = 0;
  let storeFailed = 0;

  const everything = merchant("full", "full");
  const changes = merchant("quick", "quick");
  const sideBySide = merchant("compare", "compare");
  merchants.set("full", everything).set("quick", changes).set("compare", sideBySide);
  // Both published from Setup: everything in the selection is in Google.
  for (const one of merchants.values()) {
    for (const [id, product] of store.products) {
      if (SELECTED.some((collection) => product.collections.has(collection))) {
        one.letIn.add(id);
        one.queue.push({ connectionId: one.connection.id, product: raw(id), sourceCategoryIds: [...product.collections] });
      }
    }
    publish(one, () => false);
  }

  const behind = new Map<string, number>();
  let silent = 0;
  let longest = 0;
  let quickRounds = 0;
  let fullRounds = 0;
  for (let hour = 1; hour <= days * 24; hour += 1) {
    const roundStart = START + hour * HOUR;
    store.searchLagMs = maybe(0.3) ? Math.floor(next() * 20) * MINUTE : 0;

    // What happened in the store during the past hour.
    const pickedBefore = picked();
    const pickedNow: Array<[string, number]> = [];
    for (let change = Math.floor(next() * 8); change > 0; change -= 1) {
      const at = roundStart - Math.floor(next() * HOUR);
      const id = pick([...store.products.keys()]);
      const product = store.products.get(id)!;
      let kind = next();
      if (!silentChanges && kind >= 0.72 && kind < 0.82) kind = 0.1;
      note(id, `h${hour}:${kind < 0.35 ? "price" : kind < 0.5 ? "note" : kind < 0.62 ? "-" : kind < 0.7 ? "moved" : kind < 0.71 ? "rules edited" : kind < 0.72 ? "picked by hand" : kind < 0.76 ? "filed elsewhere silently" : kind < 0.82 ? "note silently" : kind < 0.88 ? "active?" : "delete?"}@${Math.round((roundStart - at) / MINUTE)}m before`);
      if (kind < 0.35) Object.assign(product, { price: Math.floor(next() * 1_000), updatedAt: Math.max(product.updatedAt, at) });
      else if (kind < 0.5) Object.assign(product, { note: String(next()), updatedAt: Math.max(product.updatedAt, at) });
      else if (kind < 0.62) create(at);
      else if (kind < 0.7) {
        const inPicks = product.collections.has("picks");
        product.collections = new Set([pick(FILED), pick(["tops", "jeans"])]);
        if (inPicks) product.collections.add("picks");
        product.updatedAt = Math.max(product.updatedAt, at);
      } else if (kind < 0.71) {
        // A collection's rules were edited: it now takes this product, or no longer does. Often another goes the
        // other way, which leaves the count as it was.
        const collection = pick(["tops", "jeans"]);
        const added = !product.collections.delete(collection);
        if (added) product.collections.add(collection);
        const other = [...store.products].find(([otherId, one]) => otherId !== id && one.collections.has(collection) === added);
        if (other && maybe(0.5)) {
          if (added) other[1].collections.delete(collection);
          else other[1].collections.add(collection);
          note(other[0], `h${hour}:rules edited too`);
        }
        store.collections.get(collection)!.editedAt = Math.max(store.collections.get(collection)!.editedAt, at);
        rulesEdited += 1;
      } else if (kind < 0.72) {
        if (!product.collections.delete("picks")) product.collections.add("picks");
        pickedNow.push([id, at]);
        pickedByHand += 1;
      } else if (kind < 0.76) {
        // Filed under another category that is not sold here, which the store does not count as a change.
        product.collections = new Set([...[...product.collections].filter((one) => SELECTED.includes(one)), pick(ELSEWHERE)]);
        product.silentAt = at;
        silent += 1;
      } else if (kind < 0.82) {
        Object.assign(product, { note: String(next()), silentAt: at });
        silent += 1;
      } else if (kind < 0.88) Object.assign(product, { active: !product.active, updatedAt: Math.max(product.updatedAt, at) });
      else if (kind < 0.92 && store.products.size > 40) store.products.delete(id);
    }
    // One taken out and another put in by hand leave the count as it was: nothing shows until the daily read.
    if (pickedNow.length > 0 && picked() === pickedBefore) {
      if (silentChanges) for (const [id, at] of pickedNow) if (store.products.has(id)) store.products.get(id)!.silentAt = at;
      else store.collections.get("picks")!.editedAt = roundStart - MINUTE;
    }
    // The merchant now and then changes a setting, publishes, or syncs the new products.
    if (maybe(0.01)) for (const one of merchants.values()) (one.connection as { acsFieldMapping: unknown }).acsFieldMapping = { sources: { title: String(hour) }, customAttributes: [], optionRoles: {} };
    if (maybe(0.05)) for (const one of merchants.values()) syncNewProducts(one);

    vi.setSystemTime(roundStart);
    const unlucky = new Set([...store.products.keys()].filter(() => maybe(0.02)));
    const outage = maybe(0.04);
    for (const one of merchants.values()) {
      // The store fails while asked about its collections, or about its products.
      if (one === changes && outage) store.failsAfter = Math.floor(next() * 3);
      for (const id of one.rechecks) note(id, `h${hour}:recheck ${one.connection.id}`);
      let result = await reconcileStore(one.connection).catch(() => null);
      if (store.failsAfter === null && one === changes && outage) storeFailed += 1;
      store.failsAfter = null;
      // A failed sync is tried again within minutes.
      if (!result) result = await reconcileStore(one.connection);
      if (one === changes) {
        if (result!.read === "changes") quickRounds += 1;
        else fullRounds += 1;
      }
      for (const { product } of one.queue) note(product.externalId, `h${hour}:${unlucky.has(product.externalId) ? "WRITE FAILED" : "written"} ${one.connection.id} ${result!.read}`);
      publish(one, (id) => unlucky.has(id));
    }
    expect(outside, "not in the merchant's categories").toEqual([]);
    // Taking notes on the side changes nothing about the work.
    expect(sideBySide.google).toEqual(everything.google);
    expect(sideBySide.pending).toEqual(everything.pending);

    // Every product on sale is the same in Google, unless the store did not report its change, its search was
    // late to show it, or a write failed just now. One that waits for the merchant's Sync is their business.
    const readAll = changes.state.fullReadAt === new Date(roundStart).toISOString();
    for (const [id, product] of store.products) {
      const same = everything.google.get(id) === changes.google.get(id);
      if (same || !onSale(product) || changes.pending.has(id) || everything.pending.has(id)) {
        behind.delete(id);
        continue;
      }
      if (!behind.has(id)) behind.set(id, hour);
      longest = Math.max(longest, hour - behind.get(id)!);
      const lagging = !readAll && product.updatedAt > roundStart - store.searchLagMs;
      const unreported = product.silentAt !== null && product.silentAt > Date.parse(changes.state.fullReadAt!);
      const excused = lagging || unreported || unlucky.has(id);
      expect(excused, `hour ${hour}: ${id} differs although the store reported it (${everything.google.get(id)} / ${changes.google.get(id)}): ${history.get(id)?.join(", ")}`).toBe(true);
      expect(readAll && !unlucky.has(id), `hour ${hour}: ${id} still differs after everything was read: ${history.get(id)?.join(", ")}`).toBe(false);
    }
  }
  return { everything, changes, comparison: sideBySide.state.comparison!, longest, quickRounds, fullRounds, silent, rulesEdited, pickedByHand, storeFailed };
}

describe("asking for the changes instead of reading everything", () => {
  it.each([1, 2, 3, 4, 5, 6, 7, 8])("gives Google the same products over two weeks of random changes (%i)", async (seed) => {
    const { everything, changes, longest, quickRounds, fullRounds, silent, rulesEdited, pickedByHand, storeFailed } = await live(seed, 14);
    // The test is worth something: unreported changes happened, collections changed, and most rounds were quick ones.
    expect(silent).toBeGreaterThan(20);
    expect(rulesEdited).toBeGreaterThan(3);
    expect(pickedByHand).toBeGreaterThan(3);
    expect(storeFailed).toBeGreaterThan(3);
    expect(quickRounds).toBeGreaterThan(fullRounds * 4);
    // Nothing stays behind for longer than the daily full read takes to come round.
    expect(longest).toBeLessThanOrEqual(25);

    // A day later, with nothing new in the store: the same list waiting for the merchant's Sync, and after
    // it exactly the same products in Google.
    vi.setSystemTime(Date.now() + 25 * HOUR);
    for (const one of merchants.values()) {
      await reconcileStore(one.connection);
      publish(one, () => false);
    }
    const missing = (one: Merchant) => [...store.products].filter(([id, product]) => onSale(product) && !one.google.has(id)).map(([id]) => id).sort();
    for (const one of merchants.values()) expect([...one.pending].sort()).toEqual(missing(one));
    for (const one of merchants.values()) syncNewProducts(one);
    const held = (one: Merchant) => [...store.products].filter(([, product]) => onSale(product)).map(([id]) => [id, one.google.get(id)]);
    expect(held(changes)).toEqual(held(everything));
    expect(held(changes).every(([, product]) => product !== undefined)).toBe(true);
  });
});

describe("the side-by-side notes", () => {
  it.each([11, 12, 13, 14])("report no miss while the store reports all of its changes (%i)", async (seed) => {
    const { comparison } = await live(seed, 14, { silentChanges: false });
    expect(comparison).toMatchObject({ missed: 0, extra: 0, different: 0, quickFailed: 0, examples: [] });
    expect(comparison.rounds).toBeGreaterThan(300);
    expect(comparison.changed).toBeGreaterThan(300);
    expect(comparison.found + comparison.later).toBe(comparison.changed);
    // The store's search was late now and then, and those were there the next time.
    expect(comparison.later).toBeGreaterThan(0);
  });

  it.each([21, 22, 23, 24])("report what the store kept to itself, and only that (%i)", async (seed) => {
    const { comparison, silent } = await live(seed, 14);
    expect(comparison.missed).toBeGreaterThan(5);
    expect(comparison.missed).toBeLessThanOrEqual(silent);
    for (const { kind, id, at } of comparison.examples) {
      // Deleted since, or it did change without the store saying so.
      const product = store.products.get(id);
      expect([kind, product === undefined || product.silentAt !== null, at]).toEqual([expect.stringMatching(/missed|different/), true, at]);
    }
  });
});
