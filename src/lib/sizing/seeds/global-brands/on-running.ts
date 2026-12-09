import { leafKeysFor, type PersonaDepartmentId } from "@/modules/store/mapping/persona-taxonomy";
import { tableCharts, type BrandSeed, type OfficialTable } from "../build";
import type { SeedBound } from "../types";

/**
 * On (running shoes and apparel), transcribed from the size guide drawer on the brand's own product pages.
 *
 *   https://www.on.com/en-gb/products/climate-zip-hoodie-m-1mg3069/mens/mistletoe-apparel-1MG30694991
 *   https://www.on.com/en-gb/products/focus-tech-hoodie-w-1wf3036/womens/mistletoe-apparel-1WF30364991
 *   https://www.on.com/en-us/products/cloudtilt-m-3me1010/mens/black-ivory-shoes-3ME10101430
 *
 * Captured in a real browser on 2026-12-05. "Size Guide - Mens Apparel" and "Size Guide - Womens
 * Apparel" are headed "Your body measurements in inches" (a centimetres toggle exists); XS prints one
 * value and S-XXL print ranges. "Size Guide - Mens Shoes" is a US/BR/MX/EU/JP/UK conversion with no foot
 * length. on.com/size-guide is a 404.
 */

const BRAND = "on_running";
const VERIFIED = {
  verifiedAt: "2026-12-05",
  status: "verified" as const,
  locale: "en-GB",
  evidenceLocator: "product page Size Guide drawers (capture sha256 prefix fd13818d79bd3dfc)",
};
const P = "https://www.on.com/en-gb/products/";
/** "35.4" for XS means up to that value; "35.8 — 37.8" is a range. Inches -> cm. */
const inch = (...cells: string[]): SeedBound[] =>
  cells.map((cell, i) => {
    const parts = cell.split("—").map((v) => Math.round(Number(v.trim()) * 254) / 100);
    if (i === 0 && parts.length === 1) return [null, parts[0]] as const;
    return [parts[0], parts[1] ?? parts[0]] as [number, number];
  });
const apparel = (dept: PersonaDepartmentId, name: string) => [
  { group: "tops" as const, variant: `${name} Apparel Tops`, leaves: leafKeysFor(dept, "top").filter((leaf) => !leaf.endsWith(":bra")) },
  { group: "bottoms" as const, variant: `${name} Apparel Bottoms`, leaves: leafKeysFor(dept, "bottom") },
  { group: "outerwear" as const, variant: `${name} Apparel Outerwear`, leaves: leafKeysFor(dept, "outerwear") },
];
const NOTE = "Printed as body measurements in inches; converted at 2.54 cm per inch. XS prints a single value, read as the upper limit (S starts just above it).";

const MEN: OfficialTable = {
  brandKey: BRAND,
  sourceTableId: "mens-apparel",
  title: "Size Guide - Mens Apparel",
  url: P + "climate-zip-hoodie-m-1mg3069/mens/mistletoe-apparel-1MG30694991",
  audience: "mens",
  verification: VERIFIED,
  sizes: ["XS", "S", "M", "L", "XL", "XXL"],
  bounds: {
    chest: inch("35.4", "35.8 — 37.8", "38.2 — 40.2", "40.6 — 42.5", "42.9 — 46.1", "46.5 — 49.6"),
    waist: inch("29.5", "29.9 — 32.3", "32.7 — 35", "35.4 — 37.8", "38.2 — 41.3", "41.7 — 44.9"),
    hip: inch("35", "35.4 — 37.4", "37.8 — 39.8", "40.2 — 42.1", "42.5 — 44.5", "44.9 — 46.9"),
  },
  scopes: apparel("men", "Men"),
  notes: [NOTE],
};

const WOMEN: OfficialTable = {
  brandKey: BRAND,
  sourceTableId: "womens-apparel",
  title: "Size Guide - Womens Apparel",
  url: P + "focus-tech-hoodie-w-1wf3036/womens/mistletoe-apparel-1WF30364991",
  audience: "womens",
  verification: VERIFIED,
  sizes: ["XS", "S", "M", "L", "XL", "XXL"],
  bounds: {
    chest: inch("32.3", "32.7 — 34.6", "35 — 37", "37.4 — 39.4", "39.8 — 42.9", "43.4 — 46.5"),
    waist: inch("26.4", "26.8 — 28.7", "29.1 — 31.1", "31.5 — 33.5", "33.9 — 37.4", "37.8 — 41.3"),
    hip: inch("35.4", "35.8 — 37.8", "38.2 — 40.2", "40.6 — 42.5", "42.9 — 45.3", "45.7 — 48"),
  },
  scopes: apparel("women", "Women"),
  notes: [NOTE, "Bust stored as chest. Bottoms pages (e.g. Studio Tights) print the same waist and hip rows plus a one-value thigh row, which is not stored."],
};

const DEPTS: PersonaDepartmentId[] = ["women", "men"];

export const ON_RUNNING: BrandSeed = {
  brandKey: BRAND,
  brandName: "On",
  charts: [MEN, WOMEN].flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [{ departments: ["unisex", "kids-girls", "kids-boys", "kids-unisex"], reason: "Body tables are printed for men's and women's apparel only; kids' shoes use a size conversion." }],
    gaps: [
      { leaves: ["women:top:bra"], reason: "Persona does not carry lingerie." },
      { leaves: DEPTS.flatMap((dept) => leafKeysFor(dept, "full-body")), reason: "No full-body table is printed." },
      { leaves: DEPTS.flatMap((dept) => leafKeysFor(dept, "footwear")), reason: "The shoe size guide is a US/BR/MX/EU/JP/UK conversion with no foot length." },
    ],
  },
  unmodelledTables: [
    {
      sourceTableId: "mens-shoes",
      sourceTitle: "Size Guide - Mens Shoes",
      sourceUrl: "https://www.on.com/en-us/products/cloudtilt-m-3me1010/mens/black-ivory-shoes-3ME10101430",
      audience: "mens",
      sizingCategory: "footwear",
      applicability: {},
      decidingMeasurements: [],
      coversLeaves: [],
      expectedLabels: { primary: ["7", "7.5", "8", "8.5", "9", "9.5", "10", "10.5", "11", "11.5", "12", "12.5", "13", "13.5", "14", "15"] },
      verification: VERIFIED,
      state: "unsupported",
      reason: "US/BR/MX/EU/JP/UK conversion only; JP is a size label, not a printed foot length.",
    },
  ],
  sourcesChecked: [
    { url: P + "climate-zip-hoodie-m-1mg3069/mens/mistletoe-apparel-1MG30694991", result: "Size Guide - Mens Apparel: chest, waist, hip XS-XXL (inches)." },
    { url: P + "focus-tech-hoodie-w-1wf3036/womens/mistletoe-apparel-1WF30364991", result: "Size Guide - Womens Apparel: bust, waist, hip XS-XXL (inches)." },
    { url: "https://www.on.com/en-us/size-guide", result: "404." },
  ],
};
