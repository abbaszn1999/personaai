/**
 * The wire contract between the sizing API routes and the pipeline UI.
 *
 * Separate from `./types.ts` on purpose: that file holds the demo-derived display shapes still fed by
 * `./mocks`, and mixing the two would make it impossible to tell at a glance which stages are real.
 * Everything here is produced by a server route and is safe to trust.
 *
 * Declared rather than imported from the server modules because these are client types — importing
 * `lib/db/*` from a component would pull the Supabase server client into the browser bundle.
 */

// The one exception, and it does not breach that rule: `chart-schema` is a pure module with no
// Supabase import, and this is a type-only import that is erased before bundling. Re-declaring
// `SizeChartRow` here would mean two definitions of the row shape that the whole filter depends on.
import type { SizeChartRow } from "@/lib/sizing/chart-schema";
import type { LeafSourceLink } from "@/lib/catalog/storefront-links";
import type { BrandLeafSourceLinks } from "@/lib/sizing/brand-leaf-sources";
// Stage numbering lives in `./types.ts`, which imports nothing at all, so this direction is safe.
import { LAST_STAGE, type StageNumber } from "./types";

export type SizingRunStatus = "pending" | "running" | "blocked" | "complete" | "failed";
export type SizingRunStage =
  | "scan"
  | "classify"
  | "research"
  | "gap_fill"
  /** Legacy internal parked state after Stage 4; now opens Stage 5 Active Overview. */
  | "assign"
  | "resolve"
  | "publish";

/** What the `scan` stage is doing inside itself. Null on every other stage, because no other stage is
 *  more than one thing. See `SIZING_RUN_PHASES` in `lib/db/sizing-runs` for why this exists. */
export type SizingRunPhase = "walking" | "aggregating";

/** How a brand routes after classification. `none` (no brand at all) is deliberately distinct from
 *  `unclassified` (not yet decided) — the first goes to manual fill, the second to nothing yet. */
export type ServerBrandType = "unclassified" | "global" | "private" | "none";

export interface SizingRun {
  id: string;
  connectionId: string;
  kind: "setup" | "delta";
  status: SizingRunStatus;
  stage: SizingRunStage;
  productsScanned: number;
  /** Products left out of the setup because they have no image; they are never published. */
  productsWithoutImage?: number;
  phase: SizingRunPhase | null;
  /** Units done within the phase, and what it expects in total. Either can be null: the walk has no
   *  denominator until it ends, and aggregation has no unit worth counting. */
  phaseDone: number | null;
  phaseTotal: number | null;
  /** Brands Stage 4 has been authorised to research, drained as each finishes. Empty means research is
   *  parked — it never starts on its own any more. */
  researchBrandKeys: string[];
  /** The brand a research tick is inside right now, so the queue can name it. Null between brands. */
  researchCurrentBrandKey: string | null;
  /** Whether the live request is a Regenerate rather than a first Generate. */
  researchForce: boolean;
  error: string | null;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CoverageBrand {
  brandKey: string;
  name: string | null;
  brandType: ServerBrandType;
  skuCount: number;
  share: number;
  sizingCategories: string[];
  rawFormatCount: number;
  /** The merchant's own category paths behind this row, root-first. Populated only for the
   *  unbranded sentinel — see `CoverageBrand` in `lib/sizing/summary.ts`. */
  storeCategoryPaths: string[][];
  /** Persona subcategories this row's stock sits in, most stocked first. Private and unbranded rows only. */
  personaLeaves?: string[];
}

export interface CoverageCategory {
  key: string;
  label: string;
  skuCount: number;
  brandCount: number;
  measurements: string[];
}

export interface CoverageSummary {
  totalSkus: number;
  chartsNeeded: number;
  brands: CoverageBrand[];
  categories: CoverageCategory[];
  counts: Record<ServerBrandType, number>;
}

/** Tab 2's output in the doc's exact shape. Brands appear once as unique names; only the null case
 *  is row-level, because an unbranded product has no brand name to group under. */
export interface BrandIdentification {
  global_brands: string[];
  private_brands: string[];
  null_records: string[];
}

export interface RoutingDestination {
  brands: string[];
  /** One per (brand x sizing category) — the real unit of work. A brand count understates it, since
   *  one brand carried in five categories needs five charts. */
  charts: number;
  skuCount: number;
}

export interface NullGroup {
  sizingCategory: string;
  label: string;
  productCount: number;
}

/** Tab 3. Pure deterministic routing of Tab 2's lists — no agent involved. */
export interface RoutingPlan {
  webSearch: RoutingDestination;
  manualFillBrands: RoutingDestination;
  manualFillNulls: RoutingDestination & { groups: NullGroup[] };
  /** Not a destination: an unclassified brand is not yet routable, and defaulting it into a queue
   *  costs either a wasted paid search or a merchant hand-typing a chart that already exists. */
  unclassified: RoutingDestination;
}

export interface SizingRunResponse {
  run: SizingRun | null;
  summary: CoverageSummary;
  identification: BrandIdentification;
  routing: RoutingPlan;
  mappingApproved: boolean;
  /** When shoppers' catalog was last published, even while a newer setup run is in progress. */
  lastPublishedAt?: string | null;
  personaMappingUpdatedAt?: string | null;
}

export type BrandMappingStatus = "needs_mapping" | "ready";

export interface DiscoveredBrandMapping {
  rawKey: string;
  labels: string[];
  skuCount: number;
  sizingCategories: string[];
}

export interface CanonicalBrandOption {
  canonicalKey: string;
  canonicalName: string;
  shared: boolean;
}

export interface CanonicalBrandGroup extends CanonicalBrandOption {
  rawKeys: string[];
}

export interface BrandMappingResponse {
  ready: boolean;
  status: BrandMappingStatus;
  confirmedAt: string | null;
  sourceFingerprint: string;
  brands: DiscoveredBrandMapping[];
  groups: CanonicalBrandGroup[];
  targets: CanonicalBrandOption[];
  /** The store's own labels and how they are grouped. Optional to group; never blocks `ready`. */
  privateBrands: DiscoveredBrandMapping[];
  privateGroups: CanonicalBrandGroup[];
}

// ─── Stage 4: researched charts and the gaps between them ─────────────────────

/** Why a (brand x sizing category) does or does not have a chart. Mirrors `research_status` on
 *  `sizing_coverage` — `pending` covers both "no research pass yet" and the private/unbranded rows
 *  that are never researched at all. */
export type ResearchStatus = "pending" | "found" | "not_found" | "not_covered" | "failed";

export type ChartQualityCode = "no_bounds" | "point_bounds" | "mixed_scales" | "too_few_rows" | "no_source";

/** A defect found in the chart itself, independently of the model's own `confidence`. */
export interface ChartQualityFlag {
  code: ChartQualityCode;
  severity: "error" | "warning";
  label: string;
  detail: string;
}

/** Who a published size table is for, read off the brand's own guide page. Mirrors `AUDIENCES` in
 *  `lib/sizing/keys.ts`. */
export type ChartAudience = "mens" | "womens" | "boys" | "girls" | "kids" | "unisex";

/**
 * One stored chart, ready to render.
 *
 * `headers`/`rows` are display strings built server-side from the flat `<measurement>_min/_max`
 * rows plus the row's label aliases, so the table and the modal need no knowledge of the
 * measurement vocabulary — and so the mock-fed sync views and this real data can share one modal.
 *
 * Several of these share one `(brandKey, sizingCategory)` by design — doc Part 5 has a brand
 * publishing however many chart variants it publishes, and research discovering them rather than
 * fitting them to a list. `variantName` is what tells them apart and what Phase 5's dropdown offers.
 */
export interface ResearchedChart {
  id: string;
  brand: string;
  brandKey: string;
  /** The raw sizing key — a bare garment group, e.g. `tops`. Shown verbatim: a friendly label would
   *  hide exactly the kind of miscategorisation this screen exists to catch. */
  sizingCategory: string;
  /** Doc Part 5. Which of the brand's chart lines this is — `Men`, `Women Petite`, `Tommy Jeans
   *  Men`. Free-form: research discovers the brand's real variants rather than fitting them to a
   *  fixed list every brand must satisfy. */
  variantName: string;
  audience: ChartAudience;
  /** The source table's verbatim heading, e.g. `TOMMY JEANS SIZES — DRESSES`. Provenance rather than
   *  identity — it says which page the variant was transcribed from. */
  sourceTitle: string;
  skuCount: number;
  /** Regional scales this chart carries, pre-joined for display — `EU · UK · US`. Derived from the
   *  rows server-side; empty when the source published alpha labels only. */
  labelSystems: string;
  /** 0-100, to match the demo display scale. Stored 0-1. */
  confidence: number;
  lastUpdated: string;
  sourceUrl: string | null;
  provenance: "research" | "manual" | "merchant";
  /** True for a row from the shared global registry rather than this store's private chart table. */
  shared: boolean;
  headers: string[];
  rows: Record<string, string>[];
  /** The stored measurement rows behind the display `rows`, so Make Template can fork a copy
   *  without re-parsing formatted strings. */
  chartRows: SizeChartRow[];
  quality: ChartQualityFlag[];
  /** The Persona leaf keys this exact chart claims — see `coversLeaves` on the server-side
   *  `ResearchedChartResult` in `chart-results.ts`. */
  coversLeaves: string[];
  /** Whether a merchant should check this chart before it drives recommendations. Decided on the
   *  server so there is one confidence bar in the system rather than one per component. */
  needsReview: boolean;
}

/** A (brand x sizing category) with no chart behind it, and the reason why. */
export interface ChartGap {
  id: string;
  brandKey: string;
  brandName: string;
  brandType: ServerBrandType;
  sizingCategory: string;
  skuCount: number;
  storeCategoryPaths: string[][];
  researchStatus: ResearchStatus;
  researchNote: string | null;
  /** Status and brand type already resolved into one phrase, so the table doesn't re-derive it. */
  reason: string;
  sampleSkus: { sku: string | null; title: string; imageUrl: string | null }[];
  /** Stocked Persona leaves no chart claims yet, most stocked first. */
  missingLeaves: string[];
  /** Products per missing leaf. */
  missingLeafCounts: Record<string, number>;
  /** Why the brand's own source has nothing for a missing leaf, where that has been verified. */
  missingLeafReasons?: Record<string, string>;
  /** True when the pair already has a chart and only some subcategories are still uncovered. */
  partial: boolean;
}

/**
 * Where one global brand stands in Stage 4's queue. Mirrors `BrandResearchStatus` in
 * `lib/sizing/chart-results.ts`.
 *
 * `queued` and `researching` come from the run's persisted scope rather than from anything stored on
 * the brand, which is why the server has to compute them: the client cannot join a brand against a
 * research authorisation it never sees.
 */
export type BrandResearchStatus =
  | "pending"
  | "queued"
  | "researching"
  | "done"
  | "partial"
  | "not_found"
  | "failed";

/** One row of Stage 4's brand table — the grain the Generate button works on, since one web search
 *  covers every parent a brand publishes. */
export interface BrandResearchRow {
  brandKey: string;
  brandName: string;
  /** What the search runs on, where classification named the company behind a store's abbreviation.
   *  Shown so an empty result is explicable rather than mysterious. */
  searchName: string;
  status: BrandResearchStatus;
  skuCount: number;
  sizingCategories: string[];
  chartedCategories: number;
  partialCategories: number;
  missingLeaves: string[];
  missingSkuCount: number;
  chartCount: number;
  note: string | null;
  /** Original merchant brand labels routed through this canonical Stage 4 row. */
  memberBrands: { brandKey: string; brandName: string; skuCount: number }[];
}

export interface SizingChartsResponse {
  charts: ResearchedChart[];
  /** Global brands only. Private and unbranded rows keep their manual-fill tabs, because a web search
   *  cannot help either and offering Generate there would only waste a paid request. */
  brands: BrandResearchRow[];
  /** Private labels needing a hand-filled chart. */
  notFound: ChartGap[];
  /** Global brands' categories and subcategories the shared registry does not cover. Shown on the
   *  Global brands tab under the brand's charted row; only support can add them. */
  globalGaps: ChartGap[];
  /** The unbranded sentinel's rows, grouped by category rather than brand. */
  noBrand: ChartGap[];
  totals: {
    chartsFound: number;
    brandsCharted: number;
    chartedSkus: number;
    /** Every (brand x sizing category) needing a chart — charted or not. */
    pairsNeeded: number;
    gapSkus: number;
  };
  /** False until a research pass has recorded an outcome anywhere, which is what separates "no gaps"
   *  from "nothing has run yet" — two states that otherwise render as the same empty table. */
  researched: boolean;
  mappedLeaves: string[];
  leafCounts: Array<{ brandKey: string; leafKey: string; skuCount: number }>;
  /** The store collections or categories each leaf was mapped from, with their storefront links. */
  leafSources: Record<string, LeafSourceLink[]>;
  /** Per chart brand and leaf: only the collections holding that brand's items, as storefront links
   *  already filtered to the brand. Empty until a scan has saved collections per product. */
  brandLeafSources: BrandLeafSourceLinks;
}

export const EMPTY_CHARTS_RESPONSE: SizingChartsResponse = {
  charts: [],
  brands: [],
  notFound: [],
  globalGaps: [],
  noBrand: [],
  totals: { chartsFound: 0, brandsCharted: 0, chartedSkus: 0, pairsNeeded: 0, gapSkus: 0 },
  researched: false,
  mappedLeaves: [],
  leafCounts: [],
  leafSources: {},
  brandLeafSources: {},
};

/**
 * A product filed in categories that disagree about what it is: a T-shirt that is also in a
 * collection mapped to jeans, or a men's and a women's path. `paths[0]` is the one it is sized on.
 */
export interface SizingSamplePathConflict {
  /** `group`: different measurements decide the size. `department`: different bodies. */
  kind: "group" | "department";
  paths: Array<{ personaPath: string; storeCategory: string }>;
}

export interface SizingSampleRow {
  externalId: string;
  sku: string | null;
  title: string;
  imageUrl: string | null;
  price: number | null;
  currency: string | null;
  inStock: boolean;
  brand: string | null;
  brandType: ServerBrandType;
  /** The parent this product is sized on, already including any Stage 2 correction — what the scan
   *  will actually use. */
  sizingCategory: string | null;
  sizingCategoryLabel: string | null;
  /** What the category mapping alone gives it. Differs from `sizingCategory` only where the merchant
   *  corrected this product, which is how the row can say so instead of presenting a hand-made
   *  choice as though the path produced it. */
  inheritedCategory: string | null;
  sizes: string[];
  rawFormat: string | null;
  /** The merchant category the product is sized from, root first. */
  storeCategoryPath: string[];
  /** That category's Persona mapping, readable ("Women > Tops > T-Shirts"). Null when unmapped. */
  personaPath: string | null;
  personaLeafKey: string | null;
  /** The merchant ancestor the mapping came from, when the product's own category has none. */
  mappingInheritedFrom: string[] | null;
  /** Set when the product's categories map to different size groups or bodies. */
  pathConflict: SizingSamplePathConflict | null;
  /** Present only when Stage 5 requests `include=resolution`. */
  primaryLeafKey?: string | null;
  canonicalBrandKey?: string;
  resolutionStatus?: import("@/lib/sizing/product-chart").ProductChartStatus;
  canonicalSizes?: string[];
  chartId?: string | null;
  chartVariantName?: string | null;
  chartRows?: import("@/lib/sizing/chart-schema").SizeChartRow[];
  chartKey?: string | null;
}

/** Products that would publish without a size chart, grouped by brand, subcategory and reason. */
export interface UnresolvedSizingGroup {
  brandKey: string;
  brandName: string | null;
  leafKey: string | null;
  status: Exclude<import("@/lib/sizing/product-chart").ProductChartStatus, "matched">;
  count: number;
  sampleSkus: string[];
}

export interface SizingResolutionSummary {
  /** Products that will publish — matched plus unresolved. Products the mapping leaves out are
   *  counted in `excluded` instead. */
  total: number;
  excluded?: number;
  unresolvedGroups?: UnresolvedSizingGroup[];
  /** Exact generated VARIANT record count before publish. Authoritative ACS supplies this directly
   * after publish, so older responses may omit it. */
  variantCount?: number;
  matched: number;
  unresolved: number;
  matchPercent: number;
  byStatus: Record<import("@/lib/sizing/product-chart").ProductChartStatus, number>;
  chartCount: number;
  canonicalBrandCount: number;
  unmatchedLabels: Array<{ label: string; count: number; exampleSku: string | null }>;
  brandMappingCurrent: boolean;
  /** Scanned products the store no longer returns (deleted or unpublished since the scan). */
  unavailable?: number;
  /** Products with no image, left out of the setup and never published. */
  withoutImage?: number;
  /** When the numbers shown were computed (epoch ms). */
  builtAt?: number;
  /** True while a newer computation is running; the screen re-asks until it is false. */
  refreshing?: boolean;
  /** Present while the products are still being counted: the numbers so far cover `done` of
   *  `total` products. */
  progress?: { done: number; total: number };
}

export interface AcsStageFiveRow {
  id: string;
  type: "PRIMARY" | "VARIANT" | "COLLECTION";
  primaryProductId: string | null;
  title: string;
  sku: string | null;
  imageUrl: string | null;
  price: number | null;
  currency: string | null;
  availability: "IN_STOCK" | "OUT_OF_STOCK" | "PREORDER" | "BACKORDER" | "UNKNOWN";
  brand: string | null;
  brandType: ServerBrandType;
  categories: string[];
  sizes: string[];
  fitLeaf: string | null;
  fitGroup: string | null;
  fitAudience: string | null;
  fitChartVariant: string | null;
  fitSizeLabels: string[];
  fitRows: string[];
}

export interface AcsStageFiveResponse {
  rows: AcsStageFiveRow[];
  /** Generated mapper output before first publish; authoritative ProductService data afterward. */
  source: "preview" | "acs";
  total: number;
  /** The search or brand total could not be counted in time: `total` is what the pages show so far,
   *  and one more while there is a next page. */
  totalUnknown?: boolean;
  pageSize: number;
  offset: number;
  /** Hand back as `cursor` for the next page, which is then read from where this one ended. */
  nextCursor?: string | null;
  /** Present in preview mode: PRIMARY records contained in this final ACS-record page. */
  pageProductCount?: number;
  counts: {
    primary: number;
    variant: number;
    inStock: number;
    outOfStock: number;
    otherAvailability: number;
  };
  /** When the records shown were read or generated (epoch ms). */
  builtAt?: number;
  /** True while a newer read is running behind this answer; the screen re-asks until it is false. */
  refreshing?: boolean;
  /** Present while the products are still being counted: the numbers so far cover `done` of
   *  `total` products. */
  progress?: { done: number; total: number };
}

export interface SizingSampleResponse {
  rows: SizingSampleRow[];
  /** Opaque position of the next page, null at the end of the selection. Never computed by the
   *  client: Shopify pages by cursor, so there is no arithmetic that turns page 3 into page 4. */
  nextCursor: string | null;
  pageSize: number;
  /** Products across the whole selection, independent of any filter — what "All items" means. Null
   *  when the request didn't ask for a count, which is every page turn after the first: it doesn't
   *  change as you flip through, or when a filter is applied. */
  selectionTotal: number | null;
  /** False when the total had to be summed across category groups and so double-counts products
   *  filed in more than one. Drives whether the UI says "600" or "about 600". */
  selectionTotalExact: boolean | null;
  /** Exact number of products the active brand-type and/or parent filter matches, straight from
   *  coverage. Null when neither is on — a text search gets no such count without walking. */
  filteredTotal: number | null;
  /** What each brand chip's badge shows, or null before a scan has classified anything. Distinct
   *  brands for `global`, `private` and `unclassified`, because those chips are named after brands;
   *  items for `none`, which has no brand to count. */
  typeCounts: Record<ServerBrandType, number> | null;
  /** Items per brand type, on the same coverage basis — the unit a filter actually selects in, and so
   *  what the footer counts a filtered page against. */
  typeItemCounts: Record<ServerBrandType, number> | null;
  /** Products per parent sizing category, on the same basis. Keyed by `SizingGroup`. */
  parentCounts: Record<string, number> | null;
  /** True when the server applied a brand-type, parent or search filter to this page. */
  filtering: boolean;
  scanned: boolean;
}

/** Page sizes stage 2 offers. Capped at 100 because that is WooCommerce's own `per_page` ceiling —
 *  anything larger would quietly become two store requests per page. */
export const SAMPLE_PAGE_SIZES = [25, 50, 100] as const;

/** Stage 5 reads persisted preview rows or ACS records, so it is not constrained by a store API's
 * per-request page ceiling. */
export const STAGE_FIVE_PAGE_SIZES = [25, 50, 100, 250, 500] as const;

export const EMPTY_COVERAGE_SUMMARY: CoverageSummary = {
  totalSkus: 0,
  chartsNeeded: 0,
  brands: [],
  categories: [],
  counts: { unclassified: 0, global: 0, private: 0, none: 0 },
};

export const EMPTY_IDENTIFICATION: BrandIdentification = {
  global_brands: [],
  private_brands: [],
  null_records: [],
};

const EMPTY_DESTINATION: RoutingDestination = { brands: [], charts: 0, skuCount: 0 };

export const EMPTY_ROUTING: RoutingPlan = {
  webSearch: EMPTY_DESTINATION,
  manualFillBrands: EMPTY_DESTINATION,
  manualFillNulls: { ...EMPTY_DESTINATION, groups: [] },
  unclassified: EMPTY_DESTINATION,
};

/** Statuses where a job is still working, so the UI should keep polling. `blocked` is excluded: it
 *  means the run is waiting on the merchant, and polling would never see it change on its own. */
export function isRunWorking(run: SizingRun | null): boolean {
  return run?.status === "pending" || run?.status === "running";
}

/**
 * True until the catalog scan and brand classification have both finished.
 *
 * Shared by stages 2 and 3 rather than re-tested in each. Both block on the same event — the scan is
 * what gives stage 2 its brand types and stage 3 its entire contents — so two copies of this
 * condition would eventually disagree and let a merchant onto a stage reading half-written data.
 */
export function isScanIncomplete(run: SizingRun | null): boolean {
  return !run || run.stage === "scan" || run.stage === "classify";
}

/**
 * The stage a returning merchant should land on, given the state of their run.
 *
 * The stepper's position is per-session UI, which is right — it is where you are looking, not a fact
 * about the store. What was wrong was where it *started*: at stage 1 on every reload, while the run
 * row said the catalog had been read and its brands classified. A merchant coming back to a run
 * parked at research was shown stage 1 with stages 2 and 3 marked untouched, and had to click
 * forward through work that was already finished and paid for — the exact thing `sizing_runs` was
 * added to prevent.
 *
 * Not a lookup of `run.stage`, because that names what the server is waiting to *do* next, not where
 * the merchant got to. The rule is: the screen where the run's pending action is taken.
 *
 */
export function stageForRun(run: SizingRun | null): StageNumber {
  if (!run) return 1;

  switch (run.stage) {
    // Stage 3 owns the scan's own progress screen (`isScanIncomplete` above is what swaps it in), so
    // it is where a scan still in flight is watched rather than stage 2.
    case "scan":
    case "classify":
      return 3;
    // Every research state now lands on stage 4, blocked included. It used to send a blocked run back
    // to stage 3, because leaving stage 3 was the authorization to spend on a bulk search. Stage 4
    // owns that decision per brand now, so `research`/`blocked` is not a pending decision on stage 3 —
    // it is the idle state of the brand queue, and stage 4 is where it is read.
    case "research":
    // Research is done and its gaps are filled from a modal on stage 4, so that is still the screen.
    case "gap_fill":
      return 4;
    case "assign":
    case "resolve":
    case "publish":
      return LAST_STAGE;
  }
}
