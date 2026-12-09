import { leafKeysFor, type PersonaDepartmentId } from "@/modules/store/mapping/persona-taxonomy";
import type { Audience } from "@/lib/sizing/keys";
import { tableCharts, type BrandSeed, type OfficialTable, type TableScope } from "../build";
import type { SeedBound } from "../types";

/**
 * Mama Luma (Santa Barbara), transcribed from the brand's own size chart page (captured 2026-12-06):
 *
 *   https://www.mamaluma.com/pages/size-chart/
 *
 * Three chart images: CHILDRENSWEAR (ages 1-12 in pairs, height/chest/hips/waist ranges, cm + in),
 * WOMENSWEAR (XS-XL / EU 34-42, chest/hips/waist single cm values; height "Contact us."), and BABY
 * (12M-36M). The baby values (height 44.5 cm and chest 27 cm at one year, plus "neckline") are garment
 * measurements, not a body chart, so that table is not stored.
 */

const BRAND = "mama_luma";
const URL = "https://www.mamaluma.com/pages/size-chart/";
const IMG = "https://cdn.shopify.com/s/files/1/0240/3778/5664/files/";
const r = (...cells: string[]): SeedBound[] => cells.map((c) => { const [lo, hi] = c.split("-").map(Number); return [lo, hi] as [number, number]; });
const p = (...xs: number[]): SeedBound[] => xs.map((x) => [x, x] as [number, number]);
const GROUP = { top: "tops", bottom: "bottoms", "full-body": "dresses", outerwear: "outerwear" } as const;
const drop = /:(bra|swim-top|swim-bottom|swimsuit|sleep-top|sleep-bottom|sleepwear-set|kaftan|bodysuit|romper|sleepsuit|bathrobe|snowsuit)$/;
const scopes = (d: PersonaDepartmentId, variant: string): TableScope[] =>
  (["top", "bottom", "full-body", "outerwear"] as const).map((c) => ({ group: GROUP[c], variant, leaves: leafKeysFor(d, c).filter((l) => !drop.test(l)) }));
const verification = (img: string) => ({ verifiedAt: "2026-12-06", status: "verified" as const, locale: "en-US", evidenceLocator: `mamaluma.com/pages/size-chart image ${img} (evidence/mama-luma)` });

const KIDS = ([["kids-girls", "girls", "Girls"], ["kids-unisex", "kids", "Kids"]] as const).map(([d, a, n]): OfficialTable => ({
  brandKey: BRAND, sourceTableId: `childrenswear-${d}`, title: "MAMA LUMA CHILDRENSWEAR — Centimeters / Inches", url: URL, audience: a as Audience,
  verification: verification("MAMA_LUMA_CHILDRENSWEAR_SIZE_CHART.png"),
  sizes: ["1-2", "3-4", "5-6", "7-8", "9-10", "11-12"],
  aliases: { numeric: [["1", "2"], ["3", "4"], ["5", "6"], ["7", "8"], ["9", "10"], ["11", "12"]] },
  bounds: {
    height: r("84-96", "96-110", "110-122", "122-134", "134-150", "150-160"),
    chest: r("48-53", "54-58", "58-63", "63-68", "68-76", "76-81"),
    hip: r("48-57", "57-62", "62-67", "67-73", "73-80", "80-89"),
    waist: r("46-52", "52-55", "55-57", "57-60", "60-64", "64-68"),
  },
  scopes: scopes(d, `${n} Childrenswear`),
  notes: ["Size column prints age pairs '1 — 2' ... '11 — 12' (1-year-old/2-year-old ...); each year stored as a numeric alias. cm ranges stored."],
}));

const WOMEN: OfficialTable = {
  brandKey: BRAND, sourceTableId: "womenswear", title: "MAMA LUMA WOMENSWEAR — Centimeters / Inches", url: URL, audience: "womens",
  verification: verification("MAMA_LUMA_WOMENSWEAR_SIZE_CHART.png"),
  sizes: ["XS", "S", "M", "L", "XL"],
  aliases: { eu: ["34", "36", "38", "40", "42"] },
  bounds: { chest: p(82, 86, 90, 94, 98), hip: p(88, 92, 96, 100, 104), waist: p(62, 66, 70, 74, 78) },
  points: true,
  scopes: scopes("women", "Women"),
  notes: ["Height column reads 'Contact us.' for every size; not stored."],
};

const TABLES = [...KIDS, WOMEN];
const claimed = new Set(TABLES.flatMap((x) => x.scopes.flatMap((s) => s.leaves)));
const rest = (["women", "kids-girls", "kids-unisex"] as const).flatMap((d) => (["top", "bottom", "full-body", "outerwear", "footwear"] as const).flatMap((c) => leafKeysFor(d, c))).filter((l) => !claimed.has(l));

export const MAMA_LUMA: BrandSeed = {
  brandKey: BRAND,
  brandName: "Mama Luma",
  charts: TABLES.flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [{ departments: ["men", "unisex", "kids-boys"], reason: "Mama Luma makes girls', baby and women's wear; no men's or boys' chart." }],
    gaps: [{ leaves: rest, reason: "Baby chart (12M-36M) is garment measurements and not stored, so baby-only leaves are uncovered; no footwear, sock, swimwear or sleepwear chart; bras not carried." }],
  },
  unmodelledTables: [],
  sourcesChecked: [
    { url: URL, result: "Childrenswear 1-12 yrs height/chest/hips/waist; Womenswear XS-XL chest/hips/waist; Baby 12M-36M (garment)." },
    { url: IMG + "MAMA_LUMA_BABY_SIZE_CHART.png", result: "12M-36M height 44.5-52 cm, chest 27-30 cm, waist, neckline: garment measurements, not stored." },
  ],
};
