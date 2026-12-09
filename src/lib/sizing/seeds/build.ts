import type { SizeAliasKey, SourceVerification, ChartApplicability } from "@/lib/sizing/chart-schema";
import type { Audience } from "@/lib/sizing/keys";
import type { Measurement, SizingGroup } from "@/lib/sizing/measurements";
import type { PersonaDepartmentId } from "@/modules/store/mapping/persona-taxonomy";
import type { BrandSourceManifest } from "./manifest";
import { rowsFromColumns, type SeedBound, type SeedChart } from "./types";

/**
 * Shared building blocks for global-brand seed files.
 *
 * Each brand file exports one `BrandSeed`: its charts, the whole-taxonomy coverage audit, and the
 * official tables that exist but cannot be stored. Keeping the audit beside the charts (rather than in
 * one central test allowlist) is what lets hundreds of brands be extracted and reviewed one at a time.
 */

/** Where one official table is used: a sizing group, its variant identity, and the leaves it governs. */
export interface TableScope {
  group: SizingGroup;
  variant: string;
  leaves: string[];
}

export interface OfficialTable {
  brandKey: string;
  /** Stable id of the source table; shared by every scope the one table is copied into. */
  sourceTableId: string;
  /** The heading as printed on the source. */
  title: string;
  url: string;
  audience: Audience;
  verification: SourceVerification;
  /** Primary sellable labels, in the order the source prints them. */
  sizes: readonly string[];
  aliases?: Partial<Record<SizeAliasKey, readonly (string | readonly string[] | null)[]>>;
  bounds: Partial<Record<Measurement, readonly SeedBound[]>>;
  /** The source prints one reference number per size rather than a range. */
  points?: boolean;
  applicability?: ChartApplicability;
  scopes: TableScope[];
  notes?: string[];
}

/** One official table → one chart per scope, all sharing rows, source and verification. */
export function tableCharts(table: OfficialTable): SeedChart[] {
  const chartRows = rowsFromColumns({ sizes: table.sizes, aliases: table.aliases, bounds: table.bounds });
  const decidingMeasurements = (Object.keys(table.bounds) as Measurement[]).filter((measurement) =>
    (table.bounds[measurement] ?? []).some((bound) => bound !== null),
  );
  return table.scopes.map((scope) => ({
    brandKey: table.brandKey,
    sourceTableId: table.sourceTableId,
    sizingCategory: scope.group,
    variantName: scope.variant,
    coversLeaves: [...scope.leaves],
    audience: table.audience,
    sourceTitle: table.title,
    sourceUrl: table.url,
    applicability: table.applicability,
    decidingMeasurements,
    sourceVerification: table.verification,
    sourcePublishesPointValues: table.points === true ? true : undefined,
    chartRows,
    notes: table.notes,
  }));
}

/** A leaf (or set of leaves) the brand's official sources do not cover, with the reason. */
export interface CoverageGap {
  leaves: string[];
  reason: string;
}

/**
 * The whole-taxonomy audit for one brand: every department is either declared unsupported, or each
 * of its leaves is claimed by a chart or listed as a gap with a source-based reason.
 */
export interface CoverageAudit {
  unsupportedDepartments: { departments: PersonaDepartmentId[]; reason: string }[];
  gaps: CoverageGap[];
}

export interface BrandSeed {
  brandKey: string;
  /** Official brand name as the company writes it. */
  brandName: string;
  charts: SeedChart[];
  audit: CoverageAudit;
  /** Official tables inventoried but not stored as charts (no deciding measurement, accessory...). */
  unmodelledTables?: BrandSourceManifest["tables"];
  /** Sources checked and what each held: the discovery record a re-verification starts from. */
  sourcesChecked: { url: string; result: string }[];
}
