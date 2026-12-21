import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { AcsProduct } from "./types";

type Op = [method: string, ...args: unknown[]];
interface Call {
  table: string;
  ops: Op[];
}
type Answer = { data?: unknown; error?: { code?: string; message?: string } | null; count?: number | null };

const calls: Call[] = [];
let answer: (call: Call) => Answer = () => ({ data: null, error: null });

function chain(call: Call): unknown {
  const target = {
    then(resolve: (value: Answer) => unknown, reject: (reason: unknown) => unknown) {
      return Promise.resolve(answer(call)).then(resolve, reject);
    },
  };
  return new Proxy(target, {
    get(object, property) {
      if (property === "then") return object.then;
      return (...args: unknown[]) => {
        call.ops.push([String(property), ...args]);
        return chain(call);
      };
    },
  });
}

vi.mock("@/lib/supabase/server", () => ({
  db: {
    from: (table: string) => {
      const call: Call = { table, ops: [] };
      calls.push(call);
      return chain(call);
    },
    rpc: (name: string, args: unknown) => {
      const call: Call = { table: `rpc:${name}`, ops: [["rpc", args]] };
      calls.push(call);
      return chain(call);
    },
  },
}));

// A fresh module per test: a "tables missing" answer switches the mirror off for a while, and that
// must not leak into the next test.
let mirror: typeof import("./mirror");
const connectionIdFromAcsId = (id: string) => mirror.connectionIdFromAcsId(id);
const mirrorImported = (...args: Parameters<typeof mirror.mirrorImported>) => mirror.mirrorImported(...args);
const readMirrorPage = (...args: Parameters<typeof mirror.readMirrorPage>) => mirror.readMirrorPage(...args);
const readMirrorDocuments = (...args: Parameters<typeof mirror.readMirrorDocuments>) => mirror.readMirrorDocuments(...args);
const listStaleMirrorIds = (...args: Parameters<typeof mirror.listStaleMirrorIds>) => mirror.listStaleMirrorIds(...args);
const mirrorAvailability = (...args: Parameters<typeof mirror.mirrorAvailability>) => mirror.mirrorAvailability(...args);
const reconcileMirror = (...args: Parameters<typeof mirror.reconcileMirror>) => mirror.reconcileMirror(...args);

const STORE = "dab4cb95-d31a-4f56-8e8e-499ccf6d7d96";

function product(id: string, overrides: Partial<AcsProduct> = {}): AcsProduct {
  return {
    id: `${STORE}_${id}`,
    title: `Product ${id}`,
    categories: ["persona > women > top > t-shirt"],
    availability: "IN_STOCK",
    brands: ["Tom Tailor"],
    attributes: { merchant_id: { text: [STORE] } },
    ...overrides,
  } as AcsProduct;
}

const opsOf = (table: string, method: string) =>
  calls.filter((call) => call.table === table).flatMap((call) => call.ops.filter((op) => op[0] === method));
/** What each call of a database function was given. */
const rpcArgs = (name: string) => opsOf(`rpc:${name}`, "rpc").map(([, args]) => args as Record<string, unknown>);
/** The documents each write call was given. */
const written = () => rpcArgs("acs_catalog_mirror_write").map((args) => args.p_docs as Array<Record<string, unknown>>);

beforeEach(async () => {
  calls.length = 0;
  answer = () => ({ data: null, error: null });
  vi.resetModules();
  mirror = await import("./mirror");
});

describe("mirror identity", () => {
  it("reads the store from the connection-prefixed document id", () => {
    expect(connectionIdFromAcsId(`${STORE}_gid://shopify/Product/1::gid://shopify/ProductVariant/2`)).toBe(STORE);
    expect(connectionIdFromAcsId("not-a-store_123")).toBeNull();
  });
});

describe("readMirrorPage", () => {
  it("refuses to answer for a store whose mirror was never reconciled", async () => {
    answer = (call) => (call.table === "acs_catalog_mirror_state" ? { data: { complete_at: null } } : { data: [] });

    expect(await readMirrorPage(STORE, { offset: 0, limit: 25 })).toBeNull();
    expect(rpcArgs("acs_catalog_mirror_page")).toEqual([]);
  });

  it("pages one store in parent-then-variant order, with live availability and whole-store counts", async () => {
    const stored = { id: `${STORE}_1`, type: "PRIMARY", brand: "Tom Tailor", availability: "IN_STOCK" };
    answer = (call) => {
      if (call.table === "acs_catalog_mirror_state") return { data: { complete_at: "2026-10-07T10:00:00.000Z" } };
      if (call.table === "rpc:acs_catalog_mirror_counts") {
        return {
          data: [
            { product_type: "PRIMARY", availability: "IN_STOCK", total: 3 },
            { product_type: "VARIANT", availability: "OUT_OF_STOCK", total: "2" },
          ],
        };
      }
      if (call.table === "rpc:acs_catalog_mirror_count") return { data: { count: 41, exact: false } };
      const row = { acs_id: `${STORE}_1`, primary_id: `${STORE}_1`, product_type: "PRIMARY" };
      return { data: [{ ...row, record: stored, availability: "OUT_OF_STOCK" }] };
    };

    const page = await readMirrorPage(STORE, {
      offset: 25,
      limit: 25,
      query: "Tee_50%",
      type: "PRIMARY",
      brandType: "global",
      brandTypes: new Map([["tom_tailor", "global"], ["house", "private"]]),
    });

    expect(page).toMatchObject({
      // The last page: its 26th row overall, whatever the estimate says.
      total: 26,
      counts: { primary: 3, variant: 2, inStock: 3, outOfStock: 2, otherAvailability: 0 },
    });
    expect(page?.rows[0]).toMatchObject({ id: `${STORE}_1`, availability: "OUT_OF_STOCK", brandType: "global" });
    // The same filters for the page and for its total; the search escaped, as before.
    const filters = {
      p_connection_id: STORE,
      p_type: "PRIMARY",
      p_availability: null,
      p_brand_keys: ["tom_tailor"],
      p_pattern: "%tee\\_50\\%%",
    };
    expect(rpcArgs("acs_catalog_mirror_page")).toEqual([
      { ...filters, p_after_primary: null, p_after_type: null, p_after_id: null, p_offset: 25, p_limit: 26 },
    ]);
    expect(rpcArgs("acs_catalog_mirror_count")).toEqual([{ ...filters, p_exact_up_to: 500 }]);
  });

  it("falls back (null) when the mirror tables do not exist yet", async () => {
    answer = () => ({ data: null, error: { code: "PGRST205", message: "Could not find the table" } });
    expect(await readMirrorPage(STORE, { offset: 0, limit: 25 })).toBeNull();
  });
});

describe("mirror writes", () => {
  it("stops trusting a store's mirror when a write to it fails", async () => {
    answer = (call) =>
      call.table === "rpc:acs_catalog_mirror_write"
        ? { error: { code: "57014", message: "statement timeout" } }
        : { error: null };

    await mirrorImported([product("1"), product("1::v1", { type: "VARIANT", primaryProductId: `${STORE}_1` })]);

    const upserts = opsOf("acs_catalog_mirror_state", "upsert");
    expect(upserts).toHaveLength(1);
    expect(upserts[0][1]).toEqual([expect.objectContaining({ connection_id: STORE, complete_at: null })]);
  });

  it("files a variant under its parent so the table lists them together", async () => {
    await mirrorImported([product("1::v1", { type: "VARIANT", primaryProductId: `${STORE}_1` })]);

    const [docs] = written();
    expect(docs[0]).toMatchObject({ c: STORE, i: `${STORE}_1::v1`, pi: `${STORE}_1`, t: "VARIANT", a: "IN_STOCK" });
    // Everything a row of its own kept, its search text included.
    expect(Object.keys(docs[0]).sort()).toEqual(["a", "c", "d", "h", "i", "k", "p", "pi", "r", "t", "w"]);
    expect(rpcArgs("acs_catalog_mirror_write")[0]).not.toHaveProperty("p_keep_since");
  });

  it("keeps a path-config document for each parent, and none for a variant", async () => {
    await mirrorImported([
      product("1", { type: "PRIMARY", colorInfo: { colors: ["Black"] }, description: "Long copy" }),
      product("1::v1", { type: "VARIANT", primaryProductId: `${STORE}_1` }),
    ]);

    const [docs] = written() as Array<Array<{ d: AcsProduct | null }>>;
    expect(docs[0].d).toMatchObject({ id: `${STORE}_1`, colorInfo: { colors: ["Black"] }, brands: ["Tom Tailor"] });
    expect(docs[0].d).not.toHaveProperty("description");
    expect(docs[1].d).toBeNull();
  });

  it("changes one document's availability, at the time it was patched", async () => {
    await mirrorAvailability(`${STORE}_1::v1`, "OUT_OF_STOCK");

    expect(rpcArgs("acs_catalog_mirror_set_availability")).toEqual([
      { p_connection_id: STORE, p_acs_id: `${STORE}_1::v1`, p_availability: "OUT_OF_STOCK", p_written_at: expect.any(String) },
    ]);
  });

  it("deletes one document, and stops trusting the mirror when that fails", async () => {
    await mirror.mirrorDeleted(`${STORE}_1::v1`);
    expect(rpcArgs("acs_catalog_mirror_delete")).toEqual([{ p_connection_id: STORE, p_acs_id: `${STORE}_1::v1` }]);
    expect(opsOf("acs_catalog_mirror_state", "upsert")).toHaveLength(0);

    answer = (call) => (call.table === "rpc:acs_catalog_mirror_delete" ? { error: { message: "boom" } } : { error: null });
    await mirror.mirrorDeleted(`${STORE}_2`);
    expect(opsOf("acs_catalog_mirror_state", "upsert")).toEqual([
      ["upsert", [expect.objectContaining({ connection_id: STORE, complete_at: null })], { onConflict: "connection_id" }],
    ]);
  });

  it("turns itself off, without untrusting anything, while its functions are missing", async () => {
    answer = (call) =>
      call.table.startsWith("rpc:") ? { error: { code: "PGRST202", message: "Could not find the function" } } : { error: null };

    await mirrorImported([product("1")]);
    await mirrorImported([product("2")]);

    expect(written()).toHaveLength(1);
    expect(opsOf("acs_catalog_mirror_state", "upsert")).toHaveLength(0);
  });
});

describe("readMirrorDocuments", () => {
  const trusted = () => ({ data: { complete_at: new Date().toISOString() } });

  it("returns a store's in-stock parents, with availability from its column", async () => {
    const document = { id: `${STORE}_1`, type: "PRIMARY", title: "Tee", categories: [] };
    answer = (call) =>
      call.table === "acs_catalog_mirror_state"
        ? trusted()
        : { data: [{ primary_id: `${STORE}_1`, availability: "IN_STOCK", document }] };

    expect(await readMirrorDocuments(STORE)).toEqual([{ ...document, availability: "IN_STOCK" }]);
    // A product's own document is its row's record: the rows that have one, in stock.
    expect(opsOf("acs_catalog_mirror", "eq")).toEqual([
      ["eq", "connection_id", STORE],
      ["eq", "availability", "IN_STOCK"],
    ]);
    expect(opsOf("acs_catalog_mirror", "not")).toEqual([["not", "record", "is", null]]);
    expect(opsOf("acs_catalog_mirror", "order")).toEqual([["order", "primary_id", { ascending: true }]]);
  });

  it("pages past a thousand rows, each page after the last id of the one before", async () => {
    const id = (index: number) => `id-${String(index).padStart(5, "0")}`;
    const page = (offset: number, size: number) =>
      Array.from({ length: size }, (_, index) => ({
        primary_id: id(offset + index),
        availability: "IN_STOCK",
        document: { id: id(offset + index) },
      }));
    answer = (call) => {
      if (call.table === "acs_catalog_mirror_state") return trusted();
      return { data: call.ops.some((op) => op[0] === "gt") ? page(1000, 3) : page(0, 1000) };
    };

    expect(await readMirrorDocuments(STORE)).toHaveLength(1003);
    expect(opsOf("acs_catalog_mirror", "gt")).toEqual([["gt", "primary_id", id(999)]]);
    expect(opsOf("acs_catalog_mirror", "range")).toEqual([]);
  });

  it("refuses an untrusted or long-unreconciled mirror, and rows written before documents were kept", async () => {
    answer = (call) => (call.table === "acs_catalog_mirror_state" ? { data: { complete_at: null } } : { data: [] });
    expect(await readMirrorDocuments(STORE)).toBeNull();

    const old = new Date(Date.now() - 15 * 24 * 60 * 60_000).toISOString();
    answer = (call) => (call.table === "acs_catalog_mirror_state" ? { data: { complete_at: old } } : { data: [] });
    expect(await readMirrorDocuments(STORE)).toBeNull();

    answer = (call) =>
      call.table === "acs_catalog_mirror_state" ? trusted() : { data: [{ availability: "IN_STOCK", document: null }] };
    expect(await readMirrorDocuments(STORE)).toBeNull();
  });
});

// A timed-out read that sends its caller to walk ACS rewrites the whole store into the database that
// is already too slow to answer.
describe("a database that cannot answer", () => {
  const timeout = { error: { code: "57014", message: "canceling statement due to statement timeout" } };
  const trusted = () => ({ data: { complete_at: new Date().toISOString() } });

  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  it("fails a Step 5 page instead of reporting the mirror as untrusted", async () => {
    answer = (call) => (call.table === "acs_catalog_mirror_state" ? trusted() : timeout);
    await expect(readMirrorPage(STORE, { offset: 0, limit: 25 }, { allowUntrusted: true })).rejects.toBeInstanceOf(mirror.MirrorReadError);

    answer = () => timeout;
    await expect(readMirrorPage(STORE, { offset: 0, limit: 25 }, { allowUntrusted: true })).rejects.toBeInstanceOf(mirror.MirrorReadError);
  });

  it("retries a path-config page, then carries on from the same place", async () => {
    let failures = 1;
    const document = { id: `${STORE}_1` };
    answer = (call) => {
      if (call.table === "acs_catalog_mirror_state") return trusted();
      return failures-- > 0 ? timeout : { data: [{ acs_id: "1", availability: "IN_STOCK", document }] };
    };
    const read = readMirrorDocuments(STORE);
    await vi.runAllTimersAsync();
    expect(await read).toHaveLength(1);
  });

  it("fails the path-config read once the retries are used up", async () => {
    answer = (call) => (call.table === "acs_catalog_mirror_state" ? trusted() : timeout);
    const read = expect(readMirrorDocuments(STORE)).rejects.toBeInstanceOf(mirror.MirrorReadError);
    await vi.runAllTimersAsync();
    await read;
  });

  it("retries taking the trust away, so a missed write never leaves a wrong mirror trusted", async () => {
    let stateWrites = 0;
    answer = (call) => {
      if (call.table === "acs_catalog_mirror") return timeout;
      return ++stateWrites === 1 ? timeout : { error: null };
    };
    const written = mirrorImported([product("1")]);
    await vi.runAllTimersAsync();
    await written;
    expect(stateWrites).toBe(2);
  });
});

describe("listMirrorsToRepair", () => {
  const isUntrustedQuery = (ops: Op[]) => ops.some((op) => op[0] === "is");

  it("takes the untrusted stores that have been quiet for a while, before any old one", async () => {
    answer = (call) => ({ data: isUntrustedQuery(call.ops) ? [{ connection_id: STORE }] : [{ connection_id: "old" }] });

    expect(await mirror.listMirrorsToRepair({ untrusted: 20, aged: 3 })).toEqual([STORE]);
    expect(calls).toHaveLength(1);
    expect(calls[0].ops).toContainEqual(["lt", "updated_at", expect.any(String)]);
  });

  it("takes old reconciliations only when every store is trusted", async () => {
    answer = (call) => ({ data: isUntrustedQuery(call.ops) ? [] : [{ connection_id: "old" }] });

    expect(await mirror.listMirrorsToRepair({ untrusted: 20, aged: 3 })).toEqual(["old"]);
    expect(calls[1].ops).toContainEqual(["limit", 3]);
  });

  it("repairs nothing while the database cannot say what needs it", async () => {
    answer = () => ({ error: { code: "57014", message: "timeout" } });
    expect(await mirror.listMirrorsToRepair({ untrusted: 20, aged: 3 })).toEqual([]);
  });
});

describe("publish stamp", () => {
  it("is kept on each row, so the previous catalog can be found without walking ACS", async () => {
    await mirrorImported([
      product("1", { attributes: { merchant_id: { text: [STORE] }, persona_publish_id: { text: ["run-9"] } } }),
      product("2"),
    ]);

    const [docs] = written();
    expect(docs.map((doc) => doc.p)).toEqual(["run-9", null]);
  });
});

describe("listStaleMirrorIds", () => {
  const trusted = () => ({ data: { complete_at: new Date().toISOString() } });

  const asked = () => opsOf("rpc:list_stale_mirror_ids", "rpc").map(([, args]) => args as Record<string, unknown>);

  it("lists the store's in-stock documents the publish did not write", async () => {
    answer = (call) =>
      call.table === "acs_catalog_mirror_state" ? trusted() : { data: [`${STORE}_1`, `${STORE}_2`] };

    expect(await listStaleMirrorIds(STORE, "run-9")).toEqual([`${STORE}_1`, `${STORE}_2`]);
    expect(asked()).toEqual([expect.objectContaining({ p_connection_id: STORE, p_publish_id: "run-9", p_after: "" })]);
  });

  it("collects every page before returning, since marking them out of stock rewrites the rows", async () => {
    const page = (offset: number, size: number) => Array.from({ length: size }, (_, index) => `${offset + index}`);
    answer = (call) => {
      if (call.table === "acs_catalog_mirror_state") return trusted();
      return { data: (call.ops[0][1] as { p_after: string }).p_after === "" ? page(0, 20_000) : page(20_000, 2) };
    };

    expect(await listStaleMirrorIds(STORE, "run-9")).toHaveLength(20_002);
    expect(asked().map((args) => args.p_after)).toEqual(["", "19999"]);
  });

  // Giving up sends the caller through Google's whole shared catalog, so one slow moment is waited out.
  it("tries again when the database times out", async () => {
    vi.useFakeTimers();
    let failures = 1;
    answer = (call) => {
      if (call.table === "acs_catalog_mirror_state") return trusted();
      return failures-- > 0 ? { data: null, error: { code: "57014", message: "statement timeout" } } : { data: ["a"] };
    };
    const ids = listStaleMirrorIds(STORE, "run-9");
    await vi.advanceTimersByTimeAsync(1_000);
    expect(await ids).toEqual(["a"]);
    vi.useRealTimers();
  });

  it("returns null for a mirror that is not trusted, so the caller walks ACS", async () => {
    answer = (call) => (call.table === "acs_catalog_mirror_state" ? { data: { complete_at: null } } : { data: [] });

    expect(await listStaleMirrorIds(STORE, "run-9")).toBeNull();
    expect(asked()).toEqual([]);
  });
});

describe("source hashes", () => {
  it("are forgotten for a product taken out of stock, so a reconcile writes it again", async () => {
    await mirrorAvailability(`${STORE}_gid://shopify/Product/1::gid://shopify/ProductVariant/2`, "OUT_OF_STOCK");

    expect(opsOf("catalog_source_hashes", "eq")).toEqual([
      ["eq", "connection_id", STORE],
      ["eq", "external_id", "gid://shopify/Product/1"],
    ]);
  });

  it("are kept when a product comes back in stock", async () => {
    await mirrorAvailability(`${STORE}_1`, "IN_STOCK");

    expect(calls.some((call) => call.table === "catalog_source_hashes")).toBe(false);
  });
});

describe("reconcileMirror", () => {
  it("never overwrites a document written while the walk was paging, and prunes what ACS no longer holds", async () => {
    answer = () => ({ data: null, error: null });
    const walkStartedAt = Date.parse("2026-10-07T10:00:00.000Z");

    const ok = await reconcileMirror(STORE, [product("1"), product("2")], walkStartedAt);

    expect(ok).toBe(true);
    // The database keeps every document written since the walk began, however late in the walk.
    const [args] = rpcArgs("acs_catalog_mirror_write");
    expect((args.p_docs as Array<{ i: string }>).map((doc) => doc.i)).toEqual([`${STORE}_1`, `${STORE}_2`]);
    expect(args.p_keep_since).toBe("2026-10-07T10:00:00.000Z");
    expect(rpcArgs("acs_catalog_mirror_prune")).toEqual([{ p_connection_id: STORE, p_before: "2026-10-07T10:00:00.000Z" }]);
    const [[, state]] = opsOf("acs_catalog_mirror_state", "upsert") as Array<[string, { complete_at: string }]>;
    expect(state.complete_at).toEqual(expect.any(String));
  });
});

// A store with 54,000 products has about 560,000 documents: reconciling or reading them must not
// need them all in memory at once.
describe("page-by-page mirror", () => {
  it("reconciles a walk page by page and trusts the mirror only once it finishes", async () => {
    answer = () => ({ data: [], error: null });
    const reconciler = mirror.createMirrorReconciler(STORE, Date.parse("2026-12-09T10:00:00.000Z"));

    expect(await reconciler.add([product("1")])).toBe(true);
    expect(await reconciler.add([product("2")])).toBe(true);
    expect(opsOf("acs_catalog_mirror_state", "upsert")).toHaveLength(0);
    expect(await reconciler.finish()).toBe(true);

    expect(written().map((docs) => docs.map((doc) => doc.i))).toEqual([[`${STORE}_1`], [`${STORE}_2`]]);
    expect(opsOf("acs_catalog_mirror_state", "upsert")).toHaveLength(1);
  });

  it("retries a prune that hit the statement timeout, then trusts the mirror", async () => {
    vi.useFakeTimers();
    try {
      let prunes = 0;
      answer = (call) => {
        if (call.table === "rpc:acs_catalog_mirror_prune" && ++prunes === 1) {
          return { error: { code: "57014", message: "canceling statement due to statement timeout" } };
        }
        return { data: [], error: null };
      };
      const reconciler = mirror.createMirrorReconciler(STORE, Date.now());
      expect(await reconciler.add([product("1")])).toBe(true);

      const finished = reconciler.finish();
      await vi.advanceTimersByTimeAsync(20_000);
      expect(await finished).toBe(true);
      expect(prunes).toBe(2);
      expect(opsOf("acs_catalog_mirror_state", "upsert")).toHaveLength(1);
    } finally {
      vi.useRealTimers();
    }
  });

  it("does not retry a prune that failed for another reason", async () => {
    answer = (call) =>
      call.table === "rpc:acs_catalog_mirror_prune" ? { error: { code: "42501", message: "denied" } } : { data: [], error: null };
    const reconciler = mirror.createMirrorReconciler(STORE, Date.now());
    expect(await reconciler.add([product("1")])).toBe(true);

    expect(await reconciler.finish()).toBe(false);
    expect(rpcArgs("acs_catalog_mirror_prune")).toHaveLength(1);
    expect(opsOf("acs_catalog_mirror_state", "upsert")).toHaveLength(0);
  });

  it("never trusts the mirror after a failed page", async () => {
    answer = (call) =>
      call.table === "rpc:acs_catalog_mirror_write" ? { error: { message: "boom" } } : { data: [], error: null };
    const reconciler = mirror.createMirrorReconciler(STORE, Date.now());

    expect(await reconciler.add([product("1")])).toBe(false);
    expect(await reconciler.finish()).toBe(false);
    expect(opsOf("acs_catalog_mirror_state", "upsert")).toHaveLength(0);
  });

  it("reads the documents a page at a time", async () => {
    const document = { id: `${STORE}_1`, type: "PRIMARY", title: "Tee" };
    answer = (call) => {
      if (call.table === "acs_catalog_mirror_state") return { data: { complete_at: new Date().toISOString() } };
      const rows = call.ops.some((op) => op[0] === "gt") ? 5 : 1_000;
      return { data: Array.from({ length: rows }, (_, index) => ({ primary_id: `${index}`, availability: "IN_STOCK", document })) };
    };
    const pages: number[] = [];

    const read = await mirror.readMirrorDocumentPages(STORE, (page) => {
      pages.push(page.length);
    });

    expect(read).toBe(true);
    expect(pages).toEqual([1_000, 5]);
  });

  it("answers an unreconciled store from the rows its publish wrote when asked to", async () => {
    answer = (call) => {
      if (call.table === "acs_catalog_mirror_state") return { data: null };
      if (call.table === "rpc:acs_catalog_mirror_counts") return { data: [{ product_type: "PRIMARY", availability: "IN_STOCK", total: 1 }] };
      return { data: [{ record: { id: `${STORE}_1`, type: "PRIMARY" }, availability: "IN_STOCK" }] };
    };

    expect(await readMirrorPage(STORE, { offset: 0, limit: 25 })).toBeNull();
    const page = await readMirrorPage(STORE, { offset: 0, limit: 25 }, { allowUntrusted: true });
    expect(page).toMatchObject({ total: 1, completeAt: null });
  });
});

// A large store has 534,000 rows: counting them on every Step 5 page cost seconds.
describe("Step 5 page totals", () => {
  const trusted = { data: { complete_at: new Date().toISOString() } };
  const countRows = [
    { product_type: "PRIMARY", availability: "IN_STOCK", total: 50 },
    { product_type: "PRIMARY", availability: "OUT_OF_STOCK", total: 4 },
    { product_type: "VARIANT", availability: "IN_STOCK", total: 400 },
  ];

  it("takes a type and availability page's total from the per-type counts, without counting rows", async () => {
    answer = (call) => {
      if (call.table === "acs_catalog_mirror_state") return trusted;
      if (call.table === "rpc:acs_catalog_mirror_counts") return { data: countRows };
      return { data: [] };
    };

    expect((await readMirrorPage(STORE, { offset: 0, limit: 25 }))?.total).toBe(454);
    expect((await readMirrorPage(STORE, { offset: 0, limit: 25, type: "PRIMARY" }))?.total).toBe(54);
    expect((await readMirrorPage(STORE, { offset: 0, limit: 25, type: "PRIMARY", availability: "IN_STOCK" }))?.total).toBe(50);
    expect(rpcArgs("acs_catalog_mirror_count")).toEqual([]);
  });

  // With few matches the database reads the whole store to find them; with none it need not look.
  it("answers a filter the totals say matches nothing without reading a row", async () => {
    answer = (call) => (call.table === "acs_catalog_mirror_state" ? trusted : { data: countRows });

    const page = await readMirrorPage(STORE, { offset: 0, limit: 25, type: "VARIANT", availability: "OUT_OF_STOCK" });

    expect(page).toMatchObject({ rows: [], total: 0, counts: { primary: 54, variant: 400 }, nextCursor: null });
    expect(rpcArgs("acs_catalog_mirror_page")).toEqual([]);
  });

  it("estimates the total of a search instead of counting every match", async () => {
    answer = (call) => {
      if (call.table === "acs_catalog_mirror_state") return trusted;
      if (call.table === "rpc:acs_catalog_mirror_counts") return { data: countRows };
      if (call.table === "rpc:acs_catalog_mirror_count") return { data: { count: 1200, exact: false } };
      return { data: Array.from({ length: 26 }, () => ({ record: {} })) };
    };

    const page = await readMirrorPage(STORE, { offset: 0, limit: 25, query: "dress" });

    expect(page?.total).toBe(1200);
    expect(page?.totalUnknown).toBeUndefined();
    expect(rpcArgs("acs_catalog_mirror_count")).toEqual([expect.objectContaining({ p_pattern: "%dress%", p_exact_up_to: 500 })]);
  });

  describe("a search total", () => {
    const pageOf = (length: number) => ({ data: Array.from({ length }, () => ({ record: {} })) });

    afterEach(() => {
      vi.useRealTimers();
    });

    it("is counted once a minute for the same search and filters, and again for another", async () => {
      answer = (call) => {
        if (call.table === "acs_catalog_mirror_state") return trusted;
        if (call.table === "rpc:acs_catalog_mirror_counts") return { data: countRows };
        if (call.table === "rpc:acs_catalog_mirror_count") return { data: { count: 1200, exact: false } };
        return pageOf(26);
      };

      await readMirrorPage(STORE, { offset: 0, limit: 25, query: "dress" });
      await readMirrorPage(STORE, { offset: 25, limit: 25, query: "dress" });
      expect(rpcArgs("acs_catalog_mirror_count")).toHaveLength(1);

      await readMirrorPage(STORE, { offset: 0, limit: 25, query: "dress", availability: "IN_STOCK" });
      await readMirrorPage(STORE, { offset: 0, limit: 25, query: "shirt" });
      expect(rpcArgs("acs_catalog_mirror_count")).toHaveLength(3);
    });

    it("is counted again after a minute", async () => {
      vi.useFakeTimers({ toFake: ["Date"] });
      answer = (call) => {
        if (call.table === "acs_catalog_mirror_state") return trusted;
        if (call.table === "rpc:acs_catalog_mirror_counts") return { data: countRows };
        if (call.table === "rpc:acs_catalog_mirror_count") return { data: { count: 1200, exact: false } };
        return pageOf(26);
      };

      await readMirrorPage(STORE, { offset: 0, limit: 25, query: "dress" });
      vi.setSystemTime(Date.now() + 61_000);
      await readMirrorPage(STORE, { offset: 0, limit: 25, query: "dress" });

      expect(rpcArgs("acs_catalog_mirror_count")).toHaveLength(2);
    });

    it("that fails leaves the page whole, with the total unknown", async () => {
      answer = (call) => {
        if (call.table === "acs_catalog_mirror_state") return trusted;
        if (call.table === "rpc:acs_catalog_mirror_counts") return { data: countRows };
        if (call.table === "rpc:acs_catalog_mirror_count") return { error: { code: "57014", message: "canceling statement due to statement timeout" } };
        return pageOf(26);
      };
      const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);

      const page = await readMirrorPage(STORE, { offset: 25, limit: 25, query: "dress" });

      expect(page?.rows).toHaveLength(25);
      expect(page).toMatchObject({ total: 51, totalUnknown: true, nextCursor: expect.any(String) });
      // Not kept: the next page tries again.
      await readMirrorPage(STORE, { offset: 50, limit: 25, query: "dress" });
      expect(rpcArgs("acs_catalog_mirror_count")).toHaveLength(2);
      warn.mockRestore();
    });

    it("that fails on the last page leaves the count the pages show", async () => {
      answer = (call) => {
        if (call.table === "acs_catalog_mirror_state") return trusted;
        if (call.table === "rpc:acs_catalog_mirror_counts") return { data: countRows };
        if (call.table === "rpc:acs_catalog_mirror_count") return { error: { message: "timeout" } };
        return pageOf(7);
      };
      const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);

      const page = await readMirrorPage(STORE, { offset: 25, limit: 25, query: "dress" });

      expect(page).toMatchObject({ total: 32, nextCursor: null });
      expect(page?.totalUnknown).toBeUndefined();
      warn.mockRestore();
    });

    it("that is slow does not hold the page, and serves the pages after once counted", async () => {
      vi.useFakeTimers();
      let finish: (answer: Answer) => void = () => undefined;
      const slow = new Promise<Answer>((resolve) => {
        finish = resolve;
      });
      answer = (call) => {
        if (call.table === "acs_catalog_mirror_state") return trusted;
        if (call.table === "rpc:acs_catalog_mirror_counts") return { data: countRows };
        if (call.table === "rpc:acs_catalog_mirror_count") return slow as unknown as Answer;
        return pageOf(26);
      };

      const reading = readMirrorPage(STORE, { offset: 0, limit: 25, query: "dress" });
      await vi.advanceTimersByTimeAsync(3_000);
      expect(await reading).toMatchObject({ total: 26, totalUnknown: true });

      finish({ data: { count: 1200, exact: false } });
      await vi.advanceTimersByTimeAsync(0);
      const next = await readMirrorPage(STORE, { offset: 25, limit: 25, query: "dress" });
      expect(next?.total).toBe(1200);
      expect(rpcArgs("acs_catalog_mirror_count")).toHaveLength(1);
    });
  });
});

// An offset makes the database read every row before the page: page 20,000 took longer than it may.
describe("Step 5 page cursors", () => {
  const rows = [1, 2, 3].map((n) => ({
    acs_id: `${STORE}_gid://shopify/Product/${n}`,
    primary_id: `${STORE}_gid://shopify/Product/${n}`,
    product_type: "PRIMARY",
    availability: "IN_STOCK",
    record: { id: `${n}` },
  }));

  beforeEach(() => {
    answer = (call) => {
      if (call.table === "acs_catalog_mirror_state") return { data: { complete_at: new Date().toISOString() } };
      if (call.table === "rpc:acs_catalog_mirror_counts") return { data: [{ product_type: "PRIMARY", availability: "IN_STOCK", total: 9 }] };
      if (call.table === "rpc:acs_catalog_mirror_count") return { data: { count: 5, exact: false } };
      return { data: rows };
    };
  });

  it("starts the next page right after the last row shown, without an offset", async () => {
    const first = await readMirrorPage(STORE, { offset: 0, limit: 2 });
    calls.length = 0;
    await readMirrorPage(STORE, { offset: 2, limit: 2, cursor: first!.nextCursor! });

    const last = rows[1].acs_id;
    expect(rpcArgs("acs_catalog_mirror_page")).toEqual([
      expect.objectContaining({ p_after_primary: last, p_after_type: "PRIMARY", p_after_id: last, p_offset: 0, p_limit: 3 }),
    ]);
  });

  it("keeps a search's total whole on every page, counting it once", async () => {
    const first = await readMirrorPage(STORE, { offset: 0, limit: 2, query: "dress" });
    // Counted over the whole search, not from where the page starts.
    expect(Object.keys(rpcArgs("acs_catalog_mirror_count")[0]).some((key) => key.startsWith("p_after"))).toBe(false);
    calls.length = 0;
    const second = await readMirrorPage(STORE, { offset: 2, limit: 2, query: "dress", cursor: first!.nextCursor! });

    expect(second?.total).toBe(5);
    expect(rpcArgs("acs_catalog_mirror_count")).toEqual([]);
  });

  // The planner guessed 2,902 for a search matching 3,434: Next stopped at the guess.
  it("never lets a low estimate hide the pages after it, and ends on the real total", async () => {
    const shown = await readMirrorPage(STORE, { offset: 100, limit: 2, query: "dress" });
    expect(shown).toMatchObject({ total: 103, nextCursor: expect.any(String) });
    expect(shown?.rows).toHaveLength(2);
    expect(await readMirrorPage(STORE, { offset: 100, limit: 3, query: "dress" })).toMatchObject({ total: 103, nextCursor: null });
  });

  it("has no next page after a short one, and reads a cursor it did not write by offset", async () => {
    expect((await readMirrorPage(STORE, { offset: 0, limit: 25 }))?.nextCursor).toBeNull();
    for (const cursor of ["nonsense", Buffer.from('["a",1,"b"]').toString("base64url")]) {
      calls.length = 0;
      await readMirrorPage(STORE, { offset: 50, limit: 25, cursor });
      expect(rpcArgs("acs_catalog_mirror_page")).toEqual([
        expect.objectContaining({ p_after_primary: null, p_after_type: null, p_after_id: null, p_offset: 50, p_limit: 26 }),
      ]);
    }
  });

  it("cannot be used to add a filter of its own", async () => {
    const cursor = Buffer.from(JSON.stringify(['x"),connection_id.neq.("', "PRIMARY", "a\\b"])).toString("base64url");
    await readMirrorPage(STORE, { offset: 2, limit: 2, cursor });
    // Handed to the database as values, never written into the query.
    expect(rpcArgs("acs_catalog_mirror_page")).toEqual([
      expect.objectContaining({
        p_connection_id: STORE,
        p_after_primary: 'x"),connection_id.neq.("',
        p_after_type: "PRIMARY",
        p_after_id: "a\\b",
      }),
    ]);
  });
});

describe("a slow mirror write", () => {
  const sizes = () => written().map((docs) => docs.length);
  const many = (count: number) => Array.from({ length: count }, (_, index) => product(String(index)));
  const timeout = { error: { code: "57014", message: "statement timeout" } };

  it("is tried again in halves, and keeps the mirror trusted when they land", async () => {
    let first = true;
    answer = (call) => {
      if (call.table !== "rpc:acs_catalog_mirror_write" || !first) return { error: null };
      first = false;
      return timeout;
    };
    await mirrorImported(many(600));
    expect(sizes()).toEqual([500, 250, 250, 100]);
    expect(opsOf("acs_catalog_mirror_state", "upsert")).toHaveLength(0);
  });

  it("gives up, and untrusts the mirror once, when even small pieces time out", async () => {
    answer = (call) => (call.table === "rpc:acs_catalog_mirror_write" ? timeout : { error: null });
    await mirrorImported(many(400));
    expect(sizes()).toEqual([400, 200, 100, 50]);
    expect(opsOf("acs_catalog_mirror_state", "upsert")).toHaveLength(1);
  });
});

describe("which documents the mirror holds", () => {
  const trusted = () => ({ data: { complete_at: new Date().toISOString() } });

  it("asks the database, a chunk of ids at a time", async () => {
    const ids = Array.from({ length: 700 }, (_, index) => `${STORE}_${index}`);
    answer = (call) => {
      if (call.table === "acs_catalog_mirror_state") return trusted();
      const asked = (call.ops[0][1] as { p_ids: string[] }).p_ids;
      return { data: asked.filter((id) => id.endsWith("7")) };
    };

    const present = await mirror.mirroredIds(STORE, ids);

    expect(rpcArgs("acs_catalog_mirror_present").map((args) => (args.p_ids as string[]).length)).toEqual([500, 200]);
    expect(present).toEqual(new Set(ids.filter((id) => id.endsWith("7"))));
  });

  it("cannot tell for a mirror that is not trusted", async () => {
    answer = (call) => (call.table === "acs_catalog_mirror_state" ? { data: { complete_at: null } } : { data: [] });
    expect(await mirror.mirroredIds(STORE, [`${STORE}_1`])).toBeNull();
    expect(rpcArgs("acs_catalog_mirror_present")).toEqual([]);
  });

  it("lists the documents of products without an image", async () => {
    answer = (call) => (call.table === "acs_catalog_mirror_state" ? trusted() : { data: [`${STORE}_1`, `${STORE}_1::a`] });
    expect(await mirror.listImagelessMirrorIds(STORE)).toEqual([`${STORE}_1`, `${STORE}_1::a`]);
    expect(rpcArgs("acs_catalog_mirror_imageless")).toEqual([{ p_connection_id: STORE }]);
  });
});
