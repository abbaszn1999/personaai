import { leafKeysFor } from "@/modules/store/mapping/persona-taxonomy";
import { tableCharts, type BrandSeed, type OfficialTable } from "../build";
import { exact } from "../types";

/**
 * Goddiva (womenswear, including Goddiva Plus / Curve), transcribed from the brand's own size page.
 *
 *   https://goddiva.co.uk/pages/sizeguide-washcare
 *
 * Captured in a real browser on 2026-12-04. The "Clothing" table (cm tab) runs UK 6-28 with EU and
 * USA sizes and one bust/waist/hip value per size. The "Plus Size" table repeats the UK 16-28 rows
 * exactly, so the one chart serves both ranges.
 */

const BRAND = "goddiva";
const SOURCE_URL = "https://goddiva.co.uk/pages/sizeguide-washcare";
const VERIFIED = {
  verifiedAt: "2026-12-04",
  status: "verified" as const,
  locale: "en-GB",
  evidenceLocator: "Size Guide & Wash Care page, 'Clothing' table, cm tab (capture sha256 prefix 0794dfa25c3a6fc3)",
};

const CHART: OfficialTable = {
  brandKey: BRAND,
  sourceTableId: "clothing",
  title: "Clothing",
  url: SOURCE_URL,
  audience: "womens",
  verification: VERIFIED,
  sizes: ["6", "8", "10", "12", "14", "16", "18", "20", "22", "24", "26", "28"],
  aliases: {
    eu: ["34", "36", "38", "40", "42", "44", "46", "48", "50", "52", "54", "56"],
    us: ["2", "4", "6", "8", "10", "12", "14", "16", "18", "20", "22", "24"],
  },
  bounds: {
    chest: exact([80, 84, 89, 94, 99, 105, 111, 118, 125, 132, 139, 146]),
    waist: exact([63, 67, 72, 77, 82, 88, 94, 101, 108, 115, 122, 129]),
    hip: exact([90, 94, 99, 104, 109, 115, 121, 128, 135, 142, 149, 156]),
  },
  points: true,
  scopes: [
    { group: "tops", variant: "Women Tops", leaves: leafKeysFor("women", "top").filter((leaf) => leaf !== "women:top:bra") },
    { group: "bottoms", variant: "Women Bottoms", leaves: leafKeysFor("women", "bottom") },
    { group: "dresses", variant: "Women Full-body", leaves: leafKeysFor("women", "full-body") },
    { group: "outerwear", variant: "Women Outerwear", leaves: leafKeysFor("women", "outerwear") },
  ],
  notes: [
    "Sizes are UK. The 'Plus Size' table prints the same UK 16-28 rows with identical values, so Goddiva Plus is served by this chart.",
    "The 'International Size Reference' gives XS = UK 4, S = 6, M = 10, L = 14, XL = 18, XXL = 22 only (no letter for 8, 12, 16 ...), so no alpha alias is stored. Its AU column equals UK but stops at 24.",
  ],
};

export const GODDIVA: BrandSeed = {
  brandKey: BRAND,
  brandName: "Goddiva",
  charts: tableCharts(CHART),
  audit: {
    unsupportedDepartments: [
      { departments: ["men", "unisex"], reason: "Goddiva is a womenswear brand; the guide covers women only." },
      { departments: ["kids-girls", "kids-boys", "kids-unisex"], reason: "Goddiva sells no kidswear; no kids table is published." },
    ],
    gaps: [
      { leaves: ["women:top:bra"], reason: "No bra table is published, and Persona does not carry lingerie." },
      { leaves: leafKeysFor("women", "footwear"), reason: "'SHOES' is a UK 3-8 / EU / USA conversion with no foot length." },
    ],
  },
  unmodelledTables: [
    {
      sourceTableId: "shoes",
      sourceTitle: "SHOES",
      sourceUrl: SOURCE_URL,
      audience: "womens",
      sizingCategory: "footwear",
      applicability: {},
      decidingMeasurements: [],
      coversLeaves: [],
      expectedLabels: { primary: ["3", "4", "5", "6", "7", "8"] },
      verification: VERIFIED,
      state: "unsupported",
      reason: "UK 3-8 / EU 35.5-41 / USA 5.5-10.5 conversion only; no foot length.",
    },
  ],
  sourcesChecked: [{ url: SOURCE_URL, result: "Clothing UK 6-28 (cm/inches), International Size Reference, Plus Size (UK 16-28, same values), Shoes conversion, wash care." }],
};
