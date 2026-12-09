import { leafKeysFor } from "@/modules/store/mapping/persona-taxonomy";
import { tableCharts, type BrandSeed, type OfficialTable } from "../build";
import type { SeedBound } from "../types";

/**
 * Yumi (UK womenswear), transcribed from the brand's own size guide.
 *
 *   https://www.yumi.co.uk/pages/size-guide
 *
 * Captured in a real browser on 2026-12-04. The page states these are body measurements, not garment
 * measurements. Values are printed in inches only; they are stored in cm (x 2.54, one decimal).
 * The "Bottoms" tab prints exactly the waist and hip of the "UK Size Guide", so one chart serves all.
 */

const BRAND = "yumi";
const SOURCE_URL = "https://www.yumi.co.uk/pages/size-guide";
const VERIFIED = {
  verifiedAt: "2026-12-04",
  status: "verified" as const,
  locale: "en-GB",
  evidenceLocator: "Size Guide page tables (capture sha256 prefix 03f2249f00beaf05)",
};
const cm = (inches: number) => Math.round(inches * 2.54 * 10) / 10;
const pts = (...inches: number[]): SeedBound[] => inches.map((v) => [cm(v), cm(v)]);
const spans = (...pairs: [number, number][]): SeedBound[] => pairs.map(([a, b]) => [cm(a), cm(b)]);

const SCOPES = (suffix: string) => [
  { group: "tops" as const, variant: `Women Tops${suffix}`, leaves: leafKeysFor("women", "top").filter((leaf) => leaf !== "women:top:bra") },
  { group: "bottoms" as const, variant: `Women Bottoms${suffix}`, leaves: leafKeysFor("women", "bottom") },
  { group: "dresses" as const, variant: `Women Full-body${suffix}`, leaves: leafKeysFor("women", "full-body") },
  { group: "outerwear" as const, variant: `Women Outerwear${suffix}`, leaves: leafKeysFor("women", "outerwear") },
];

const UK = ["8", "10", "12", "14", "16", "18", "20", "22", "24", "26"];

const MAIN: OfficialTable = {
  brandKey: BRAND,
  sourceTableId: "uk-size-guide",
  title: "UK Size Guide",
  url: SOURCE_URL,
  audience: "womens",
  verification: VERIFIED,
  sizes: UK,
  aliases: {
    alpha: ["S", "S", "M", "M", "L", "L", "XL", "XL", "XXL", "XXXL"],
    eu: ["36", "38", "40", "42", "44", "46", "48", "50", "52", "54"],
    us: ["4", "6", "8", "10", "12", "14", "16", "18", "20", "22"],
    au: UK,
  },
  bounds: {
    chest: pts(32, 34, 36, 38.5, 41, 43.5, 45, 48, 50.5, 53.5),
    waist: pts(25, 27, 29, 31.5, 34, 36, 39.5, 42.5, 45.5, 48.5),
    hip: pts(35.5, 37.5, 39.5, 41.5, 44, 46.5, 49.5, 52.5, 56, 59),
  },
  points: true,
  scopes: SCOPES(""),
  notes: [
    "Printed in inches only (e.g. UK 8 = 32\" / 25\" / 35½\"); stored in cm at x 2.54, one decimal.",
    "Alpha is the table's own 'Size' column (S = UK 8 and 10, M = 12 and 14 ...), so S, M, L and XL each answer two rows. EU, US and AU/NZ come from the 'International Sizes' table.",
    "The 'Standard Sizes' table adds XS = UK 6 (bust 30½\", waist 23½\") with no hip; it has no row here.",
  ],
};

const COMBINED: OfficialTable = {
  brandKey: BRAND,
  sourceTableId: "combined-sizes",
  title: "Combined Sizes",
  url: SOURCE_URL,
  audience: "womens",
  verification: VERIFIED,
  sizes: ["S/M", "M/L", "L/XL", "XL/XXL"],
  bounds: {
    chest: spans([32, 36], [36, 41], [41, 45], [45, 50.5]),
    waist: spans([25, 29], [29, 34], [34, 39.5], [39.5, 45.5]),
  },
  scopes: SCOPES(" (Combined Sizes)"),
  notes: [
    "Inches stored in cm (x 2.54). The combined sizes print UK 8-12, 12-16, 16-20 and 20-24 spans, which overlap the single sizes, so they are not stored as aliases. No hip is printed.",
  ],
};

export const YUMI: BrandSeed = {
  brandKey: BRAND,
  brandName: "Yumi",
  charts: [MAIN, COMBINED].flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [
      { departments: ["men", "unisex"], reason: "Yumi is a womenswear brand; the size guide covers women only." },
      { departments: ["kids-girls", "kids-boys", "kids-unisex"], reason: "No kids table is published." },
    ],
    gaps: [
      { leaves: ["women:top:bra"], reason: "No bra table is published, and Persona does not carry lingerie." },
      { leaves: leafKeysFor("women", "footwear"), reason: "No footwear table is published." },
    ],
  },
  unmodelledTables: [],
  sourcesChecked: [{ url: SOURCE_URL, result: "UK Size Guide (8-26), Standard Sizes (XS-XXL), Combined Sizes, Bottoms (= UK guide waist/hip), International Sizes." }],
};
