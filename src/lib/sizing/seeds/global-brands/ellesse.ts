import { leafKeysFor } from "@/modules/store/mapping/persona-taxonomy";
import { tableCharts, type BrandSeed, type OfficialTable } from "../build";
import { exact, type SeedBound } from "../types";

/**
 * ellesse, transcribed from the brand's own size guide page (captured 2026-12-06):
 *
 *   https://ellesse.com/pages/size-guides
 *
 * HTML tables: men's clothing (chest/waist/leg length, in + cm), Men's Footwear, Women's Clothing Size Chart
 * (UK/EU/US + chest/waist/leg length), Women's Footwear, Unisex Footwear (UK/EU/US/"mm").
 * Evidence: evidence/ellesse/*.json
 */

const BRAND = "ellesse";
const URL = "https://ellesse.com/pages/size-guides";
const VER = (t: string) => ({ verifiedAt: "2026-12-06", status: "verified" as const, locale: "en-GB", evidenceLocator: `ellesse.com/pages/size-guides, '${t}' (evidence/ellesse/*.json)` });
const R = (...p: [number, number][]): SeedBound[] => p;

const MEN: OfficialTable = {
  brandKey: BRAND, sourceTableId: "men-clothing", title: "Men's clothing size chart", url: URL, audience: "mens", verification: VER("men's clothing (first table)"),
  sizes: ["XS", "S", "M", "L", "XL", "XXL"],
  bounds: {
    chest: R([86.5, 91.5], [91.5, 96.5], [96.5, 102], [102, 107], [107, 112], [112, 117]),
    waist: exact([71, 76, 81, 86, 91.5, 96.5]),
    inseam: exact([79, 80, 81, 82, 83, 84]),
  },
  points: true,
  notes: ["cm rows stored (printed 86.5/91.5 as range). Chest is a range; waist and leg length are single values."],
  scopes: [
    { group: "tops", variant: "Men", leaves: leafKeysFor("men", "top").filter((l) => !l.endsWith(":sleep-top")) },
    { group: "bottoms", variant: "Men", leaves: leafKeysFor("men", "bottom").filter((l) => !l.endsWith(":sleep-bottom")) },
    { group: "outerwear", variant: "Men", leaves: leafKeysFor("men", "outerwear") },
  ],
};
const WOMEN: OfficialTable = {
  brandKey: BRAND, sourceTableId: "women-clothing", title: "Women's Clothing Size Chart", url: URL, audience: "womens", verification: VER("Women's Clothing Size Chart"),
  sizes: ["XXS", "XS", "S", "M", "L", "XL"],
  aliases: { uk: ["6", "8", "10", "12", "14", "16"], eu: ["34", "36", "38", "40", "42", "44"] },
  bounds: { chest: exact([76, 81, 86, 91.5, 96.5, 101.5]), waist: exact([61, 66, 71, 76, 81.5, 86.5]) },
  points: true,
  notes: ["cm rows stored. Leg length prints 79 cm for every size (not stored). The 'US size' row repeats letter sizes and is not stored."],
  scopes: [
    { group: "tops", variant: "Women", leaves: leafKeysFor("women", "top").filter((l) => !/:(bra|sleep-top)$/.test(l)) },
    { group: "bottoms", variant: "Women", leaves: leafKeysFor("women", "bottom").filter((l) => !l.endsWith(":sleep-bottom")) },
    { group: "dresses", variant: "Women", leaves: ["women:full-body:dress", "women:full-body:jumpsuit", "women:full-body:set"] },
    { group: "outerwear", variant: "Women", leaves: leafKeysFor("women", "outerwear") },
  ],
};
const TABLES = [MEN, WOMEN];
const claimed = new Set(TABLES.flatMap((t) => t.scopes.flatMap((s) => s.leaves)));
const all = (["men", "women"] as const).flatMap((d) => (["top", "bottom", "full-body", "outerwear", "footwear"] as const).flatMap((c) => leafKeysFor(d, c)));

export const ELLESSE: BrandSeed = {
  brandKey: BRAND,
  brandName: "ellesse",
  charts: TABLES.flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [{ departments: ["unisex", "kids-boys", "kids-girls", "kids-unisex"], reason: "Apparel charts are men's and women's only; no kids guide. Unisex appears only on a footwear table." }],
    gaps: [{ leaves: all.filter((l) => !claimed.has(l)), reason: "Footwear tables print UK/EU/US plus an unlabelled 'mm' row (260 mm at UK 6, a shoe rather than foot length), so not stored; no sleep, kaftan, swim or bra chart." }],
  },
  unmodelledTables: [],
  sourcesChecked: [{ url: URL, result: "Men clothing XS-XXL; men footwear UK 6-12; women clothing XXS-XL; women footwear UK 3-8; unisex footwear UK 3-12." }],
};
