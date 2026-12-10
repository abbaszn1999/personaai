import type { StoreConnectionRow } from "@/lib/db/store-connections";
import type { BrandType } from "@/lib/db/sizing-coverage";
import type { SizingChartRow } from "@/lib/db/sizing-charts";
import { canonicalLeafKey, personaSizingGroup } from "@/modules/store/mapping/persona-taxonomy";
import { canonicalLabelForMatch, matchRawFormat, type LabelMatch } from "./canonical";
import {
  brandMappingIsCurrent,
  resolveChartBrandKey,
  type StoreBrandMapping,
} from "./brand-mapping";
import { chartKey, normalizeSizeLabel, splitRawSizeValue } from "./keys";
import { UNSUPPORTED_SOURCES } from "./seeds/unsupported-sources";
import { rememberSizingContext } from "./context-memo";
import type { SizeSettings } from "./size-types";
import { sizeLabelRuleKey, sizeTypeFor, type SizeLabelRules, type SizeType } from "./size-types";
import type { ChartApplicability, SizeChartRow } from "./chart-schema";
import { isSizingGroup } from "./measurements";
import {
  audienceCompatible,
  audienceForPersonaPath,
  variantTags,
} from "./variant-match";

export const PRODUCT_CHART_STATUSES = [
  "matched",
  "sizes-unknown",
  "no-leaf",
  "unclassified",
  "stale-brand-mapping",
  "no-chart",
  "ambiguous",
  "fit-only",
  "parent-mismatch",
  "sizes-unresolved",
  "unsupported-source",
] as const;

export type ProductChartStatus = (typeof PRODUCT_CHART_STATUSES)[number];

/**
 * Bump whenever the same products and charts can resolve differently (a new label form, a new way of
 * choosing a chart). Saved previews fingerprint it, so a deploy that changes matching recounts them
 * instead of showing a count the new code would no longer give.
 *   2: labels that name their own system (`UK 16 (L)`), and regular + plus tables joined.
 */
export const RESOLVER_REVISION = 2;

export interface SizingResolutionContext {
  brandTypes: Map<string, BrandType>;
  brandMapping: StoreBrandMapping;
  brandMappingCurrent: boolean;
  sizeSettings: SizeSettings;
  sharedCharts: SizingChartRow[];
  privateCharts: SizingChartRow[];
  unsupportedSources?: UnsupportedSourceState[];
}

export interface UnsupportedSourceState {
  brandKey: string;
  leafKey: string;
  /**
   * Set when the brand's official source covers the leaf but publishes no row for these specific
   * stocked labels (for example hosiery sizes 1-6). Absent means the whole leaf has no source.
   */
  labels?: string[];
  reason: string;
  missingFields: string[];
  verifiedAt: string;
  evidenceUrl?: string;
}

interface ResolutionBase {
  status: ProductChartStatus;
  leafKey: string | null;
  canonicalBrandKey: string;
  unmatchedLabels: string[];
  unsupportedSource?: UnsupportedSourceState;
}

export interface MatchedProductChart extends ResolutionBase {
  status: "matched";
  leafKey: string;
  chart: SizingChartRow;
  chartKey: string;
  canonicalSizes: string[];
  sizeMatches: Array<{ raw: string; canonical: string; row: SizeChartRow }>;
  needsReview: boolean;
}

export type ProductChartResolution =
  | MatchedProductChart
  | (ResolutionBase & { status: Exclude<ProductChartStatus, "matched"> });

export interface ProductChartInput {
  brandKey: string;
  sizingCategory: string;
  primaryPersonaLeafKey: string | null;
  /** Every size the product lists, in stock or not. The chart is chosen and checked against this, so
   *  a sold-out product still resolves to the chart it will have the moment it is restocked. */
  rawSizeFormat: string | null;
  /** The sizes buyable right now. When present, only these reach the published sizing rows; absent
   *  means every size in `rawSizeFormat` is published. */
  purchasableSizeFormat?: string | null;
  /** Validated bridge for a merchant custom leaf. Global charts never claim arbitrary custom keys. */
  standardPersonaLeafKey?: string | null;
  productLine?: string | null;
  /** Boys/girls evidence for a kids-unisex path, from the product's own gender or title. */
  audienceHint?: "boys" | "girls" | null;
  fitClass?: string | null;
  ageMonths?: number | null;
  market?: string | null;
  sizeType?: SizeType | null;
}

function comparableLabel(label: string): string {
  return normalizeSizeLabel(label.replace(/\\+/g, "/"));
}

function unsupportedLabelSet(state: UnsupportedSourceState): Set<string> {
  return new Set((state.labels ?? []).map(comparableLabel));
}

function normalizedEqual(left: string | null | undefined, right: string | null | undefined): boolean {
  return Boolean(left && right && left.trim().toLowerCase() === right.trim().toLowerCase());
}

function applicabilityMatches(
  applicability: ChartApplicability,
  input: ProductChartInput,
): boolean {
  if (input.productLine && applicability.productLine &&
      !normalizedEqual(input.productLine, applicability.productLine)) return false;
  if (input.fitClass && applicability.fitClass &&
      !normalizedEqual(input.fitClass, applicability.fitClass)) return false;
  if (input.market && applicability.market &&
      !normalizedEqual(input.market, applicability.market)) return false;
  if (input.ageMonths !== null && input.ageMonths !== undefined && applicability.ageBand) {
    const { minMonths, maxMonths } = applicability.ageBand;
    if (minMonths !== undefined && input.ageMonths < minMonths) return false;
    if (maxMonths !== undefined && input.ageMonths > maxMonths) return false;
  }
  return true;
}

/**
 * Several charts fully fit the stocked labels. Deterministic, evidence-ordered tie-breaks:
 *   1. the product states a line/audience and exactly one chart is that line/audience;
 *   2. otherwise the chart that needs no unstated qualifier (a plain table beats a product-line
 *      table such as "Denim Female" when the product never said it belongs to that line).
 * Anything still tied stays `ambiguous`, never a guess.
 */
function narrowByPriority<T extends { chart: SizingChartRow }>(
  candidates: T[],
  input: ProductChartInput,
): T[] {
  const lineMatches = input.productLine
    ? candidates.filter(({ chart }) => normalizedEqual(chart.applicability?.productLine, input.productLine))
    : [];
  if (lineMatches.length > 0) candidates = lineMatches;

  if (input.audienceHint) {
    const hinted = candidates.filter(({ chart }) => chart.audience === input.audienceHint);
    if (hinted.length > 0) candidates = hinted;
  }

  const unqualified = candidates.filter(({ chart }) => !chart.applicability?.productLine);
  if (!input.productLine && unqualified.length > 0) candidates = unqualified;
  return candidates;
}

/**
 * Label matching per chart, remembered for the life of the loaded chart rows. A catalog repeats the
 * same few size runs ("S,M,L,XL") across thousands of products, and matching is the expensive step
 * of resolving one, so re-resolving a whole store after a chart edit does each distinct run once.
 * Keyed on the chart object itself: a fresh context load brings fresh rows and an empty memo.
 */
const chartMatchMemo = new WeakMap<SizingChartRow, Map<string, ReturnType<typeof matchRawFormat>>>();

/** A store's label rules as a reader, and an id for them that the match memo can key on. */
interface LabelRuleReader {
  id: string;
  readAs: (label: string) => string | undefined;
}

const ruleReaders = new WeakMap<SizeLabelRules, LabelRuleReader>();

function labelRuleReader(rules: SizeLabelRules | undefined): LabelRuleReader | undefined {
  if (!rules || Object.keys(rules).length === 0) return undefined;
  let reader = ruleReaders.get(rules);
  if (!reader) {
    const byKey = new Map(Object.entries(rules).map(([from, to]) => [sizeLabelRuleKey(from), to]));
    reader = {
      id: JSON.stringify([...byKey].sort()),
      readAs: (label) => byKey.get(sizeLabelRuleKey(label)),
    };
    ruleReaders.set(rules, reader);
  }
  return reader;
}

function matchChartRows(
  rawSizeFormat: string,
  chart: SizingChartRow,
  sizeType: SizeType,
  rules?: LabelRuleReader,
): ReturnType<typeof matchRawFormat> {
  let byFormat = chartMatchMemo.get(chart);
  if (!byFormat) {
    byFormat = new Map();
    chartMatchMemo.set(chart, byFormat);
  }
  const key = `${sizeType}\u0000${rawSizeFormat}\u0000${rules?.id ?? ""}`;
  let matched = byFormat.get(key);
  if (!matched) {
    matched = matchRawFormat(rawSizeFormat, chart.chartRows, sizeType, rules?.readAs);
    byFormat.set(key, matched);
  }
  return matched;
}

function unresolved(
  status: Exclude<ProductChartStatus, "matched">,
  leafKey: string | null,
  canonicalBrandKey: string,
  unmatchedLabels: string[] = [],
  unsupportedSource?: UnsupportedSourceState,
): ProductChartResolution {
  return { status, leafKey, canonicalBrandKey, unmatchedLabels, unsupportedSource };
}

/**
 * Resolves exactly one chart from the product's primary Persona leaf.
 *
 * No assignment record or SKU override is consulted: `covers_leaves` is the sole chart-routing
 * truth. Zero and several claimants are both explicit unresolved outcomes.
 */
const EXTENSION_FIT_TAGS = new Set(["plus", "curve"]);

/** A variant name without its plus/curve word: `Men Plus Tops` and `Men Tops` are one table, split. */
function extensionBaseName(variantName: string): string {
  return variantName
    .toLowerCase()
    .replace(/\b(plus|curve)\b/g, " ")
    .replace(/[()]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function isExtensionOf(extension: SizingChartRow, regular: SizingChartRow): boolean {
  const tags = variantTags(extension.variantName).fit;
  return (
    extension !== regular &&
    tags.length > 0 &&
    tags.every((tag) => EXTENSION_FIT_TAGS.has(tag)) &&
    extension.audience === regular.audience &&
    extension.sizingCategory === regular.sizingCategory &&
    extensionBaseName(extension.variantName) === extensionBaseName(regular.variantName)
  );
}

const joinedChartMemo = new WeakMap<SizingChartRow, Map<SizingChartRow, SizingChartRow>>();

function joinedChart(regular: SizingChartRow, extension: SizingChartRow): SizingChartRow {
  let byExtension = joinedChartMemo.get(regular);
  if (!byExtension) {
    byExtension = new Map();
    joinedChartMemo.set(regular, byExtension);
  }
  let joined = byExtension.get(extension);
  if (!joined) {
    joined = {
      ...regular,
      variantName: `${regular.variantName} + ${extension.variantName}`,
      chartRows: [...regular.chartRows, ...extension.chartRows],
    };
    byExtension.set(extension, joined);
  }
  return joined;
}

/**
 * A brand that prints one size run as two tables: `Men Tops` (XS-XL) and `Men Plus Tops` (2XL-5XL).
 * A product sold XS-5XL is fully covered by neither, so it would get no chart at all. When exactly
 * one regular chart plus its own plus/curve table together place every label, the product resolves
 * to the two joined — each size measured from the table that prints it, the regular one first.
 *
 * Only for a product that states no fit line (a plus-line product already reaches the plus chart on
 * its own), and only between a chart and its same-named plus/curve twin: never two unrelated charts.
 */
function joinWithExtendedSizes(
  rawSizeFormat: string,
  candidateMatches: ReadonlyArray<{ chart: SizingChartRow; matched: ReturnType<typeof matchRawFormat> }>,
  claimants: readonly SizingChartRow[],
  sizeType: SizeType,
  rules: LabelRuleReader | undefined,
): { chart: SizingChartRow; matched: ReturnType<typeof matchRawFormat> } | null {
  const joins: Array<{ chart: SizingChartRow; matched: ReturnType<typeof matchRawFormat> }> = [];
  for (const { chart: regular, matched } of candidateMatches) {
    if (variantTags(regular.variantName).fit.length > 0) continue;
    if (!matched.matches.some((match) => match.row !== null)) continue;
    for (const extension of claimants) {
      if (!isExtensionOf(extension, regular)) continue;
      const extended = matchChartRows(rawSizeFormat, extension, sizeType, rules);
      const matches = matched.matches.map((match, index) => (match.row ? match : extended.matches[index]));
      if (!matches.every((match) => match.row !== null)) continue;
      joins.push({
        chart: joinedChart(regular, extension),
        matched: {
          raw: rawSizeFormat,
          matches,
          fullyMatched: true,
          needsReview: matches.some((match) => match.matchedVia === null),
        },
      });
    }
  }
  return joins.length === 1 ? joins[0] : null;
}

export function resolveProductChart(
  input: ProductChartInput,
  context: SizingResolutionContext,
): ProductChartResolution {
  const leafKey = input.primaryPersonaLeafKey;
  const brandType = context.brandTypes.get(input.brandKey) ?? "unclassified";
  const canonicalBrandKey = brandType === "unclassified"
    ? input.brandKey
    : resolveChartBrandKey(input.brandKey, brandType, context.brandMapping);

  if (!leafKey) {
    return unresolved("no-leaf", leafKey, canonicalBrandKey);
  }
  if (brandType === "unclassified") return unresolved("unclassified", leafKey, canonicalBrandKey);
  if (brandType === "global" && !context.brandMappingCurrent) {
    return unresolved("stale-brand-mapping", leafKey, canonicalBrandKey);
  }

  const bridgedLeaf = input.standardPersonaLeafKey ?? null;
  const routingLeaf = canonicalLeafKey(bridgedLeaf || leafKey);
  const parts = routingLeaf.split(":");
  const isStandardLeaf = parts.length === 3 && Boolean(parts[2]);
  if (brandType === "global" && !isStandardLeaf) {
    return unresolved("no-leaf", leafKey, canonicalBrandKey);
  }
  const categoryId = parts[1] ?? "";
  const leafGroup = isStandardLeaf
    ? personaSizingGroup(categoryId)
    : isSizingGroup(input.sizingCategory) ? input.sizingCategory : null;
  if (!leafGroup || leafGroup !== input.sizingCategory) {
    return unresolved("parent-mismatch", leafKey, canonicalBrandKey);
  }

  const pathAudience = isStandardLeaf ? audienceForPersonaPath(routingLeaf) : null;
  const source = brandType === "global" ? context.sharedCharts : context.privateCharts;
  const candidates = source.filter(
    (chart) =>
      chart.brandKey === canonicalBrandKey &&
      chart.sizingCategory === leafGroup &&
      (!pathAudience || audienceCompatible(pathAudience, chart.audience)) &&
      applicabilityMatches(chart.applicability ?? {}, input),
  );
  // A kids-unisex path is a merchant filing choice, not a body: when the product itself says
  // "Boys" or "Girls", the matching department's charts may size it as well.
  const hintedLeaf =
    parts[0] === "kids-unisex" && input.audienceHint
      ? `kids-${input.audienceHint}:${parts[1]}:${parts[2]}`
      : null;
  const claimants = candidates.filter(
    (chart) =>
      chart.coversLeaves.includes(routingLeaf) ||
      (hintedLeaf !== null && chart.coversLeaves.includes(hintedLeaf)),
  );
  const selectable = claimants.filter((chart) => {
    const fitClass = chart.applicability?.fitClass;
    if (fitClass) return normalizedEqual(input.fitClass, fitClass);
    return input.fitClass ? true : variantTags(chart.variantName).fit.length === 0;
  });

  if (selectable.length === 0) {
    const unsupported = context.unsupportedSources?.find(
      (state) =>
        state.brandKey === canonicalBrandKey &&
        state.leafKey === routingLeaf &&
        state.labels === undefined,
    );
    if (claimants.length === 0 && unsupported) {
      return unresolved("unsupported-source", leafKey, canonicalBrandKey, [], unsupported);
    }
    return unresolved(claimants.length > 0 ? "fit-only" : "no-chart", leafKey, canonicalBrandKey);
  }
  if (input.rawSizeFormat === null) return unresolved("sizes-unknown", leafKey, canonicalBrandKey);

  // Size-system overrides are chosen in Stage 1, before canonical brand mapping exists, so they
  // remain keyed by the raw store brand even when the shared chart is keyed canonically.
  const sizeType = input.sizeType ?? sizeTypeFor(input.brandKey, context.sizeSettings);
  const rules = labelRuleReader(context.sizeSettings.labelRules);
  const candidateMatches = selectable.map((chart) => ({
    chart,
    matched: matchChartRows(input.rawSizeFormat!, chart, sizeType, rules),
  }));
  let fullyMatched = candidateMatches.filter(({ matched }) => matched.fullyMatched);
  if (fullyMatched.length > 1) {
    // A chart that places `UK 16 (L)` by its 16 is better evidence than one that only places its L.
    const byNumber = fullyMatched.filter(({ matched }) => !matched.matches.some((match) => match.viaBracket));
    if (byNumber.length > 0) fullyMatched = byNumber;
  }
  if (fullyMatched.length > 1) fullyMatched = narrowByPriority(fullyMatched, input);
  if (fullyMatched.length > 1) return unresolved("ambiguous", leafKey, canonicalBrandKey);
  if (fullyMatched.length === 0 && !input.fitClass) {
    const joined = joinWithExtendedSizes(input.rawSizeFormat, candidateMatches, claimants, sizeType, rules);
    if (joined) fullyMatched = [joined];
  }
  if (fullyMatched.length === 0) {
    // Report against the candidate chart that came closest, not the union of every candidate:
    // a label another chart resolves is not "unmatched" for the chart that would be chosen.
    const unmatchedPerChart = candidateMatches
      .map(({ matched }) => [...new Set(
        matched.matches.filter((match) => match.row === null).map((match) => match.raw),
      )])
      .sort((left, right) => left.length - right.length);
    const unmatched = unmatchedPerChart[0] ?? [];
    // Unsupported when, for some candidate chart, every label it cannot place is one the source is
    // known not to publish.
    for (const gaps of unmatchedPerChart) {
      const labelGap = context.unsupportedSources?.find(
        (state) =>
          state.brandKey === canonicalBrandKey &&
          state.leafKey === routingLeaf &&
          state.labels !== undefined &&
          gaps.length > 0 &&
          gaps.every((label) => unsupportedLabelSet(state).has(comparableLabel(label))),
      );
      if (labelGap) return unresolved("unsupported-source", leafKey, canonicalBrandKey, gaps, labelGap);
    }
    return unresolved("sizes-unresolved", leafKey, canonicalBrandKey, unmatched);
  }
  const { chart, matched } = fullyMatched[0];
  const purchasable = input.purchasableSizeFormat === undefined
    ? null
    : new Set(splitRawSizeValue(input.purchasableSizeFormat ?? "").map(comparableLabel));
  const publishedMatches = purchasable
    ? matched.matches.filter((match) => purchasable.has(comparableLabel(match.raw)))
    : matched.matches;
  const canonicalFor = (match: LabelMatch) => canonicalLabelForMatch(match, sizeType);

  return {
    status: "matched",
    leafKey,
    canonicalBrandKey,
    chart,
    chartKey: chartKey(canonicalBrandKey, leafGroup, chart.variantName, sizeType, chart.version),
    canonicalSizes: publishedMatches.map(canonicalFor),
    sizeMatches: publishedMatches.map((match) => ({
      raw: match.raw,
      canonical: canonicalFor(match),
      row: match.row!,
    })),
    needsReview: matched.needsReview,
    unmatchedLabels: [],
  };
}

/**
 * Everything resolving a product's chart needs for one store. Remembered for a few seconds and shared
 * by every caller (see `context-memo.ts`): one publish batch or webhook no longer reloads every chart.
 */
export async function loadSizingResolutionContext(
  connection: Pick<StoreConnectionRow, "id" | "sizingBrandMapping" | "storeSizeSettings">,
): Promise<SizingResolutionContext> {
  const settingsKey = JSON.stringify([connection.sizingBrandMapping ?? null, connection.storeSizeSettings ?? null]);
  return rememberSizingContext(connection.id, settingsKey, () => readSizingResolutionContext(connection));
}

async function readSizingResolutionContext(
  connection: Pick<StoreConnectionRow, "id" | "sizingBrandMapping" | "storeSizeSettings">,
): Promise<SizingResolutionContext> {
  const [
    { listSizingCoverage },
    { listPrivateChartsForBrands, listSharedChartsForBrands },
  ] = await Promise.all([
    import("@/lib/db/sizing-coverage"),
    import("@/lib/db/sizing-charts"),
  ]);
  // Strict reads: a timed-out read must fail this load (and not be remembered) rather than resolve
  // every product to "no chart" and publish it that way.
  const coverage = await listSizingCoverage(connection.id, { strict: true });
  const brandTypes = new Map<string, BrandType>();
  for (const row of coverage) brandTypes.set(row.brandKey, row.brandType);

  const globalKeys = [...brandTypes].filter(([, type]) => type === "global").map(([key]) => key);
  const privateKeys = [...new Set(
    [...brandTypes]
      .filter(([, type]) => type === "private" || type === "none")
      .map(([key, type]) => resolveChartBrandKey(key, type, connection.sizingBrandMapping)),
  )];
  const brandMappingCurrent =
    globalKeys.length === 0 || brandMappingIsCurrent(globalKeys, connection.sizingBrandMapping);
  const canonicalGlobalKeys = brandMappingCurrent
    ? [...new Set(globalKeys.map((key) =>
        resolveChartBrandKey(key, "global", connection.sizingBrandMapping)))]
    : [];

  const [sharedCharts, privateCharts] = await Promise.all([
    listSharedChartsForBrands(canonicalGlobalKeys, { strict: true }),
    listPrivateChartsForBrands(connection.id, privateKeys, { strict: true }),
  ]);

  return {
    brandTypes,
    brandMapping: connection.sizingBrandMapping,
    brandMappingCurrent,
    sizeSettings: connection.storeSizeSettings,
    sharedCharts,
    privateCharts,
    unsupportedSources: UNSUPPORTED_SOURCES,
  };
}

export function stockSizeLabels(input: ProductChartInput): string[] {
  return input.rawSizeFormat ? splitRawSizeValue(input.rawSizeFormat) : [];
}
