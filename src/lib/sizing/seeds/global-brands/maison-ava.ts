import { leafKeysFor } from "@/modules/store/mapping/persona-taxonomy";
import { tableCharts, type BrandSeed, type OfficialTable } from "../build";
import { exact } from "../types";

/**
 * Maison Ava (childrenswear), transcribed from the brand's own size guide (captured 2026-12-06):
 *
 *   https://maisonava.com/size-guide   ("GIRLS MEASUREMENT CHART" / "BOYS MEASUREMENT CHART" image viewers)
 *
 * Images "Standard Measurement Chart - Girls" (chest/waist/hip/shoulder/height) and "- Boys" pages
 * "BLAZER & SHIRT" (chest/waist/hip/sleeve/length/height) and "TROUSER & SHORTS" (crotch/pant waist/hip/thigh/
 * trouser and shorts length/height), sizes 1-16 years, in and cm; stated to be body measurements.
 * Evidence: evidence/maison-ava/c1.png (girls), b1.png, b2.png (boys).
 */

const BRAND = "maison_ava";
const URL = "https://maisonava.com/size-guide";
const SIZES = ["1 year", "2 years", "3 years", "4 years", "5 years", "6 years", "7 years", "8 years", "9 years", "10 years", "11 years", "12 years", "14 years", "16 years"];
const VER = (img: string, title: string) => ({ verifiedAt: "2026-12-06", status: "verified" as const, locale: "en", evidenceLocator: `maisonava.com/size-guide image '${title}' (evidence/maison-ava/${img})` });
const HEIGHT = [80, 92, 98.5, 104, 110, 116, 122, 128.5, 134.5, 140.5, 147.5, 152.5, 162.5];
const CHEST = [49, 53.5, 55, 57, 59, 62, 65.5, 68.5, 71, 74.5, 77, 79.5];
const WAIST = [49, 51.5, 52, 53.5, 55, 57, 59, 61, 63, 65.5, 66.5, 68];
const HIP = [51.5, 55, 57, 59, 61, 64, 67.5, 68, 73, 76];
const notTopOther = (l: string) => !/:(bra|bodysuit|sleep-top)$/.test(l);

const GIRLS: OfficialTable = {
  brandKey: BRAND, sourceTableId: "girls", title: "Standard Measurement Chart - Girls", url: URL, audience: "girls", verification: VER("c1.png", "Standard Measurement Chart - Girls"),
  sizes: SIZES,
  bounds: {
    chest: exact([...CHEST, 82.5, 87.6]), waist: exact([...WAIST, 73.6, 78.7]), hip: exact([...HIP, 78.5, 81.5, 86.3, 91.4]), height: exact([...HEIGHT, 162.5]),
  },
  points: true,
  notes: ["cm column stored (in also printed). Shoulder row not stored. 16 years height prints 64\" / 162.5 cm, same as 14 years."],
  scopes: [
    { group: "tops", variant: "Girls", leaves: leafKeysFor("kids-girls", "top").filter(notTopOther) },
    { group: "bottoms", variant: "Girls", leaves: leafKeysFor("kids-girls", "bottom").filter((l) => !l.endsWith(":sleep-bottom")) },
    { group: "dresses", variant: "Girls", leaves: ["kids-girls:full-body:dress", "kids-girls:full-body:romper", "kids-girls:full-body:set"] },
    { group: "outerwear", variant: "Girls", leaves: leafKeysFor("kids-girls", "outerwear").filter((l) => !l.endsWith(":snowsuit")) },
  ],
};
const BOYS_TOP: OfficialTable = {
  brandKey: BRAND, sourceTableId: "boys-blazer-shirt", title: "Standard Measurement Chart - Boys: BLAZER & SHIRT", url: URL, audience: "boys", verification: VER("b1.png", "BLAZER & SHIRT"),
  sizes: SIZES,
  bounds: { chest: exact([...CHEST, 84.4, 89]), waist: exact([...WAIST, 69.8, 72.3]), hip: exact([...HIP, 78.5, 81.5, 86.3, 91.4]), height: exact([...HEIGHT, 172.7]) },
  points: true,
  notes: ["cm column stored. Sleeve Length and Length rows not stored."],
  scopes: [
    { group: "tops", variant: "Boys", leaves: leafKeysFor("kids-boys", "top").filter(notTopOther) },
    { group: "outerwear", variant: "Boys", leaves: leafKeysFor("kids-boys", "outerwear").filter((l) => !l.endsWith(":snowsuit")) },
  ],
};
const BOYS_BOTTOM: OfficialTable = {
  brandKey: BRAND, sourceTableId: "boys-trouser-shorts", title: "Standard Measurement Chart - Boys: TROUSER & SHORTS", url: URL, audience: "boys", verification: VER("b2.png", "TROUSER & SHORTS"),
  sizes: SIZES,
  bounds: {
    waist: exact([52, 56, 57, 58.5, 58.5, 61, 62, 63.5, 66, 68.5, 70, 71, 73.6, 76.2]),
    hip: exact([51.5, 55, 57, 59, 61, 64, 67.5, 68, 73, 76, 79, 81.5, 86.3, 91.4]),
    thigh: exact([37, 38, 39.5, 40.5, 42, 43, 44.5, 45.5, 47, 48.5, 49.5, 51, 53.3, 55.8]),
    height: exact([...HEIGHT, 172.7]),
  },
  points: true,
  notes: ["cm column stored; 'Pant Waist' stored as waist (4 and 5 years both print 23\" / 58.5). Crotch, Trouser Length and Shorts Length rows not stored. Hip 11 years prints 79 here vs 78.5 on the blazer page."],
  scopes: [{ group: "bottoms", variant: "Boys", leaves: leafKeysFor("kids-boys", "bottom").filter((l) => !l.endsWith(":sleep-bottom")) }],
};
const TABLES = [GIRLS, BOYS_TOP, BOYS_BOTTOM];
const claimed = new Set(TABLES.flatMap((t) => t.scopes.flatMap((s) => s.leaves)));
const all = (["kids-boys", "kids-girls"] as const).flatMap((d) => (["top", "bottom", "full-body", "outerwear", "footwear"] as const).flatMap((c) => leafKeysFor(d, c)));

export const MAISON_AVA: BrandSeed = {
  brandKey: BRAND,
  brandName: "Maison Ava",
  charts: TABLES.flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [{ departments: ["men", "women", "unisex", "kids-unisex"], reason: "Maison Ava is girls' and boys' childrenswear only." }],
    gaps: [{ leaves: all.filter((l) => !claimed.has(l)), reason: "No footwear, sleepwear, swim, bodysuit, snowsuit or bra size table; boys full-body has no chart." }],
  },
  unmodelledTables: [],
  sourcesChecked: [
    { url: URL, result: "Girls 1-16 years chest/waist/hip/shoulder/height; Boys blazer & shirt and trouser & shorts 1-16 years (in + cm); girls measurement guideline diagram." },
  ],
};
