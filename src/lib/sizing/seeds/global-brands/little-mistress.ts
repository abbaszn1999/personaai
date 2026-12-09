import { leafKeysFor } from "@/modules/store/mapping/persona-taxonomy";
import { tableCharts, type BrandSeed, type OfficialTable } from "../build";
import { exact } from "../types";

/**
 * Little Mistress (women's occasionwear), transcribed from the brand's own Size & Fit Guide.
 *
 *   https://www.little-mistress.com/pages/size-guide
 *
 * Captured in a real browser on 2026-12-04. One body-measurement table, printed in centimetres and
 * in inches; the centimetre table is stored.
 */

const BRAND = "little_mistress";
const SOURCE_URL = "https://www.little-mistress.com/pages/size-guide";
const VERIFIED = {
  verifiedAt: "2026-12-04",
  status: "verified" as const,
  locale: "en-GB",
  evidenceLocator: "Size & Fit Guide, 'Little Mistress body measurements — cm' (capture sha256 prefix e0655cbd44d9576d)",
};

const BODY: OfficialTable = {
  brandKey: BRAND,
  sourceTableId: "body-measurements-cm",
  title: "Little Mistress body measurements",
  url: SOURCE_URL,
  audience: "womens",
  verification: VERIFIED,
  sizes: ["6", "8", "10", "12", "14", "16", "18"],
  aliases: { alpha: ["XXS", "XS", "S", "M", "L", "XL", "XXL"] },
  bounds: {
    chest: exact([81, 86, 91, 96, 101, 106, 113.5]),
    waist: exact([60, 65, 70, 75, 80, 85, 92.5]),
    hip: exact([88, 93, 98, 103, 108, 113, 120.5]),
  },
  points: true,
  scopes: [
    { group: "tops", variant: "Women Tops", leaves: leafKeysFor("women", "top").filter((leaf) => !/:(bra|swim-top)$/.test(leaf)) },
    { group: "bottoms", variant: "Women Bottoms", leaves: leafKeysFor("women", "bottom").filter((leaf) => !leaf.endsWith(":swim-bottom")) },
    { group: "dresses", variant: "Women Full-body", leaves: leafKeysFor("women", "full-body").filter((leaf) => !leaf.endsWith(":swimsuit")) },
    { group: "outerwear", variant: "Women Outerwear", leaves: leafKeysFor("women", "outerwear") },
  ],
  notes: [
    "Sizes are UK; the guide prints each row as 'UK size ‖ alpha' (6 ‖ XXS ... 18 ‖ XXL). Bust stored as chest.",
    "The guide states these are body measurements, not garment measurements.",
  ],
};

export const LITTLE_MISTRESS: BrandSeed = {
  brandKey: BRAND,
  brandName: "Little Mistress",
  charts: [BODY].flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [
      { departments: ["men", "unisex"], reason: "Little Mistress is a womenswear brand; the guide covers women only." },
      { departments: ["kids-girls", "kids-boys", "kids-unisex"], reason: "Little Mistress sells no kidswear; no kids table is published." },
    ],
    gaps: [
      { leaves: ["women:top:bra"], reason: "No bra table is published, and Persona does not carry lingerie." },
      { leaves: ["women:top:swim-top", "women:bottom:swim-bottom", "women:full-body:swimsuit"], reason: "Little Mistress sells no swimwear; no swim table is published." },
      { leaves: leafKeysFor("women", "footwear"), reason: "Little Mistress sells no footwear; no shoe or sock table is published." },
    ],
  },
  unmodelledTables: [],
  sourcesChecked: [{ url: SOURCE_URL, result: "Body measurement table UK 6-18 / XXS-XXL, in cm and inches." }],
};
