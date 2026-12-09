import { leafKeysFor } from "@/modules/store/mapping/persona-taxonomy";
import { tableCharts, type BrandSeed, type OfficialTable } from "../build";
import type { SeedBound } from "../types";

/**
 * Dickies, transcribed from the "Size chart" drawers on the brand's own product pages (captured 2026-12-06):
 *
 *   https://www.dickies.com/en-us/products/247-garment-dyed-work-shirt-dk0a8dubblk   (same table on the
 *   fleece-lined nylon hooded jacket and the heavyweight pocket T-shirt)
 *   https://www.dickies.com/en-us/products/womens-double-front-bib-overalls-dk0fb839k36
 *
 * Sources print inches only; values are converted x2.54 to one decimal. The /pages/size-chart URL 404s:
 * Dickies publishes charts per product, and its pants charts differ by fit (unlabelled), so bottoms are gapped.
 */

const BRAND = "dickies";
const r = (n: number) => Math.round(n * 25.4) / 10;
const inch = (...p: [number, number][]): SeedBound[] => p.map(([a, b]) => [r(a), r(b)] as [number, number]);
const MEN_URL = "https://www.dickies.com/en-us/products/247-garment-dyed-work-shirt-dk0a8dubblk";
const WOMEN_URL = "https://www.dickies.com/en-us/products/womens-double-front-bib-overalls-dk0fb839k36";

const MEN: OfficialTable = {
  brandKey: BRAND, sourceTableId: "men-tops", title: "Size chart (men's shirts, tees, jackets)", url: MEN_URL, audience: "mens",
  verification: { verifiedAt: "2026-12-06", status: "verified", locale: "en-US", evidenceLocator: "dickies.com PDP size chart drawer (evidence/dickies/*247-garment-dyed*.modal.json)" },
  sizes: ["S", "M", "L", "XL", "2XL", "3XL", "4XL", "5XL"],
  bounds: { chest: inch([34, 37], [38, 41], [42, 45], [46, 49], [50, 53], [54, 57], [58, 60], [61, 63]) },
  notes: [
    "Inches converted x2.54. Neck (14 1/2-21 1/2) and Sleeve Length (32 1/4-37 1/2) print one value per size and are not stored; chest decides.",
    "Identical table on the work shirt, hooded nylon jacket and pocket T-shirt pages.",
  ],
  scopes: [
    { group: "tops", variant: "Men", leaves: leafKeysFor("men", "top").filter((l) => !l.endsWith(":sleep-top")) },
    { group: "outerwear", variant: "Men", leaves: leafKeysFor("men", "outerwear") },
  ],
};
const WOMEN: OfficialTable = {
  brandKey: BRAND, sourceTableId: "women-overalls", title: "Size chart (women's bib overalls)", url: WOMEN_URL, audience: "womens",
  verification: { verifiedAt: "2026-12-06", status: "verified", locale: "en-US", evidenceLocator: "dickies.com PDP size chart drawer (evidence/dickies/*womens-double-front-bib-overalls*.modal.json)" },
  sizes: ["XS", "S", "M", "L", "XL", "2XL", "3XL"],
  aliases: { us: ["0/2", "4/6", "8/10", "12/14", "16/18", "20/22", "24/26"] },
  bounds: {
    chest: inch([32, 33], [34, 35], [36, 37], [38.5, 40], [42, 44], [46, 48], [50, 52]),
    waist: inch([25, 26.5], [27, 28.5], [29, 31], [32, 35], [36, 38.5], [40, 42.5], [43, 46]),
    hip: inch([35, 36], [37, 38], [39, 40], [41.5, 43], [45, 47], [49, 52], [53, 55]),
  },
  notes: ["Inches converted x2.54. Long Sleeve Length row not stored. Printed on the bib-overalls page only; scoped to jumpsuits/overalls."],
  scopes: [{ group: "dresses", variant: "Women Overalls", leaves: ["women:full-body:jumpsuit"] }],
};
const TABLES = [MEN, WOMEN];
const claimed = new Set(TABLES.flatMap((t) => t.scopes.flatMap((s) => s.leaves)));
const all = (["men", "women"] as const).flatMap((d) => (["top", "bottom", "full-body", "outerwear", "footwear"] as const).flatMap((c) => leafKeysFor(d, c)));

export const DICKIES: BrandSeed = {
  brandKey: BRAND,
  brandName: "Dickies",
  charts: TABLES.flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [{ departments: ["unisex", "kids-boys", "kids-girls", "kids-unisex"], reason: "No unisex or kids size chart found on the Dickies site." }],
    gaps: [{ leaves: all.filter((l) => !claimed.has(l)), reason: "Women's tops/jacket pages show no size chart; pants charts vary per product and fit without labels; no footwear, sock, sleepwear or bra chart." }],
  },
  unmodelledTables: [],
  sourcesChecked: [
    { url: MEN_URL, result: "Men S-5XL neck / sleeve length / chest (in)." },
    { url: WOMEN_URL, result: "Women XS-3XL (0/2-24/26) chest / waist / hip / long sleeve length (in)." },
    { url: "https://www.dickies.com/en-us/products/874-r-flex-work-pants-dk00874f0ds", result: "Men's waist/seat 24-60 with women's equivalents; differs from the double-knee pants chart." },
    { url: "https://www.dickies.com/en-us/products/womens-regular-fit-cargo-pants-dk0fpr03s2m", result: "Two unlabelled women's 0/25-18/38 waist/hips/thigh tables plus 14W-24W." },
    { url: "https://www.dickies.com/en-us/products/womens-everyday-short-sleeve-t-shirt-jb", result: "No size chart." },
    { url: "https://www.dickies.com/en-us/pages/size-chart", result: "404." },
  ],
};
