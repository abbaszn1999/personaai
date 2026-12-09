import { leafKeysFor } from "@/modules/store/mapping/persona-taxonomy";
import { tableCharts, type BrandSeed, type OfficialTable } from "../build";
import type { SeedBound } from "../types";

/**
 * Sunfere (womenswear), transcribed from the brand's own size chart page.
 *
 *   https://sunfere.com/pages/size-chart
 *
 * Captured in a real browser on 2026-12-04. The page states its values are body measurements, not
 * garment dimensions, and prints one "Centimetre Size Chart" (S-XXL) with UK/AU, US and EU sizes.
 */

const BRAND = "sunfere";
const SOURCE_URL = "https://sunfere.com/pages/size-chart";
const ranges = (...values: [number, number][]): SeedBound[] => values;

const CHART: OfficialTable = {
  brandKey: BRAND,
  sourceTableId: "centimetre-size-chart",
  title: "Centimetre Size Chart",
  url: SOURCE_URL,
  audience: "womens",
  verification: {
    verifiedAt: "2026-12-04",
    status: "verified",
    locale: "en-GB",
    evidenceLocator: "Size chart page, 'Centimetre Size Chart' (capture sha256 prefix 15f3eb92eaed9659)",
  },
  sizes: ["S", "M", "L", "XL", "XXL"],
  aliases: {
    uk: [["6", "8"], "10", ["12", "14"], "16", "18"],
    au: [["6", "8"], "10", ["12", "14"], "16", "18"],
    us: [["2", "4"], "6", ["8", "10"], "12", "14"],
    eu: [["34", "36"], "38", ["40", "42"], "44", "46"],
  },
  bounds: {
    chest: ranges([86, 90], [90, 94], [94, 100], [100, 106], [106, 112]),
    waist: ranges([66, 70], [70, 74], [74, 80], [80, 86], [86, 92]),
    hip: ranges([91, 95], [95, 99], [99, 105], [105, 111], [111, 117]),
  },
  scopes: [
    { group: "tops", variant: "Women Tops", leaves: leafKeysFor("women", "top").filter((leaf) => leaf !== "women:top:bra") },
    { group: "bottoms", variant: "Women Bottoms", leaves: leafKeysFor("women", "bottom") },
    { group: "dresses", variant: "Women Full-body", leaves: leafKeysFor("women", "full-body") },
    { group: "outerwear", variant: "Women Outerwear", leaves: leafKeysFor("women", "outerwear") },
  ],
  notes: ["S and L each cover two UK/US/EU sizes as printed (S = UK 6-8, L = UK 12-14); adjacent ranges share their end value as printed."],
};

export const SUNFERE: BrandSeed = {
  brandKey: BRAND,
  brandName: "Sunfere",
  charts: tableCharts(CHART),
  audit: {
    unsupportedDepartments: [
      { departments: ["men", "unisex"], reason: "Sunfere is a womenswear brand; the size chart covers women only." },
      { departments: ["kids-girls", "kids-boys", "kids-unisex"], reason: "No kids table is published." },
    ],
    gaps: [
      { leaves: ["women:top:bra"], reason: "No bra table is published, and Persona does not carry lingerie." },
      { leaves: leafKeysFor("women", "footwear"), reason: "No footwear table is published." },
    ],
  },
  unmodelledTables: [],
  sourcesChecked: [{ url: SOURCE_URL, result: "Centimetre and Inches body size charts (S-XXL); no plus, footwear or kids table." }],
};
