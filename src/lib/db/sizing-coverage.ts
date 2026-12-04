import { db } from "@/lib/supabase/server";
import { mergeCoverageRows, type CoverageRow } from "@/lib/sizing/aggregate";
import { isCacheDisabled } from "@/lib/utils/disable-cache";

/**
 * What a store actually carries, one row per (brand x audience-scoped sizing category).
 *
 * This is the aggregate that stands in for a product table. Read as the `categories_needed` input to
 * chart research, at index time to decode this store's own raw size strings into a brand's real
 * labels, and by a delta sync to tell a genuinely new brand from an already-covered one.
 */

export const BRAND_TYPES = ["unclassified", "global", "private", "none"] as const;

/** How a brand routes after classification.
 *  - `global`   recognizable brand with a findable public chart -> web research
 *  - `private`  a store's own label, no public chart exists -> manual fill
 *  - `none`     no brand on these rows at all -> manual fill, grouped by category
 *  `none` is deliberately not the same as `unclassified`: routing reads this column directly, so
 *  collapsing the two would send unbranded rows to the paid web-search queue. */
export type BrandType = (typeof BRAND_TYPES)[number];

export const RESEARCH_STATUSES = ["pending", "found", "not_found", "not_covered", "failed"] as const;

/** Why this row does or does not have a chart behind it. See the column comment in
 *  20260904100000_sizing_research_outcomes.sql — an absent chart has several causes that need
 *  different things from the merchant, and `pending` covers both "not researched yet" and the
 *  private/unbranded rows that are never researched at all. */
export type ResearchStatus = (typeof RESEARCH_STATUSES)[number];

export interface SizingCoverageRow extends CoverageRow {
  id: string;
  connectionId: string;
  brandType: BrandType;
  /** The established brand `brandName` refers to, when the classifier could name one — "Claudie
   *  Pierlot" for a store filing it as "CLAUDIE". Null for private and unbranded rows, and for
   *  anything not classified yet. Phase 4 searches under this in preference to `brandName`. */
  brandCanonicalName: string | null;
  researchStatus: ResearchStatus;
  researchNote: string | null;
  updatedAt: string;
}

/** A brand's classification: what it is, and which company it turned out to be. */
export interface BrandClassification {
  brandType: BrandType;
  canonicalName: string | null;
}

function rowToCoverage(row: Record<string, unknown>): SizingCoverageRow {
  return {
    id: row.id as string,
    connectionId: row.connection_id as string,
    brandKey: (row.brand_key as string) ?? "",
    brandName: (row.brand_name as string | null) ?? null,
    brandType: (row.brand_type as BrandType) ?? "unclassified",
    brandCanonicalName: (row.brand_canonical_name as string | null) ?? null,
    sizingCategory: row.sizing_category as string,
    skuCount: (row.sku_count as number) ?? 0,
    storeCategoryPaths: (row.store_category_paths as string[][]) ?? [],
    sampleSkus: (row.sample_skus as SizingCoverageRow["sampleSkus"]) ?? [],
    rawFormats: (row.raw_formats as SizingCoverageRow["rawFormats"]) ?? {},
    audienceHints: (row.audience_hints as SizingCoverageRow["audienceHints"]) ?? {},
    researchStatus: (row.research_status as ResearchStatus) ?? "pending",
    researchNote: (row.research_note as string | null) ?? null,
    updatedAt: row.updated_at as string,
  };
}

/** Chunked so a store with a wide brand spread doesn't put its whole coverage set in one statement. */
const UPSERT_CHUNK = 200;

/**
 * Writes a completed scan's coverage, replacing whatever the previous scan left behind.
 *
 * Delete-then-insert rather than upsert-and-leave. A re-scan after the merchant deselects a category
 * has to be able to *remove* rows, and an upsert can only ever add or update — so brands the store
 * no longer carries would keep generating research requests and gap templates forever.
 *
 * `brand_type` is the one thing carried across: re-scanning a catalog should not throw away a
 * classification that has already been paid for, and a brand's global/private nature does not change
 * because the merchant added a collection. Rows whose brand is new come back `unclassified`, so
 * Phase 3 only ever pays for what it has not already classified.
 *
 * `research_status` deliberately does *not* survive, unlike `brand_type`. The expensive artifact of
 * research is the chart, and that lives in `sizing_charts` — where the registry short-circuit finds
 * it again without a new search. What resets is only the *reason a chart is missing*, which is worth
 * re-establishing: a brand the finder failed on last week may publish a guide today, and carrying
 * `not_found` across would mean it was never looked for again.
 */
export async function replaceSizingCoverage(connectionId: string, rows: CoverageRow[]): Promise<boolean> {
  const previousTypes = await getBrandTypes(connectionId);

  forgetSizingCoverage(connectionId);
  const { error: deleteError } = await db.from("sizing_coverage").delete().eq("connection_id", connectionId);
  if (deleteError) {
    console.error("[db/sizing-coverage replaceSizingCoverage delete]", connectionId, deleteError);
    return false;
  }

  for (let i = 0; i < rows.length; i += UPSERT_CHUNK) {
    const payload = rows.slice(i, i + UPSERT_CHUNK).map((row) => ({
      connection_id: connectionId,
      brand_key: row.brandKey,
      brand_name: row.brandName,
      brand_type: previousTypes.get(row.brandKey)?.brandType ?? "unclassified",
      brand_canonical_name: previousTypes.get(row.brandKey)?.canonicalName ?? null,
      sizing_category: row.sizingCategory,
      sku_count: row.skuCount,
      store_category_paths: row.storeCategoryPaths,
      sample_skus: row.sampleSkus,
      raw_formats: row.rawFormats,
      audience_hints: row.audienceHints,
    }));

    const { error } = await db.from("sizing_coverage").insert(payload);
    if (error) {
      console.error("[db/sizing-coverage replaceSizingCoverage insert]", connectionId, error);
      forgetSizingCoverage(connectionId);
      return false;
    }
  }

  // Again after the writes: a read that started between the delete and the last insert must not
  // be what the next screen is served.
  forgetSizingCoverage(connectionId);
  return true;
}

/**
 * Adds a sync's coverage to what Setup wrote, without removing anything.
 *
 * The opposite trade from `replaceSizingCoverage`: a sync reads only the store's new products, so a
 * row it did not reach is still stocked, not gone. A pair Setup already has keeps its row — and its
 * classification and research outcome — with the sync's counts added; a new pair takes the brand's
 * existing type when the brand is known from another category, and is `unclassified` only when the
 * brand itself is new. That last group is exactly what the sync then classifies.
 */
export async function mergeSizingCoverage(connectionId: string, rows: CoverageRow[]): Promise<boolean> {
  if (rows.length === 0) return true;
  const [current, types] = await Promise.all([
    listSizingCoverage(connectionId, { fresh: true }).catch(() => null),
    getBrandTypes(connectionId),
  ]);
  if (!current) return false;
  const byPair = new Map(current.map((row) => [`${row.brandKey}\u0000${row.sizingCategory}`, row]));

  const payload = rows.map((row) => {
    const existing = byPair.get(`${row.brandKey}\u0000${row.sizingCategory}`);
    const merged = existing ? mergeCoverageRows(existing, row) : row;
    return {
      connection_id: connectionId,
      brand_key: merged.brandKey,
      brand_name: merged.brandName,
      brand_type: existing?.brandType ?? types.get(row.brandKey)?.brandType ?? "unclassified",
      brand_canonical_name: existing?.brandCanonicalName ?? types.get(row.brandKey)?.canonicalName ?? null,
      sizing_category: merged.sizingCategory,
      sku_count: merged.skuCount,
      store_category_paths: merged.storeCategoryPaths,
      sample_skus: merged.sampleSkus,
      raw_formats: merged.rawFormats,
      audience_hints: merged.audienceHints,
      updated_at: new Date().toISOString(),
    };
  });

  forgetSizingCoverage(connectionId);
  for (let i = 0; i < payload.length; i += UPSERT_CHUNK) {
    const { error } = await db
      .from("sizing_coverage")
      .upsert(payload.slice(i, i + UPSERT_CHUNK), { onConflict: "connection_id,brand_key,sizing_category" });
    if (error) {
      console.error("[db/sizing-coverage mergeSizingCoverage]", connectionId, error);
      forgetSizingCoverage(connectionId);
      return false;
    }
  }
  forgetSizingCoverage(connectionId);
  return true;
}

/**
 * Existing classifications keyed by brand, so a re-scan can preserve them.
 *
 * Keyed on brand rather than (brand, category) because global/private is a property of the brand
 * itself — Nike does not become a private label in the category a merchant added yesterday.
 *
 * The canonical name travels with the type because it is part of the same answer: the classifier
 * worked out *which company* this is in order to say it was global, and re-reading the catalog does
 * not change that.
 */
async function getBrandTypes(connectionId: string): Promise<Map<string, BrandClassification>> {
  const rows: Array<Record<string, unknown>> = [];
  for (let from = 0; ; from += READ_PAGE) {
    const { data, error } = await db
      .from("sizing_coverage")
      .select("brand_key, brand_type, brand_canonical_name")
      .eq("connection_id", connectionId)
      .neq("brand_type", "unclassified")
      .order("id", { ascending: true })
      .range(from, from + READ_PAGE - 1);

    if (error) {
      console.error("[db/sizing-coverage getBrandTypes]", connectionId, error);
      return new Map();
    }

    const page = (data as Array<Record<string, unknown>>) ?? [];
    rows.push(...page);
    if (page.length < READ_PAGE) break;
  }

  const types = new Map<string, BrandClassification>();
  for (const row of rows) {
    types.set((row.brand_key as string) ?? "", {
      brandType: row.brand_type as BrandType,
      canonicalName: (row.brand_canonical_name as string | null) ?? null,
    });
  }
  return types;
}

/**
 * Coverage read per connection in the last few seconds.
 *
 * Every Setup screen's request reads the whole coverage set (the run, the sample page, charts, the
 * brand mapping, Stage 5's brand types), so a merchant moving between stages read it several times a
 * second for an answer that only changes when a scan, a classification or a research outcome writes
 * it — and each of those writes goes through this module, which drops the memo. On `globalThis` so
 * separately bundled route handlers share it. The short age bounds what another server instance's
 * write could leave stale here.
 */
const COVERAGE_MEMO_MS = 15_000;

function coverageMemo(): Map<string, { at: number; rows: Promise<SizingCoverageRow[]> }> {
  const holder = globalThis as typeof globalThis & {
    __personaCoverageMemo?: Map<string, { at: number; rows: Promise<SizingCoverageRow[]> }>;
  };
  holder.__personaCoverageMemo ??= new Map();
  return holder.__personaCoverageMemo;
}

/** Drops the memo after this connection's coverage changed. */
export function forgetSizingCoverage(connectionId: string): void {
  coverageMemo().delete(connectionId);
}

/**
 * Rows per request. The API returns at most 1,000 rows however many match, so one unpaged read of a
 * large catalog's coverage (a 54,000-product store has 1,258 brand × category rows) silently dropped
 * every row past the first thousand: those brands were never classified, researched or shown.
 */
const READ_PAGE = 1000;

async function readSizingCoverage(connectionId: string): Promise<SizingCoverageRow[]> {
  const rows: Array<Record<string, unknown>> = [];
  for (let from = 0; ; from += READ_PAGE) {
    const { data, error } = await db
      .from("sizing_coverage")
      .select("*")
      .eq("connection_id", connectionId)
      .order("sku_count", { ascending: false })
      // A unique tiebreak, so rows with equal counts cannot shift between pages.
      .order("id", { ascending: true })
      .range(from, from + READ_PAGE - 1);

    if (error) {
      console.error("[db/sizing-coverage listSizingCoverage]", connectionId, error);
      throw error;
    }

    const page = (data as Array<Record<string, unknown>>) ?? [];
    rows.push(...page);
    if (page.length < READ_PAGE) break;
  }

  return rows.map(rowToCoverage);
}

/**
 * `fresh` skips the memo, for the one screen that colours rows by brand type. A page served from a
 * memo taken before a scan or classification finished joins its rows against the previous scan's
 * brand keys, and every brand it does not know comes back unclassified — the first table view of
 * Stage 2 painted grey until something else forced a re-read.
 */
export async function listSizingCoverage(
  connectionId: string,
  options: { fresh?: boolean } = {}
): Promise<SizingCoverageRow[]> {
  if (options.fresh) {
    forgetSizingCoverage(connectionId);
    return readSizingCoverage(connectionId);
  }
  if (isCacheDisabled()) return readSizingCoverage(connectionId).catch(() => []);
  const memo = coverageMemo();
  const hit = memo.get(connectionId);
  let entry = hit && Date.now() - hit.at <= COVERAGE_MEMO_MS ? hit : undefined;
  if (!entry) {
    entry = { at: Date.now(), rows: readSizingCoverage(connectionId) };
    memo.set(connectionId, entry);
  }
  try {
    // A copy per caller: several screens share one read, and none may see another's edits to it.
    return structuredClone(await entry.rows);
  } catch {
    // A failed read is not remembered, so the next request tries again.
    if (memo.get(connectionId) === entry) memo.delete(connectionId);
    return [];
  }
}

/**
 * Which of these brands are *provably* global, because a public guide was found and stored for them.
 *
 * A deliberate cross-merchant read, and the only one in this module. That a brand is a real
 * manufacturer publishing a public size guide is objective and store-independent, so the second store
 * to sell Nike should not pay to work that out again. Nothing merchant-specific crosses the boundary
 * — only the brand key, which came off a public label in the first place.
 *
 * Proof is a chart in the shared registry, not a `brand_type` of `global`. This used to read the
 * classification, which meant one model's guess about one store's catalog became every later store's
 * answer without anything ever checking it: a house label called "Haus" classified global here was
 * inherited by the next merchant with a "Haus" label, and inherited *before* the model was asked, so
 * the mistake could not be revisited. A stored chart is the one artifact that says the brand really
 * does publish a guide, and it is also what survives a re-scan — `research_status` does not.
 *
 * Restricted to the shared rows (`connection_id is null`), which is what research writes for a global
 * brand. A merchant's own hand-filled chart is connection-scoped, and counting it as proof would let
 * one merchant filling in a chart for their own label promote that label globally for everyone.
 *
 * Returns the canonical name alongside each key, taken from whichever store already resolved it, so
 * the inheriting store does not have to ask a model the same question again. Null where nobody has one
 * yet — the caller decides what to record in that case.
 */
export async function getProvenGlobalBrands(brandKeys: string[]): Promise<Map<string, string | null>> {
  if (brandKeys.length === 0) return new Map();

  const { data, error } = await db
    .from("sizing_charts")
    .select("brand_key")
    .is("connection_id", null)
    .in("brand_key", brandKeys);

  if (error) {
    console.error("[db/sizing-coverage getProvenGlobalBrands charts]", error);
    return new Map();
  }

  const proven = [...new Set(((data as Array<Record<string, unknown>>) ?? []).map((row) => row.brand_key as string))];
  const names = new Map<string, string | null>(proven.map((key) => [key, null]));
  if (proven.length === 0) return names;

  const { data: named, error: namedError } = await db
    .from("sizing_coverage")
    .select("brand_key, brand_canonical_name")
    .in("brand_key", proven)
    .not("brand_canonical_name", "is", null);

  if (namedError) {
    // The types are still usable without the names, and the caller falls back to the store's own
    // string — a worse search key for a brand that, having a chart already, is never searched.
    console.error("[db/sizing-coverage getProvenGlobalBrands names]", namedError);
    return names;
  }

  for (const row of (named as Array<Record<string, unknown>>) ?? []) {
    names.set(row.brand_key as string, row.brand_canonical_name as string);
  }

  return names;
}

/**
 * Applies a classification to every row of a brand in one statement.
 *
 * Per brand rather than per row because that is how the model is asked: one decision per distinct
 * brand string, applied deterministically to all of its categories. A brand with 50 categories costs
 * one classification, not 50.
 *
 * `canonicalName` is written whenever it is given, including as `null`. That matters for the demotion
 * path: a brand research proved publishes nothing is no longer the company the classifier thought it
 * was, and leaving a stale canonical name behind would keep sending the next search after it.
 */
export async function setBrandType(
  connectionId: string,
  brandKey: string,
  brandType: BrandType,
  canonicalName?: string | null
): Promise<boolean> {
  const patch: Record<string, unknown> = { brand_type: brandType, updated_at: new Date().toISOString() };
  if (canonicalName !== undefined) patch.brand_canonical_name = canonicalName;

  const { data, error } = await db
    .from("sizing_coverage")
    .update(patch)
    .eq("connection_id", connectionId)
    .eq("brand_key", brandKey)
    .select("id")
    .limit(1);
  forgetSizingCoverage(connectionId);

  if (error) {
    console.error("[db/sizing-coverage setBrandType]", connectionId, brandKey, error);
    return false;
  }

  // An update matching zero rows is a successful HTTP/database operation, but it did not persist
  // the verdict. Reporting it as success lets the sizing run advance with that brand still marked
  // `unclassified`, so require evidence that at least one coverage row was actually touched.
  if (!data || data.length === 0) {
    console.error("[db/sizing-coverage setBrandType] no matching rows", connectionId, brandKey);
    return false;
  }

  return true;
}

/**
 * Puts research outcomes back to `pending` so a re-run treats those rows as unanswered.
 *
 * Needed because every other reader treats a recorded outcome as settled: a row marked `not_found`
 * shows the merchant a hand-fill gap rather than a brand still worth searching for. Without this, a
 * re-run after fixing extraction would repeat the previous verdict on every row it did not manage
 * to change.
 *
 * Scoped to a brand list, or the whole connection when none is given, so a merchant can retry one
 * stubborn brand without discarding what the rest of the pass already established.
 */
export async function resetResearchOutcomes(connectionId: string, brandKeys?: string[]): Promise<boolean> {
  if (brandKeys && brandKeys.length === 0) return true;

  let query = db
    .from("sizing_coverage")
    .update({ research_status: "pending", research_note: null, updated_at: new Date().toISOString() })
    .eq("connection_id", connectionId);

  if (brandKeys) query = query.in("brand_key", brandKeys);

  const { error } = await query;
  forgetSizingCoverage(connectionId);
  if (error) {
    console.error("[db/sizing-coverage resetResearchOutcomes]", connectionId, error);
    return false;
  }

  return true;
}

/**
 * Records what research concluded about specific categories of one brand.
 *
 * Scoped to a category list rather than the whole brand, because one brand's outcome is genuinely
 * per category: a guide can cover men's tops and say nothing about boys' hats, and marking the
 * whole brand `not_covered` would erase the chart it did produce. It also keeps a re-run from
 * overwriting categories that were already resolved on an earlier pass.
 */
export async function setResearchOutcomes(
  connectionId: string,
  brandKey: string,
  sizingCategories: string[],
  status: ResearchStatus,
  note: string | null = null
): Promise<boolean> {
  if (sizingCategories.length === 0) return true;

  const { error } = await db
    .from("sizing_coverage")
    .update({ research_status: status, research_note: note, updated_at: new Date().toISOString() })
    .eq("connection_id", connectionId)
    .eq("brand_key", brandKey)
    .in("sizing_category", sizingCategories);
  forgetSizingCoverage(connectionId);

  if (error) {
    console.error("[db/sizing-coverage setResearchOutcomes]", connectionId, brandKey, status, error);
    return false;
  }

  return true;
}
