import { leafKeysFor } from "@/modules/store/mapping/persona-taxonomy";
import { tableCharts, type BrandSeed, type OfficialTable } from "../build";
import type { SeedBound } from "../types";

/**
 * Bella Barnett (womenswear), transcribed from the brand's own size guide page.
 *
 *   https://www.bellabarnett.com/pages/size-guide
 *
 * Captured in a real browser on 2026-12-04. One "To Fit" body table (XS-6XL, bust/waist/hips in cm
 * and inches), shown in US, UK, EU and AUS tabs that differ only in the size column.
 */

const BRAND = "bella_barnett";
const SOURCE_URL = "https://www.bellabarnett.com/pages/size-guide";
const ranges = (...values: [number, number][]): SeedBound[] => values;
const UK: (string | string[])[] = ["4", ["6", "8"], ["10", "12"], ["14", "16"], ["18", "20"], ["20W", "22W"], "24W", "26W", "28W", "30W"];

const CHART: OfficialTable = {
  brandKey: BRAND,
  sourceTableId: "size-guide-to-fit",
  title: "Size Guide (To Fit)",
  url: SOURCE_URL,
  audience: "womens",
  verification: {
    verifiedAt: "2026-12-04",
    status: "verified",
    locale: "en-GB",
    evidenceLocator: "Size Guide page, US/UK/EU/AUS tabs (capture sha256 prefix 12454e55d231d61f)",
  },
  sizes: ["XS", "S", "M", "L", "XL", "2XL", "3XL", "4XL", "5XL", "6XL"],
  aliases: {
    us: ["0", ["2", "4"], ["6", "8"], ["10", "12"], ["14", "16"], ["16W", "18W"], "20W", "22W", "24W", "26W"],
    uk: UK,
    eu: ["32", ["34", "36"], ["38", "40"], ["42", "44"], ["46", "48"], ["48W", "50W"], "52W", "54W", "56W", "58W"],
    au: UK,
  },
  bounds: {
    chest: ranges([80, 84], [85, 89], [90, 94], [95, 99], [100, 108], [109, 117], [118, 124], [125, 131], [132, 138], [139, 145]),
    waist: ranges([60, 64], [65, 69], [70, 74], [75, 79], [80, 90], [91, 100], [101, 107], [108, 114], [115, 121], [122, 128]),
    hip: ranges([86, 90], [91, 95], [96, 100], [101, 106], [107, 117], [118, 128], [129, 135], [136, 142.5], [143, 149], [150, 156]),
  },
  scopes: [
    { group: "tops", variant: "Women Tops", leaves: leafKeysFor("women", "top").filter((leaf) => leaf !== "women:top:bra") },
    { group: "bottoms", variant: "Women Bottoms", leaves: leafKeysFor("women", "bottom") },
    { group: "dresses", variant: "Women Full-body", leaves: leafKeysFor("women", "full-body") },
    { group: "outerwear", variant: "Women Outerwear", leaves: leafKeysFor("women", "outerwear") },
  ],
  notes: [
    "One body table; the US, UK, EU and AUS tabs change only the size column. Pairs such as UK 6-8 are stored as both labels; the 'W' sizes (2XL up) are stored as printed (16W, 20W ...).",
  ],
};

export const BELLA_BARNETT: BrandSeed = {
  brandKey: BRAND,
  brandName: "Bella Barnett",
  charts: tableCharts(CHART),
  audit: {
    unsupportedDepartments: [
      { departments: ["men", "unisex"], reason: "Bella Barnett is a womenswear brand; the size guide covers women only." },
      { departments: ["kids-girls", "kids-boys", "kids-unisex"], reason: "Bella Barnett sells no kidswear; no kids table is published." },
    ],
    gaps: [
      { leaves: ["women:top:bra"], reason: "No bra table is published, and Persona does not carry lingerie." },
      { leaves: leafKeysFor("women", "footwear"), reason: "No footwear table is published." },
    ],
  },
  unmodelledTables: [],
  sourcesChecked: [{ url: SOURCE_URL, result: "One To Fit table XS-6XL with US, UK, EU and AUS size tabs." }],
};
