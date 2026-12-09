import { leafKeysFor, type PersonaDepartmentId } from "@/modules/store/mapping/persona-taxonomy";
import { tableCharts, type BrandSeed, type OfficialTable } from "../build";
import { exact, type SeedBound } from "../types";

/**
 * Speedo (UK), transcribed from the "Size Guide" modal on the brand's own product pages, CM tab
 * (captured 2026-12-06; speedo.com/pages/size-guides is a how-to-measure page that points to the PDP guides):
 *
 *   w-onepiece  /collections/women-one-piece/products/womens-club-training-powerback-swimsuit-blue-green-8a000073008
 *   w-bikini    /collections/women-bikinis-tankinis/products/womens-boom-solid-leaderback-bikini-set-black-turquoise-8a000100002
 *   m-aquashort /collections/men-aquashorts/products/mens-dive-aquashort-navy-blue-8003007002
 *   m-swimshort /collections/men-swim-shorts/products/mens-classic-solid-redondo-edge-volley-swim-trunks-black-800466400334
 *   g-swimsuit  /collections/girls-one-piece/products/girls-endurance-medalist-swimsuit-black-8134570001
 *   b-aquashort /collections/boys-aquashorts/products/boys-dive-aquashort-black-dark-grey-800315718666
 *   b-swimshort /collections/boys-swim-shorts/products/boys-classic-logo-swim-shorts-black-8a000186008
 *
 * Evidence: evidence/speedo/<name>.json (both CM and IN tables of each modal).
 */

const BRAND = "speedo";
const H = "https://speedo.com/collections/";
const VER = (n: string) => ({ verifiedAt: "2026-12-06", status: "verified" as const, locale: "en-GB", evidenceLocator: `speedo.com PDP 'Size Guide' modal, CM tab (evidence/speedo/${n}.json)` });
const R = (...c: string[]): SeedBound[] => c.map((x) => { const [a, b] = x.split("-").map((v) => Number(v.trim())); return [a, b ?? a] as const; });
const leaf = (d: PersonaDepartmentId, c: "top" | "bottom" | "full-body", sub: string) => leafKeysFor(d, c).filter((l) => l.endsWith(`:${sub}`));
const BODY_LOOP = "Body Loop (Fastskin torso loop) has no schema measurement; not stored.";

const W_ONEPIECE: OfficialTable = {
  brandKey: BRAND, sourceTableId: "w-onepiece", title: "Size Guide (Speedo Size / UK / Chest / Waist / Hips / Body Loop)", url: H + "women-one-piece/products/womens-club-training-powerback-swimsuit-blue-green-8a000073008", audience: "womens", verification: VER("w-onepiece"),
  sizes: ["18", "20", "22", "24", "26", "28", "30", "32", "34", "36", "38", "40", "42"],
  bounds: {
    chest: R("58.5-61", "62-66.5", "66.5-68.5", "68.5-71", "68.5-73.5", "75-78.5", "79-82.5", "84-87.5", "89-92.5", "94-99", "99-104", "104-108", "109-114.5"),
    waist: R("57-58.5", "58.5-59.5", "59.5-61", "61-63.5", "61-62", "63.5-65", "64.5-66", "66-70", "71-75", "76-80", "81.5-85", "84-89", "91.5-96.5"),
    hip: R("61-63.5", "64.5-68.5", "68.5-72.5", "72.5-76", "73.5-80", "81.5-85", "86.5-90", "91.5-95", "96.5-100.5", "101.5-106.5", "106.5-110.5", "110.5-115.5", "117-122"),
  },
  notes: ["Speedo size = UK column (identical); UK not stored separately.", BODY_LOOP, "Values as printed, including overlaps (24/26 chest and waist)."],
  scopes: [{ group: "dresses", variant: "Women Swimsuits (Speedo sizes 18-42)", leaves: leaf("women", "full-body", "swimsuit") }],
};
const W_BIKINI: OfficialTable = {
  brandKey: BRAND, sourceTableId: "w-bikini", title: "Size Guide (Speedo Size / UK / Bust / Waist / Hips)", url: H + "women-bikinis-tankinis/products/womens-boom-solid-leaderback-bikini-set-black-turquoise-8a000100002", audience: "womens", verification: VER("w-bikini"),
  sizes: ["28", "30", "32", "34", "36", "38", "40", "42", "44", "46"], aliases: { uk: ["4", "6", "8", "10", "12", "14", "16", "18", "20", "22"] },
  bounds: {
    chest: R("74-78", "79-83", "84-87", "88-92", "93-98", "99-103", "104-108", "109-113", "114-118", "119-123"),
    waist: R("56-60", "61-65", "66-69", "70-74", "75-80", "81-85", "86-90", "91-95", "96-100", "101-105"),
    hip: R("81-85", "86-90", "91.4-94", "95-99", "100-105", "106-110", "111-115", "116-120", "121-125", "126-131"),
  },
  notes: ["Bust stored as chest; UK alias.", "Size 32 hips print 91-99 cm (overlapping size 34's 95-99); the IN tab prints 36-37 in, stored ×2.54 as 91.4-94.0."],
  scopes: [
    { group: "tops", variant: "Women Swimwear (Speedo sizes 28-46)", leaves: leaf("women", "top", "swim-top") },
    { group: "bottoms", variant: "Women Swimwear (Speedo sizes 28-46)", leaves: leaf("women", "bottom", "swim-bottom") },
    { group: "dresses", variant: "Women Swimwear (Speedo sizes 28-46)", leaves: leaf("women", "full-body", "swimsuit") },
  ],
};
const M_AQUA: OfficialTable = {
  brandKey: BRAND, sourceTableId: "m-aquashort", title: "Size Guide (Speedo Size / UK / Waist / Hips)", url: H + "men-aquashorts/products/mens-dive-aquashort-navy-blue-8003007002", audience: "mens", verification: VER("m-aquashort"),
  sizes: ["24", "26", "28", "30", "32", "34", "36", "38", "40", "42", "44", "46"],
  bounds: { waist: exact([60, 65, 70, 75, 80, 85, 90, 95, 100, 105, 110, 115]), hip: exact([74.5, 79.5, 84.5, 89.5, 94.5, 99.5, 104.5, 109.5, 114.5, 119.5, 124.5, 129.5]) },
  points: true, notes: ["Speedo size = UK column; one value per size as printed."],
  scopes: [{ group: "bottoms", variant: "Men Aquashorts & Trunks (Speedo sizes)", leaves: leaf("men", "bottom", "swim-short") }],
};
const M_SHORT: OfficialTable = {
  brandKey: BRAND, sourceTableId: "m-swimshort", title: "Size Guide (Speedo Size / UK / Waist / Chest)", url: H + "men-swim-shorts/products/mens-classic-solid-redondo-edge-volley-swim-trunks-black-800466400334", audience: "mens", verification: VER("m-swimshort"),
  sizes: ["XXXS", "XXS", "XS", "S", "M", "L", "XL", "XXL", "XXXL", "XXXXL"],
  bounds: { waist: R("60-65", "65-70", "70-75", "75-80", "80-85", "85-90", "90-95", "95-100", "100-105", "105-111"), chest: R("75-80", "80-85", "85-90", "90-95", "95-100", "100-105", "105-110", "110-115", "115-120", "120-125") },
  notes: ["UK column repeats the letter size."],
  scopes: [{ group: "bottoms", variant: "Men Swim Shorts (alpha)", leaves: leaf("men", "bottom", "swim-short") }],
};
const G_SWIM: OfficialTable = {
  brandKey: BRAND, sourceTableId: "g-swimsuit", title: "Size Guide (Speedo Size / UK / Chest / Waist / Hips)", url: H + "girls-one-piece/products/girls-endurance-medalist-swimsuit-black-8134570001", audience: "girls", verification: VER("g-swimsuit"),
  sizes: ["4 Yrs", "5-6 Yrs", "7 Yrs", "7-8 Yrs", "9-10 Yrs", "11-12 Yrs", "13-14 Yrs", "15-16 Yrs", "17-18 Yrs"],
  aliases: { numeric: ["22", "24", "26", "26", "28", "30", "32", "34", "36"] },
  bounds: { chest: exact([55.5, 61, 64, 66.5, 72, 77.5, 84, 90.5, 97]), waist: exact([53, 56, 57, 59, 62, 65, 69, 73, 77]), hip: exact([58, 64, 66, 70, 76, 84, 90, 96, 102]) },
  points: true, notes: ["UK age column used as the size (Speedo size 26 is printed twice, for 7 and 7-8 Yrs); Speedo size stored as numeric alias."],
  scopes: [{ group: "dresses", variant: "Girls Swimsuits", leaves: leaf("kids-girls", "full-body", "swimsuit") }],
};
const B_AQUA: OfficialTable = {
  brandKey: BRAND, sourceTableId: "b-aquashort", title: "Size Guide (Speedo Size / UK / Chest / Waist / Hips)", url: H + "boys-aquashorts/products/boys-dive-aquashort-black-dark-grey-800315718666", audience: "boys", verification: VER("b-aquashort"),
  sizes: ["20", "22", "24", "26", "28", "30", "32", "34"], aliases: { uk: ["2 Yrs", "4 Yrs", "5-6 Yrs", "7-8 Yrs", "9-10 Yrs", "11-12 Yrs", "13-14 Yrs", "15-16 Yrs"] },
  bounds: { chest: exact([49.5, 54.5, 60, 65.5, 71, 78, 84, 91]), waist: exact([48, 53.5, 58, 61.5, 66, 71, 76, 81]), hip: exact([55, 60, 65, 70, 75, 81.5, 88, 94.5]) },
  points: true, notes: ["Speedo sizes; UK age alias."],
  scopes: [{ group: "bottoms", variant: "Boys Aquashorts & Trunks (Speedo sizes)", leaves: leaf("kids-boys", "bottom", "swim-short") }],
};
const B_SHORT: OfficialTable = {
  brandKey: BRAND, sourceTableId: "b-swimshort", title: "Size Guide (Speedo Size / UK / Chest / Waist / Hips)", url: H + "boys-swim-shorts/products/boys-classic-logo-swim-shorts-black-8a000186008", audience: "boys", verification: VER("b-swimshort"),
  sizes: ["XXS", "XS", "S", "M", "L", "XL"], aliases: { uk: ["4-5 Yrs", "6-7 Yrs", "8-9 Yrs", "10-12 Yrs", "14-16 Yrs", "18-20 Yrs"] },
  bounds: { chest: R("52-56", "57-61", "62-66", "67-77", "79-89", "90-102"), waist: R("52-53", "55-56", "57-61", "62-67", "69-76", "75-81"), hip: R("55-59", "60-64", "65-69", "70-80", "81-91", "92-104") },
  notes: ["UK age alias. XL waist 75-81 overlaps L 69-76 as printed."],
  scopes: [{ group: "bottoms", variant: "Boys Swim Shorts (alpha)", leaves: leaf("kids-boys", "bottom", "swim-short") }],
};
const TABLES = [W_ONEPIECE, W_BIKINI, M_AQUA, M_SHORT, G_SWIM, B_AQUA, B_SHORT];
const claimed = new Set(TABLES.flatMap((t) => t.scopes.flatMap((s) => s.leaves)));
const DEPTS: PersonaDepartmentId[] = ["men", "women", "kids-boys", "kids-girls"];

export const SPEEDO: BrandSeed = {
  brandKey: BRAND,
  brandName: "Speedo",
  charts: TABLES.flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [{ departments: ["unisex", "kids-unisex"], reason: "Speedo's guides are cut for women, men, girls and boys; unisex items (robes, accessories) carry no body table." }],
    gaps: [
      { leaves: DEPTS.flatMap((d) => (["top", "bottom", "full-body", "outerwear"] as const).flatMap((c) => leafKeysFor(d, c))).filter((l) => !claimed.has(l)), reason: "Speedo is a swimwear brand; only swimwear guides were found. Land apparel (jackets, robes) PDPs reuse swim tables, so non-swim leaves are left uncovered." },
      { leaves: DEPTS.flatMap((d) => leafKeysFor(d, "footwear")), reason: "Pool footwear has no foot-length table." },
    ],
  },
  unmodelledTables: [{
    sourceTableId: "m-jacket", sourceTitle: "Size Guide (Speedo Size / UK / Waist / Hips) on a men's jacket", sourceUrl: H + "men-clothing/products/mens-v-class-pro-all-weather-jacket-black-800531300334", audience: "mens", sizingCategory: "outerwear",
    applicability: {}, decidingMeasurements: [], coversLeaves: [], expectedLabels: {}, verification: VER("m-jacket"), state: "unsupported", reason: "A waist/hips swim table (sizes 20-44) served on a jacket page; no chest, so not a usable jacket chart.",
  }],
  sourcesChecked: [{ url: "https://speedo.com/pages/size-guides", result: "Buyer's guide: how to measure (bust, waist, hips, chest, body loop); tables live in each PDP modal." }],
};
