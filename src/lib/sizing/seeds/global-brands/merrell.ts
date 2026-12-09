import { leafKeysFor, type PersonaCategoryId, type PersonaDepartmentId } from "@/modules/store/mapping/persona-taxonomy";
import type { Audience } from "@/lib/sizing/keys";
import { tableCharts, type BrandSeed, type OfficialTable, type TableScope } from "../build";
import type { SeedBound } from "../types";

/**
 * Merrell (UK), transcribed from the brand's own "All Size Charts" page (captured 2026-12-06):
 *
 *   https://www.merrell.com/UK/en_GB/content?caid=sizechart-universal
 *
 * Eleven HTML tables: Men's/Women's Footwear and Sandals (UK/EU/US/JPN conversion), Men's and Women's
 * Clothing (body ranges in in + cm), Men's and Women's Bottoms (waist + inseam per size), Unisex and
 * Kids' Footwear (size conversions). The footwear tables print no foot length (the JPN column is a size
 * label, kept unmodelled), so only the clothing and bottoms tables are stored. cm values stored.
 */

const BRAND = "merrell";
const URL = "https://www.merrell.com/UK/en_GB/content?caid=sizechart-universal";
const r = (...xs: [number, number][]): SeedBound[] => xs;
const p = (...xs: (number | null)[]): SeedBound[] => xs.map((x) => (x === null ? null : ([x, x] as [number, number])));
const drop = /:(bra|swim-top|swim-bottom|swimsuit|kaftan|thobe|suit|sleep-top|sleep-bottom|sleepwear-set)$/;
const K = (d: PersonaDepartmentId, c: PersonaCategoryId) => leafKeysFor(d, c).filter((l) => !drop.test(l));
const GROUP = { top: "tops", bottom: "bottoms", "full-body": "dresses", outerwear: "outerwear" } as const;
const sc = (d: PersonaDepartmentId, n: string, cats: (keyof typeof GROUP)[]): TableScope[] => cats.map((c) => ({ group: GROUP[c], variant: n, leaves: K(d, c) }));
const t = (id: string, title: string, audience: Audience, o: Pick<OfficialTable, "sizes" | "aliases" | "bounds" | "notes" | "points">, s: TableScope[]): OfficialTable => ({
  brandKey: BRAND, sourceTableId: id, title, url: URL, audience,
  verification: { verifiedAt: "2026-12-06", status: "verified", locale: "en-GB", evidenceLocator: `merrell.com/UK All Size Charts, '${title}' table (evidence/merrell)` },
  ...o, scopes: s,
});

const MEN_CLOTHING = t("mens-clothing", "Men's Clothing Size Chart", "mens", {
  sizes: ["S", "M", "L", "XL", "XXL"],
  bounds: {
    neck: r([37, 38], [39, 40], [42, 43], [45, 46], [46, 47]),
    chest: r([91, 96], [99, 104], [107, 112], [114, 119], [122, 130]),
    sleeve: r([84, 85], [86, 88], [89, 90], [91, 92], [94, 95]),
    waist: r([71, 74], [76, 81], [86, 91], [96, 102], [104, 107]),
  },
  notes: ["Single-value inseam column (79-86 cm) is a garment length for bottoms and is covered by the Men's Bottoms table; not stored here."],
}, sc("men", "Men Clothing", ["top", "outerwear", "full-body"]));

const MEN_BOTTOMS = t("mens-bottoms", "Men's Bottoms Size Chart", "mens", {
  sizes: ["28", "30", "32", "34", "36", "38", "40"],
  points: true,
  bounds: { waist: p(71, 76, 81, 86, 91, 96, 102) },
  notes: ["Sizes are waist inches. Regular inseam 81 cm for every size and Long inseam 86 cm (30-40) are leg-length options, not size deciders; not stored."],
}, sc("men", "Men Bottoms", ["bottom"]));

const WOMEN_CLOTHING = t("womens-clothing", "Women's Clothing Size Chart", "womens", {
  sizes: ["XS", "S", "M", "L", "XL", "XXL"],
  aliases: { us: ["2", ["4", "6"], ["8", "10"], ["12", "14"], "16", "18"] },
  bounds: {
    chest: r([81, 84], [86, 89], [91, 94], [96, 102], [104, 109], [112, 117]),
    sleeve: r([74, 75], [76, 77], [79, 80], [81, 82], [84, 85], [86, 88]),
    waist: [[64, 66], [69, 71], [74, 76], [79, 84], [94, 99], null],
    hip: [[86, 89], [91, 94], [96, 99], [102, 107], [109, 114], null],
  },
  notes: [
    "UK column prints 6, 8-10, 12-14, 16-18, 20 and '-' for XXL, so it is not stored as an alias; US kept.",
    "XXL prints waist 94-99 and hip 109-114, identical to XL (in and cm); dropped as a misprint.",
    "Single-value inseam column not stored (covered by the Women's Bottoms table).",
  ],
}, sc("women", "Women Clothing", ["top", "outerwear", "full-body"]));

const WOMEN_BOTTOMS = t("womens-bottoms", "Women's Bottoms Size Chart", "womens", {
  sizes: ["6", "8", "10", "12", "14", "16", "18", "20"],
  aliases: { us: ["2", "4", "6", "8", "10", "12", "14", "16"] },
  points: true,
  bounds: { waist: p(66, 69, 71, 74, 76, 81, 84, 91), inseam: p(79, 80, 81, 81, 81, 81, 82, 84) },
  notes: ["Sizes are UK."],
}, sc("women", "Women Bottoms", ["bottom"]));

const TABLES = [MEN_CLOTHING, MEN_BOTTOMS, WOMEN_CLOTHING, WOMEN_BOTTOMS];
const claimed = new Set(TABLES.flatMap((x) => x.scopes.flatMap((s) => s.leaves)));
const rest = (["men", "women"] as const).flatMap((d) => (["top", "bottom", "full-body", "outerwear", "footwear"] as const).flatMap((c) => leafKeysFor(d, c))).filter((l) => !claimed.has(l));

export const MERRELL: BrandSeed = {
  brandKey: BRAND,
  brandName: "Merrell",
  charts: TABLES.flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [{ departments: ["unisex", "kids-boys", "kids-girls", "kids-unisex"], reason: "Merrell publishes only Unisex and Kids' footwear conversions (no measurements) and no unisex or kids clothing chart." }],
    gaps: [{ leaves: rest, reason: "Footwear tables are size conversions only (no foot length); no sock, swimwear or sleepwear table; bras not carried; no suit/thobe/kaftan range." }],
  },
  unmodelledTables: [],
  sourcesChecked: [
    { url: URL, result: "11 tables: footwear/sandal conversions (men, women, unisex, kids); Men's and Women's Clothing and Bottoms body charts." },
    { url: "https://www.merrell.com/GB/en-GB/size-chart/", result: "Redirects to the home page." },
  ],
};
