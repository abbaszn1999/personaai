import { leafKeysFor, type PersonaDepartmentId } from "@/modules/store/mapping/persona-taxonomy";
import type { Audience } from "@/lib/sizing/keys";
import { tableCharts, type BrandSeed, type OfficialTable } from "../build";
import { exact } from "../types";

/**
 * Sperry, transcribed from the brand's own Size Charts page (captured 2026-12-06):
 *
 *   https://www.sperry.com/pages/size-charts
 *
 * Footwear tabs: Women's sizes and Men's sizes (US / UK / EUR / IN / CM) and Kids' Sizes (US / EUR / Length in, cm /
 * Width in / Approx. Age). Also slipper S/M/L bands, tops and bottoms tables, belts, hats and rings (see unmodelled).
 */

const BRAND = "sperry";
const URL = "https://www.sperry.com/pages/size-charts";
const VER = (tab: string) => ({ verifiedAt: "2026-12-06", status: "verified" as const, locale: "en-US", evidenceLocator: `sperry.com/pages/size-charts, tab '${tab}' (evidence/sperry/size-charts.tables.txt)` });
const FW = (d: PersonaDepartmentId) => leafKeysFor(d, "footwear").filter((l) => !l.endsWith(":sock"));

const WOMEN: OfficialTable = {
  brandKey: BRAND, sourceTableId: "womens-shoes", title: "Women's sizes", url: URL, audience: "womens", verification: VER("Women's sizes"),
  sizes: ["5", "5.5", "6", "6.5", "7", "7.5", "8", "8.5", "9", "9.5", "10", "10.5", "11", "11.5", "12", "12.5"],
  aliases: {
    uk: ["2.5", "3", "3.5", "4", "4.5", "5", "5.5", "6", "6.5", "7", "7.5", "8", "8.5", "9", "9.5", "10"],
    eu: ["35", "35.5", "36", "37", "37.5", "38", "39", "39.5", "40", "40.5", "41", "42", "42.5", "43", "43.5", "44"],
  },
  bounds: { foot_length: exact([22, 22.5, 23, 23.5, 24, 24.5, 25, 25.5, 26, 26.5, 27, 27.5, 28, 28.5, 29, 29.5]) },
  points: true,
  notes: ["Sizes are US women's. CM column stored as foot length."],
  scopes: [{ group: "footwear", variant: "Women Shoes", leaves: FW("women") }],
};
const MEN: OfficialTable = {
  brandKey: BRAND, sourceTableId: "mens-shoes", title: "Men's sizes", url: URL, audience: "mens", verification: VER("Men's sizes"),
  sizes: ["7", "7.5", "8", "8.5", "9", "9.5", "10", "10.5", "11", "11.5", "12", "12.5", "13", "14"],
  aliases: {
    uk: ["6", "6.5", "7", "7.5", "8", "8.5", "9", "9.5", "10", "10.5", "11", "11.5", "12", "12.5"],
    eu: ["39", "40", "41", "41.5", "42", "42.5", "43", "44", "44.5", "45", "46", "46.5", "47.5", "48"],
  },
  bounds: { foot_length: exact([25, 25.5, 26, 26.5, 27, 27.5, 27.9, 28.5, 29, 29.5, 30, 30, 31, 31.5]) },
  points: true,
  notes: [
    "Sizes are US men's. CM column stored as foot length.",
    "US 10 prints 29 cm, above 10.5's 28.5 (misprint); its inch value 11.0 is used: 11.0 x 2.54 = 27.9 cm.",
    "US 12 and 12.5 both print 30 cm (11.8 in), as printed.",
  ],
  scopes: [{ group: "footwear", variant: "Men Shoes", leaves: FW("men") }],
};
const KID_D = [["kids-boys", "boys", "Boys"], ["kids-girls", "girls", "Girls"], ["kids-unisex", "kids", "Kids"]] as const;
const kids = (d: PersonaDepartmentId, audience: Audience, n: string): OfficialTable => ({
  brandKey: BRAND, sourceTableId: `kids-shoes-${d}`, title: "Kids' Sizes", url: URL, audience, verification: VER("Kids' Sizes"),
  sizes: ["10.5", "11", "11.5", "12", "12.5", "13", "13.5", "1", "1.5", "2", "2.5", "3", "3.5", "4", "4.5", "5", "5.5", "6", "6.5", "7"],
  aliases: { eu: ["27.5", "28", "28.5", "29", "30", "31", "31.5", "32", "33", "34", "34", "35", "36", "36", "37", "37", "38", "38", "39", "39"] },
  bounds: { foot_length: exact([17.3, 17.7, 18.1, 18.5, 18.9, 19.3, 19.7, 20.1, 20.6, 21.0, 21.4, 21.8, 22.2, 22.7, 23.1, 23.5, 23.9, 24.3, 24.7, 25.2]) },
  points: true,
  notes: ["Sizes are US: 10.5-13.5 little kids ('11 Kids'), 1-7 youth ('1 Youth'); suffixes dropped. Length (cm) stored as foot length; width (in) and approx. age not stored."],
  scopes: [{ group: "footwear", variant: `${n} Shoes`, leaves: FW(d) }],
});
const TABLES = [WOMEN, MEN, ...KID_D.map(([d, a, n]) => kids(d, a, n))];
const DEPTS = ["men", "women", "kids-boys", "kids-girls", "kids-unisex"] as const;
const claimed = new Set(TABLES.flatMap((x) => x.scopes.flatMap((s) => s.leaves)));
const rest = DEPTS.flatMap((d) => (["top", "bottom", "full-body", "outerwear", "footwear"] as const).flatMap((c) => leafKeysFor(d, c))).filter((l) => !claimed.has(l));
const un = (id: string, title: string, audience: Audience, cat: "tops" | "bottoms" | "footwear", reason: string) => ({
  sourceTableId: id, sourceTitle: title, sourceUrl: URL, audience, sizingCategory: cat, applicability: {}, decidingMeasurements: [], coversLeaves: [], expectedLabels: {}, verification: VER(title), state: "unsupported" as const, reason,
});

export const SPERRY: BrandSeed = {
  brandKey: BRAND,
  brandName: "Sperry",
  charts: TABLES.flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [{ departments: ["unisex"], reason: "Footwear is sized as Women's, Men's or Kids'." }],
    gaps: [{ leaves: rest, reason: "Footwear brand: the only apparel tables are a garment-measurement tops table and an unlabelled bottoms table (see unmodelled); no sock chart." }],
  },
  unmodelledTables: [
    un("slippers", "Women's Slipper", "womens", "footwear", "S/M/L mapped to US shoe-size bands; no body measurement."),
    un("tops", "Tops size chart", "unisex", "tops", "Garment measurements (chest 53.5-65.5 cm is a half-chest flat width, plus length/sleeve); not body measurements."),
    un("bottoms", "Bottoms size chart", "womens", "bottoms", "Inch-only XS-XL with no audience, garment-or-body unstated; waist 21-29 in against US 2-18 is not a body scale. Not stored."),
    un("belts-hats-rings", "Belts / Hats / Rings", "unisex", "bottoms", "Accessories with no Persona leaf."),
  ],
  sourcesChecked: [
    { url: URL, result: "Women's US 5-12.5, Men's US 7-14, Kids' US 10.5-7 youth (foot length cm); slipper, tops, bottoms, belts, hats, rings." },
    { url: "https://www.sperry.com/products/authentic-original-2-eye-boat-shoe-tan-14086738", result: "PDP 'Size Chart' link; no inline table rendered." },
  ],
};
