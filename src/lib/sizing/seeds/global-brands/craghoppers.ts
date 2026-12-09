import { leafKeysFor, type PersonaCategoryId, type PersonaDepartmentId } from "@/modules/store/mapping/persona-taxonomy";
import type { Audience } from "@/lib/sizing/keys";
import { tableCharts, type BrandSeed, type OfficialTable, type TableScope } from "../build";
import type { SeedBound } from "../types";

/**
 * Craghoppers, transcribed from the brand's own sizing guide (captured 2026-12-06):
 *
 *   https://www.craghoppers.com/sizing-guides/   (/size-guide redirects here)
 *
 * Women: UK 6-24 bust table and waist/hip table (inch + cm rows; cm stored). Men: tops chest XS-4XL,
 * bottoms waist 28-42. Kids: 5-6 to 13 yrs height/chest/waist. Inside-leg S/R/L rows are length
 * options; the women's alpha "Waistband Relaxed/Extended" rows are garment measurements; footwear is
 * a UK/EU conversion only. None of those are stored.
 */

const BRAND = "craghoppers";
const URL = "https://www.craghoppers.com/sizing-guides/";
const p = (...xs: number[]): SeedBound[] => xs.map((x) => [x, x] as [number, number]);
const r = (...cells: string[]): SeedBound[] => cells.map((c) => { const [lo, hi = lo] = c.split("-").map(Number); return [lo, hi] as [number, number]; });
const drop = /:(bra|swim-top|swim-bottom|swimsuit|swim-short)$/;
const K = (d: PersonaDepartmentId, c: PersonaCategoryId) => leafKeysFor(d, c).filter((l) => !drop.test(l));
const t = (id: string, title: string, audience: Audience, o: Pick<OfficialTable, "sizes" | "aliases" | "bounds" | "points" | "notes">, scopes: TableScope[]): OfficialTable => ({
  brandKey: BRAND, sourceTableId: id, title, url: URL, audience,
  verification: { verifiedAt: "2026-12-06", status: "verified", locale: "en-GB", evidenceLocator: `craghoppers.com/sizing-guides, ${title} (cm rows)` },
  ...o, scopes,
});

const W = t("womens", "Women Sizing Guide (Tops + Bottoms)", "womens", {
  sizes: ["6", "8", "10", "12", "14", "16", "18", "20", "22", "24"],
  aliases: { us: ["2", "4", "6", "8", "10", "12", "14", "16", "18", "20"], eu: ["32", "34", "36", "38", "40", "42", "44", "46", "48", "50"] },
  bounds: { chest: p(79, 81, 86, 91, 97, 102, 107, 112, 119, 124), waist: p(62.5, 66, 69, 71, 76, 81, 86, 91, 104, 109), hip: p(84, 86, 91, 97, 102, 107, 112, 117, 127, 132) },
  points: true,
  notes: ["Sizes are UK. Bust (tops table) and waist/hip (bottoms table) share the UK 6-24 header and are stored as one table; bust stored as chest."],
}, [
  { group: "tops", variant: "Women Tops", leaves: K("women", "top") },
  { group: "outerwear", variant: "Women Outerwear", leaves: K("women", "outerwear") },
  { group: "dresses", variant: "Women Full-body", leaves: K("women", "full-body") },
  { group: "bottoms", variant: "Women Bottoms", leaves: K("women", "bottom") },
]);
const MT = t("mens-tops", "Men Tops", "mens", {
  sizes: ["XS", "S", "M", "L", "XL", "XXL", "3XL", "4XL"],
  aliases: { eu: ["46", "48", "50", "52-54", "56", "58", "60-62", "64"] },
  bounds: { chest: p(91, 97, 102, 109, 117, 124, 132, 140) }, points: true,
}, [
  { group: "tops", variant: "Men Tops", leaves: K("men", "top") },
  { group: "outerwear", variant: "Men Outerwear", leaves: K("men", "outerwear") },
  { group: "dresses", variant: "Men Full-body", leaves: K("men", "full-body") },
]);
const MB = t("mens-bottoms", "Men Bottoms", "mens", {
  sizes: ["28", "30", "32", "33", "34", "36", "38", "40", "42"],
  aliases: { eu: ["42", "44", "46", "48", "48-50", "52", "54", "56", "58"] },
  bounds: { waist: p(71, 76, 81, 84, 86, 91, 97, 102, 107) }, points: true,
  notes: ["Sizes are waist inches."],
}, [{ group: "bottoms", variant: "Men Bottoms", leaves: K("men", "bottom") }]);
const KIDS = ([["kids-boys", "boys", "Boys"], ["kids-girls", "girls", "Girls"], ["kids-unisex", "kids", "Kids"]] as const).map(([d, a, n]) => t(`kids-${d}`, "Kids Sizing Guide", a, {
  sizes: ["5-6", "7-8", "9-10", "11-12", "13"],
  aliases: { eu: ["116", "128", "140", "152", "158"] },
  bounds: { height: r("110-116", "122-128", "134-140", "146-152", "158"), chest: r("59-61", "63-67", "69-73", "75-79", "83"), waist: r("55-57", "58-60", "61-64", "65-67", "70") },
  points: true, notes: ["Sizes are ages in years; 13 prints single values."],
}, (["top", "outerwear", "full-body", "bottom"] as const).map((c) => ({ group: ({ top: "tops", outerwear: "outerwear", "full-body": "dresses", bottom: "bottoms" } as const)[c], variant: `${n} ${c}`, leaves: K(d, c) }))));

const TABLES = [W, MT, MB, ...KIDS];
const claimed = new Set(TABLES.flatMap((x) => x.scopes.flatMap((s) => s.leaves)));
const DEPTS = ["men", "women", "kids-boys", "kids-girls", "kids-unisex"] as const;
const rest = DEPTS.flatMap((d) => (["top", "bottom", "full-body", "outerwear", "footwear"] as const).flatMap((c) => leafKeysFor(d, c))).filter((l) => !claimed.has(l));

export const CRAGHOPPERS: BrandSeed = {
  brandKey: BRAND,
  brandName: "Craghoppers",
  charts: TABLES.flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [{ departments: ["unisex"], reason: "Craghoppers' guide has women's, men's and kids' tables only." }],
    gaps: [{ leaves: rest, reason: "Footwear and socks are UK/EU conversions only; swimwear has no table; bras not carried." }],
  },
  unmodelledTables: [],
  sourcesChecked: [{ url: URL, result: "Women bust + waist/hip UK 6-24; men chest XS-4XL, waist 28-42; kids 5-13 yrs; inside leg S/R/L; footwear/sock/hat/glove conversions." }],
};
