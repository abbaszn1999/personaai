import { leafKeysFor, type PersonaCategoryId, type PersonaDepartmentId } from "@/modules/store/mapping/persona-taxonomy";
import type { Audience } from "@/lib/sizing/keys";
import { tableCharts, type BrandSeed, type OfficialTable, type TableScope } from "../build";
import type { SeedBound } from "../types";

/**
 * Crosshatch (UK), transcribed from the brand's own Size Guide page (captured 2026-12-06):
 *
 *   https://www.crosshatchclothing.com/pages/size-guide
 *
 * Tabs: Mens Tops (chest), Joggers/Shorts & Swimwear (waist), Jeans & Trousers (alpha waist, leg length,
 * numeric waist), Boxers, Footwear (conversion only); Womens Clothing (inches only), Footwear (length mm),
 * Underwear. Inch-only and mm values are converted to cm (see notes).
 */

const BRAND = "crosshatch";
const URL = "https://www.crosshatchclothing.com/pages/size-guide";
const p = (...xs: number[]): SeedBound[] => xs.map((x) => [x, x] as [number, number]);
const drop = /:(bra|swim-top|swim-bottom|swimsuit|kaftan|thobe|suit|sleep-top|sleep-bottom|sleepwear-set|sock)$/;
const K = (d: PersonaDepartmentId, c: PersonaCategoryId) => leafKeysFor(d, c).filter((l) => !drop.test(l));
const GROUP = { top: "tops", bottom: "bottoms", "full-body": "dresses", outerwear: "outerwear", footwear: "footwear" } as const;
const sc = (d: PersonaDepartmentId, n: string, cats: (keyof typeof GROUP)[]): TableScope[] => cats.map((c) => ({ group: GROUP[c], variant: n, leaves: K(d, c) }));
const VER = (tab: string) => ({ verifiedAt: "2026-12-06", status: "verified" as const, locale: "en-GB", evidenceLocator: `crosshatchclothing.com/pages/size-guide, tab '${tab}' (evidence/crosshatch/size-guide.tables.txt)` });
const t = (id: string, title: string, audience: Audience, o: Pick<OfficialTable, "sizes" | "aliases" | "bounds" | "notes" | "points">, s: TableScope[]): OfficialTable => ({
  brandKey: BRAND, sourceTableId: id, title, url: URL, audience, verification: VER(title), ...o, scopes: s,
});
const MB = (leaf: string) => `men:bottom:${leaf}`;

const TABLES = [
  t("mens-tops", "Mens Tops", "mens", {
    sizes: ["XS", "S", "M", "L", "XL", "XXL", "XXXL", "4XL"],
    bounds: { chest: [[81, 86], [89, 94], [97, 102], [104, 109], [112, 117], [119, 124], [127, 132], [132, 137]] },
    notes: ["4XL (132-137) overlaps 3XL's top end as printed."],
  }, sc("men", "Men Tops", ["top", "outerwear"])),
  t("mens-joggers", "Joggers, Shorts & Swimwear", "mens", {
    sizes: ["XS", "S", "M", "L", "XL", "2XL", "3XL", "4XL", "5XL"],
    points: true,
    bounds: { waist: [[71, 71], [76, 81], [84, 89], [91, 97], [99, 104], [107, 112], [114, 119], [122, 127], [130, 135]] },
    notes: ["XS prints a single waist (28 in / 71 cm); others are ranges."],
  }, [{ group: "bottoms", variant: "Men Joggers, Shorts & Swimwear", leaves: [MB("short"), MB("activewear-bottom"), MB("swim-short")] }]),
  t("mens-jeans-alpha", "Jeans & Trousers", "mens", {
    sizes: ["XS", "S", "M", "L", "XL", "2XL", "3XL", "4XL", "5XL"],
    bounds: { waist: [[66, 71], [76, 81], [84, 89], [91, 97], [99, 104], [107, 112], [114, 119], [122, 127], [130, 135]] },
  }, [{ group: "bottoms", variant: "Men Jeans & Trousers (Alpha)", leaves: [MB("jean"), MB("trouser")] }]),
  t("mens-jeans-waist", "Jeans & Trousers (Waist)", "mens", {
    sizes: ["28", "30", "32", "34", "36", "38", "40", "42", "44", "46", "48", "50", "52"],
    points: true,
    bounds: { waist: p(71, 76, 81, 86, 91, 97, 102, 107, 112, 117, 122, 127, 132) },
    notes: ["Waist size in inches with cm twin. Leg lengths S/R/L = 30/32/34 in (76/81/86 cm) are a separate leg-length table (unmodelled)."],
  }, [{ group: "bottoms", variant: "Men Jeans & Trousers (Waist Size)", leaves: [MB("jean"), MB("trouser")] }]),
  t("womens-clothing", "Womens Clothing Size Guide", "womens", {
    sizes: ["XS", "S", "M", "L", "XL"],
    aliases: { uk: ["8", "10", "12", "14", "16"] },
    points: true,
    bounds: { chest: p(81.3, 86.4, 91.4, 96.5, 101.6), waist: p(63.5, 68.6, 73.7, 78.7, 83.8), hip: p(88.9, 94, 99.1, 104.1, 109.2) },
    notes: ["Source prints inches only (bust 32-40, waist 25-33, hips 35-43); converted x2.54 to one decimal. Bust stored as chest. Dress size kept as UK alias."],
  }, sc("women", "Women", ["top", "bottom", "full-body", "outerwear"])),
  t("womens-footwear", "Womens Footwear", "womens", {
    sizes: ["3", "3.5", "4", "4.5", "5", "5.5", "6", "6.5", "7", "7.5", "8", "9"],
    aliases: { eu: ["35.5", "36", "37", "37.5", "38", "39", "39.5", "40", "40.5", "41", "42", "43"] },
    points: true,
    bounds: { foot_length: p(22, 22.4, 22.9, 23.3, 23.7, 24.1, 24.6, 25.1, 25.4, 25.8, 26.2, 27.2) },
    notes: ["Sizes are UK. 'Length (mm)' converted to cm and stored as foot length. Standard (D) and Wide Fit (EE) width columns have no measurement key and are not stored."],
  }, sc("women", "Women Footwear", ["footwear"])),
];

const claimed = new Set(TABLES.flatMap((x) => x.scopes.flatMap((s) => s.leaves)));
const rest = (["men", "women"] as const).flatMap((d) => (["top", "bottom", "full-body", "outerwear", "footwear"] as const).flatMap((c) => leafKeysFor(d, c))).filter((l) => !claimed.has(l));
const un = (id: string, title: string, audience: Audience, cat: "bottoms" | "footwear", reason: string) => ({
  sourceTableId: id, sourceTitle: title, sourceUrl: URL, audience, sizingCategory: cat, applicability: {}, decidingMeasurements: [], coversLeaves: [], expectedLabels: {}, verification: VER(title), state: "unsupported" as const, reason,
});

export const CROSSHATCH: BrandSeed = {
  brandKey: BRAND,
  brandName: "Crosshatch",
  charts: TABLES.flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [{ departments: ["unisex", "kids-boys", "kids-girls", "kids-unisex"], reason: "Crosshatch publishes Mens and Womens size guides only." }],
    gaps: [{ leaves: rest, reason: "Men's footwear tab is a size conversion only (UK/EU/US/CA/JP, no foot measurement); no men's full-body chart; no sock, sleepwear or women's swimwear table; underwear/bras not carried." }],
  },
  unmodelledTables: [
    un("mens-leg-length", "Jeans & Trousers leg length (S/R/L)", "mens", "bottoms", "Leg-length fittings Short/Regular/Long = 30/32/34 in; a length option, not a size row."),
    un("mens-boxers", "Boxers", "mens", "bottoms", "Underwear is not carried in Persona."),
    un("mens-footwear", "Mens Footwear", "mens", "footwear", "Conversion only (UK/European/American/Canadian/Japanese sizes); no body measurement."),
    un("womens-underwear", "Underwear Size Guide", "womens", "bottoms", "Underwear is not carried in Persona; UK/EUR conversion only."),
  ],
  sourcesChecked: [
    { url: URL, result: "Mens Tops, Joggers/Shorts/Swimwear, Jeans & Trousers (3 tables), Boxers, Footwear (conversion); Womens Clothing (inches), Footwear (mm), Underwear." },
    { url: "https://www.crosshatchclothing.com/products/roysden-chinos-light-grey", result: "PDP 'SIZE GUIDE' link opens the same guide; no product-specific table." },
  ],
};
