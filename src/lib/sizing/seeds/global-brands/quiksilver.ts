import { leafKeysFor, type PersonaDepartmentId } from "@/modules/store/mapping/persona-taxonomy";
import type { Audience } from "@/lib/sizing/keys";
import { tableCharts, type BrandSeed, type OfficialTable } from "../build";
import type { SeedBound } from "../types";

/**
 * Quiksilver (US), transcribed from the size guide drawer on the brand's own product pages.
 *
 *   https://www.quiksilver.com/products/buffalo-classic-flannel-estate-blue  ("Size Guide" drawer)
 *
 * Captured in a real browser on 2026-12-05. The drawer filters by gender (Men, Boys 8-16, Boys 2-7,
 * Baby 6-24 Months, plus a Women's Apparel table) and garment type. Body measurements in inches,
 * converted at 2.54 cm per inch; pounds are not stored.
 */

const BRAND = "quiksilver";
const SOURCE_URL = "https://www.quiksilver.com/products/buffalo-classic-flannel-estate-blue";
const VERIFIED = {
  verifiedAt: "2026-12-05",
  status: "verified" as const,
  locale: "en-US",
  evidenceLocator: "product page Size Guide drawer, all gender/garment tables (capture sha256 prefix f278ffa3122da057)",
};
const inch = (...cells: string[]): SeedBound[] =>
  cells.map((c) => {
    const [lo, hi = lo] = c.split("-").map((v) => Math.round(Number(v) * 254) / 100);
    return [lo, hi] as [number, number];
  });
const base = (sourceTableId: string, title: string, audience: Audience) => ({ brandKey: BRAND, sourceTableId, title, url: SOURCE_URL, audience, verification: VERIFIED });
const noBra = (dept: PersonaDepartmentId) => leafKeysFor(dept, "top").filter((leaf) => !leaf.endsWith(":bra"));
const shoes = (dept: PersonaDepartmentId) => leafKeysFor(dept, "footwear").filter((leaf) => !leaf.endsWith(":sock"));
const INCHES = "Printed in inches; converted at 2.54 cm per inch.";

const MEN: OfficialTable = {
  ...base("mens-apparel", "Mens Apparel - Tops & Elastic Waist Bottoms", "mens"),
  sizes: ["XXS", "XS", "SM", "MED", "LRG", "XL", "XXL", "XXXL"],
  bounds: {
    chest: inch("33.9", "35.8", "37.8", "39.8", "41.7", "43.7", "45.7", "47.6"),
    waist: inch("27.4", "29.3", "30.3-31.3", "32.3-33.3", "34.3-35.2", "36.2-37.2", "38.2-39.2", "40.2-44.1"),
    hip: inch("34.4", "36.4", "37.4-38.4", "39.4-40.4", "41.3-42.5", "43.4-44.3", "45.3-46.3", "47.2-51.2"),
  },
  points: true,
  scopes: [
    { group: "tops", variant: "Men Tops", leaves: leafKeysFor("men", "top") },
    { group: "bottoms", variant: "Men Bottoms", leaves: leafKeysFor("men", "bottom") },
    { group: "outerwear", variant: "Men Outerwear", leaves: leafKeysFor("men", "outerwear") },
  ],
  notes: [INCHES, "Chest prints one value per size; waist and hip print one value for XXS/XS and ranges above. The 'Bottoms Size' row (27\"-44\" waist sizes) is not stored as an alias because several columns hold ranges."],
};

const WATERMAN: OfficialTable = {
  ...base("waterman-apparel", "Waterman Apparel", "mens"),
  sizes: ["S", "M", "L", "XL", "XXL"],
  bounds: {
    chest: inch("35-37", "38-40", "42-44", "46-48", "50-52"),
    waist: inch("29.5-30.5", "31.5-32.5", "33.5-34.5", "35.5-37.5", "39.5-43.5"),
    hip: inch("40-41", "42-43", "44-45", "46-48", "50-52"),
    sleeve: inch("32-33", "33-34", "34-35", "35-36", "35-36"),
  },
  applicability: { productLine: "Waterman" },
  scopes: [
    { group: "tops", variant: "Men Tops (Waterman)", leaves: leafKeysFor("men", "top") },
    { group: "bottoms", variant: "Men Bottoms (Waterman)", leaves: leafKeysFor("men", "bottom") },
  ],
  notes: [INCHES, "Inseam (30-33) and Bottoms Size rows are not stored; inseam prints single values for M-XXL."],
};

const MEN_SNOW: OfficialTable = {
  ...base("mens-snow-outerwear", "Mens Snow Outerwear", "mens"),
  sizes: ["XS", "S", "M", "L", "XL", "XXL"],
  bounds: {
    chest: inch("34-36", "36-38", "38-40", "40-42", "42-44", "44-46"),
    waist: inch("28-30", "30-32", "32-34", "34-36", "36-38", "38-40"),
    hip: inch("34-36", "36-38", "38-40", "40-42", "42-44", "44-46"),
  },
  applicability: { productLine: "Snow" },
  scopes: [{ group: "outerwear", variant: "Men Outerwear (Snow)", leaves: leafKeysFor("men", "outerwear") }],
  notes: [INCHES, "Inseam (31-33.5, one value per size) is not stored."],
};

const MEN_SHOES: OfficialTable = {
  ...base("mens-footwear", "Mens Footwear", "mens"),
  sizes: ["6", "7", "8", "9", "10", "11", "12", "13", "14"],
  aliases: { uk: ["5", "6", "7", "8", "9", "10", "11", "12", "13"], eu: ["39", "40", "41", "42", "43", "44", "45", "46", "47"], jp: ["24.5", "25", "26", "27", "28", "29", "30", "31", "32"] },
  bounds: { foot_length: inch("10", "10.3", "10.6", "10.9", "11.3", "11.6", "11.9", "12.2", "12.5") },
  points: true,
  scopes: [{ group: "footwear", variant: "Men Shoes", leaves: shoes("men") }],
  notes: ["Labels are the unheaded first column (US). The INCHES column is stored as foot length (converted at 2.54); the JP (CM) column is stored as an alias as printed, although it runs about 1 cm below the inch values."],
};

const WOMEN: OfficialTable = {
  ...base("womens-apparel", "Women's Apparel", "womens"),
  sizes: ["XS", "S", "M", "L", "XL"],
  bounds: {
    chest: inch("31-33", "33-35", "35-37", "37-39", "39-41"),
    waist: inch("23-25", "26-27", "27-29", "29-31", "31-33"),
    hip: inch("33-35", "35-37", "37-39", "39-41", "41-43"),
  },
  scopes: [
    { group: "tops", variant: "Women Tops", leaves: noBra("women") },
    { group: "bottoms", variant: "Women Bottoms", leaves: leafKeysFor("women", "bottom") },
    { group: "dresses", variant: "Women Full-body", leaves: leafKeysFor("women", "full-body") },
    { group: "outerwear", variant: "Women Outerwear", leaves: leafKeysFor("women", "outerwear") },
  ],
  notes: ["Printed without units; read as inches like every other apparel table in the drawer and converted at 2.54 cm per inch."],
};

const BOYS_BIG: OfficialTable = {
  ...base("boys-8-16-apparel", "Boys 8-16 Apparel", "boys"),
  sizes: ["9-10", "10-11", "11-12", "13-14", "14+"],
  bounds: {
    height: inch("52", "55.5", "59", "62", "64-69"),
    chest: inch("26.5", "28", "30", "31", "32.5-35.5"),
    waist: inch("24", "25", "26", "27", "28-30"),
  },
  points: true,
  applicability: { ageBand: { minMonths: 96, maxMonths: 203, label: "8-16 years" } },
  scopes: [
    { group: "tops", variant: "Boys 8-16 Tops", leaves: leafKeysFor("kids-boys", "top") },
    { group: "bottoms", variant: "Boys 8-16 Bottoms", leaves: leafKeysFor("kids-boys", "bottom") },
    { group: "outerwear", variant: "Boys 8-16 Outerwear", leaves: leafKeysFor("kids-boys", "outerwear") },
  ],
  notes: [INCHES + " Waist prints without units.", "The two '(SLIM)' columns (8-9 and 9-10) restart height at 52\", so they are listed as unmodelled.", "Elastic Waist Bottoms (S-XL) and Fixed Waist Bottoms rows are not stored."],
};

const BOYS_SNOW: OfficialTable = {
  ...base("boys-8-16-snow-outerwear", "Boys 8-16 Snow Outerwear", "boys"),
  sizes: ["XS (8)", "S (10)", "M (12)", "L (14)", "XL (14)"],
  bounds: {
    height: inch("52", "52.5", "60", "64.5", "69"),
    chest: inch("26.75", "28.5", "30", "32.75", "35.5"),
    waist: inch("23.25", "24.5", "26", "28.75", "31.5"),
    hip: inch("27.75", "29.5", "31", "33.75", "36.5"),
  },
  points: true,
  applicability: { productLine: "Snow" },
  scopes: [{ group: "outerwear", variant: "Boys 8-16 Outerwear (Snow)", leaves: leafKeysFor("kids-boys", "outerwear") }],
  notes: [INCHES, "Labels as printed (L and XL both print 14). Inseam not stored."],
};

const BOYS_SHOES: OfficialTable = {
  ...base("boys-8-16-footwear", "Boys 8-16 Footwear", "boys"),
  sizes: ["2", "3", "4", "5", "6"],
  bounds: { foot_length: inch("8.7", "9.1", "9.4", "9.7", "10") },
  points: true,
  scopes: [{ group: "footwear", variant: "Boys Shoes", leaves: shoes("kids-boys") }],
  notes: [INCHES + " LENGTH stored as foot length."],
};

const BOYS_SMALL: OfficialTable = {
  ...base("boys-2-7-apparel", "Boys 2-7 Apparel", "boys"),
  sizes: ["2", "3", "4", "4-5", "5", "6", "7-8"],
  aliases: { us: ["2T", "3T", "4T", "4", "5", "6", "7"] },
  bounds: {
    height: inch("35", "39", "41", "43", "46", "48", "52"),
    chest: inch("21", "21.5", "22", "23", "24", "25.5", "26"),
    waist: inch("19.25", "20", "20.75", "21.5", "22.75", "23.75", "24.75"),
  },
  points: true,
  applicability: { ageBand: { minMonths: 24, maxMonths: 95, label: "2-7 years" } },
  scopes: [
    { group: "tops", variant: "Boys 2-7 Tops", leaves: leafKeysFor("kids-boys", "top") },
    { group: "bottoms", variant: "Boys 2-7 Bottoms", leaves: leafKeysFor("kids-boys", "bottom") },
  ],
  notes: [INCHES, "The 'Bottoms Size' row (2T-7) is stored as the US alias."],
};

const BABY: OfficialTable = {
  ...base("baby-apparel", "Baby 6-24 Months Apparel", "kids"),
  sizes: ["6-12 MONTHS", "12-18 MONTHS", "18-24 MONTHS"],
  bounds: { height: inch("27-30.5", "31-33", "33.5-35.5"), chest: inch("19", "20", "21"), waist: inch("19", "20", "21") },
  points: true,
  applicability: { ageBand: { minMonths: 6, maxMonths: 24, label: "6-24 months" } },
  scopes: [
    { group: "tops", variant: "Baby Tops", leaves: leafKeysFor("kids-unisex", "top") },
    { group: "bottoms", variant: "Baby Bottoms", leaves: leafKeysFor("kids-unisex", "bottom") },
  ],
  notes: [INCHES, "Filed under the drawer's Baby gender filter with no boy/girl split; stored for kids-unisex."],
};

const um = (sourceTableId: string, sourceTitle: string, audience: Audience, sizingCategory: "tops" | "bottoms" | "dresses" | "outerwear", primary: string[], reason: string) => ({
  sourceTableId, sourceTitle, sourceUrl: SOURCE_URL, audience, sizingCategory, applicability: {}, decidingMeasurements: [], coversLeaves: [], expectedLabels: { primary }, verification: VERIFIED, state: "unsupported" as const, reason,
});

export const QUIKSILVER: BrandSeed = {
  brandKey: BRAND,
  brandName: "Quiksilver",
  charts: [MEN, WATERMAN, MEN_SNOW, MEN_SHOES, WOMEN, BOYS_BIG, BOYS_SNOW, BOYS_SHOES, BOYS_SMALL, BABY].flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [
      { departments: ["unisex"], reason: "The size guide is split into men, women, boys and baby; no unisex table." },
      { departments: ["kids-girls"], reason: "The size guide has no girls' table." },
    ],
    gaps: [
      { leaves: ["women:top:bra"], reason: "Persona does not carry lingerie." },
      { leaves: [...leafKeysFor("men", "full-body"), ...leafKeysFor("kids-boys", "full-body")], reason: "Only wetsuit tables exist for one-pieces; wetsuits are not a Persona leaf (listed as unmodelled)." },
      { leaves: [...shoes("women"), ...leafKeysFor("kids-unisex", "footwear")], reason: "The guide has men's and boys' footwear tables only." },
      { leaves: ["men:footwear:sock", "women:footwear:sock", "kids-boys:footwear:sock"], reason: "The size guide has no sock table." },
      { leaves: [...leafKeysFor("kids-unisex", "full-body"), ...leafKeysFor("kids-unisex", "outerwear")], reason: "Baby snowsuit tables only (listed as unmodelled); no baby full-body or outerwear body table usable." },
    ],
  },
  unmodelledTables: [
    um("mens-wetsuits", "Mens Wetsuits", "mens", "dresses", ["XS", "S", "ST", "MS", "M", "MT", "LS", "L", "LT", "XLS", "XL", "XLT", "XXL", "XXXL"], "Wetsuits are not a Persona leaf; heights in feet and fit variants (S/T) per size."),
    um("boys-wetsuits", "Boys 8-16 Wetsuits", "boys", "dresses", ["2", "4", "6", "8", "10", "12", "14", "16"], "Wetsuits are not a Persona leaf; chest prints 32-34\" for every size."),
    um("boys-8-16-slim", "Boys 8-16 Apparel (SLIM columns)", "boys", "tops", ["8-9 (SLIM)", "9-10 (SLIM)"], "Slim columns break the height order of the regular columns."),
    um("baby-snow-outerwear", "Baby 6-24 Months Snow Outerwear", "kids", "outerwear", ["6 MONTHS", "12 MONTHS", "18 MONTHS", "24 MONTHS"], "Snowsuits sized by month; labels differ from the baby apparel table and the snowsuit is a one-piece without a Persona leaf."),
    um("binkybro-snowsuits", "BinkyBro X Quik Snowsuits", "kids", "outerwear", ["2T", "4T", "6T", "8/S", "10/M"], "Height prints 36-59 cm for 2T-10/M, which cannot be a body height; not usable as printed."),
  ],
  sourcesChecked: [
    { url: SOURCE_URL, result: "Size Guide drawer: men's apparel, waterman, hats, helmets, footwear, belts, snow, wetsuits; boys 8-16 and 2-7; baby; BinkyBro snowsuits; women's apparel." },
    { url: "https://www.quiksilver.com/size-chart.html", result: "404; the guide lives only in the product drawer." },
  ],
};
