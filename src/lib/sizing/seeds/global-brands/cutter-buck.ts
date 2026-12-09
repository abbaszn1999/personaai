import { leafKeysFor, type PersonaCategoryId } from "@/modules/store/mapping/persona-taxonomy";
import type { ChartApplicability } from "@/lib/sizing/chart-schema";
import type { Audience } from "@/lib/sizing/keys";
import type { Measurement } from "@/lib/sizing/measurements";
import { tableCharts, type BrandSeed, type OfficialTable, type TableScope } from "../build";
import type { SeedBound } from "../types";

/**
 * Cutter & Buck, transcribed from the brand's own fit & size chart (captured 2026-12-06):
 *
 *   https://cutterbuck.com/fit-size-chart/   (inches; converted to cm x 2.54, one decimal)
 *
 * Tables: Men's Tops (neck/chest/waist/sleeve), Men's Bottoms (waist size + hips), Women's Tops
 * (bust/waist/hip), Women's Bottoms (waist/hip), Men's Big & Tall Tops (1XB-5XB, LT-4XT) and
 * Big & Tall Bottoms. Neck and sleeve are not stored. The Tall bottoms table is printed out of order
 * (58, 34, 36 ...) and the Big bottoms repeat 58.5-60 for 54 and 56, so Big & Tall bottoms are not stored.
 */

const BRAND = "cutter_buck";
const URL = "https://cutterbuck.com/fit-size-chart/";
const cm = (x: number) => Math.round(x * 25.4) / 10;
const ri = (...c: string[]): SeedBound[] => c.map((x) => { const [lo, hi = lo] = x.split("-").map((s) => Number(s.trim())); return [cm(lo), cm(hi)] as [number, number]; });
const K = (d: "men" | "women", c: PersonaCategoryId) => leafKeysFor(d, c).filter((l) => !/:(bra|swim-top|swim-bottom|swimsuit|swim-short)$/.test(l));
const t = (id: string, title: string, audience: Audience, sizes: string[], bounds: Partial<Record<Measurement, SeedBound[]>>, scopes: TableScope[], extra: { applicability?: ChartApplicability; aliases?: OfficialTable["aliases"]; points?: boolean; notes?: string[] } = {}): OfficialTable => ({
  brandKey: BRAND, sourceTableId: id, title, url: URL, audience,
  verification: { verifiedAt: "2026-12-06", status: "verified", locale: "en-US", evidenceLocator: `cutterbuck.com/fit-size-chart, ${title} (inches)` },
  sizes, bounds, scopes, ...extra,
});
const mUp = (v: string): TableScope[] => [
  { group: "tops", variant: `Men ${v}Tops`, leaves: K("men", "top") },
  { group: "outerwear", variant: `Men ${v}Outerwear`, leaves: K("men", "outerwear") },
];
const TABLES = [
  t("mens-tops", "Men's Tops", "mens", ["XS", "S", "M", "L", "XL", "2XL", "3XL", "4XL", "5XL"],
    { chest: ri("33-35", "36-38", "39-41", "42-44", "45-48", "49-52", "54-56", "57-60", "61-64"), waist: ri("28-30", "31-32", "33-35", "36-38", "39-43", "44-48", "49-53", "54-57", "58-60") }, mUp("")),
  t("mens-big-tops", "Men's Big & Tall Tops (Big)", "mens", ["1XB", "2XB", "3XB", "4XB", "5XB"],
    { chest: ri("46-48", "50-52", "54-56", "58-60", "62-64"), waist: ri("42-44", "46-48", "50-52", "54-56", "58-60") }, mUp("Big "), { applicability: { fitClass: "Big" } }),
  t("mens-tall-tops", "Men's Big & Tall Tops (Tall)", "mens", ["LT", "XLT", "2XT", "3XT", "4XT"],
    { chest: ri("42-44", "46-48", "50-52", "54-56", "58-60"), waist: ri("38-40", "42-44", "46-48", "50-52", "54-56") }, mUp("Tall "), { applicability: { fitClass: "Tall" } }),
  t("mens-bottoms", "Men's Bottoms", "mens", ["30", "32", "33", "34", "35", "36", "38", "40", "42", "44"],
    { waist: ri("30", "32", "33", "34", "35", "36", "38", "40", "42", "44"), hip: ri("39-40", "40-41", "41-42", "42-43", "43-44", "44-45", "45-47", "47-49", "49-51", "51-53") },
    [{ group: "bottoms", variant: "Men Bottoms", leaves: K("men", "bottom") }], { points: true, notes: ["Size is the waist in inches; stored as the waist value."] }),
  t("womens-tops", "Women's Tops", "womens", ["XS", "S", "M", "L", "XL", "2XL", "3XL"],
    { chest: ri("34", "35-36", "37-38", "39.5-41", "42.5-44.5", "46", "47.5"), waist: ri("26", "27-28", "29-30", "31.5-33", "34.5-36.5", "38", "39.5"), hip: ri("36.5", "37.5-38.5", "39.5-40.5", "42-43.5", "45-47", "48.5", "50") },
    [
      { group: "tops", variant: "Women Tops", leaves: K("women", "top") },
      { group: "outerwear", variant: "Women Outerwear", leaves: K("women", "outerwear") },
      { group: "dresses", variant: "Women Full-body", leaves: K("women", "full-body") },
    ], { aliases: { us: ["2", "4-6", "8-10", "12-14", "16-18", "20", "22"] }, points: true, notes: ["Bust stored as chest. XS, 2XL, 3XL print single values."] }),
  t("womens-bottoms", "Women's Bottoms", "womens", ["XS", "S", "M", "L", "XL", "2XL", "3XL"],
    { waist: ri("26", "27-28", "29-30", "31.5-33", "34.5-36.5", "38", "39.5"), hip: ri("36.5", "37.5-38.5", "39.5-40.5", "42-43.5", "45-47", "48.5", "50") },
    [{ group: "bottoms", variant: "Women Bottoms", leaves: K("women", "bottom") }], { aliases: { us: ["2", "4-6", "8-10", "12-14", "16-18", "20", "22"] }, points: true }),
];
const claimed = new Set(TABLES.flatMap((x) => x.scopes.flatMap((s) => s.leaves)));
const rest = (["men", "women"] as const).flatMap((d) => (["top", "bottom", "full-body", "outerwear", "footwear"] as const).flatMap((c) => leafKeysFor(d, c))).filter((l) => !claimed.has(l));

export const CUTTER_BUCK: BrandSeed = {
  brandKey: BRAND,
  brandName: "Cutter & Buck",
  charts: TABLES.flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [{ departments: ["unisex", "kids-boys", "kids-girls", "kids-unisex"], reason: "Cutter & Buck's chart has men's and women's tables only." }],
    gaps: [{ leaves: rest, reason: "No men's full-body, footwear or swimwear table; bras not carried in Persona." }],
  },
  unmodelledTables: [],
  sourcesChecked: [{ url: URL, result: "Men tops/bottoms, women tops/bottoms, men Big & Tall tops and bottoms (inches)." }],
};
