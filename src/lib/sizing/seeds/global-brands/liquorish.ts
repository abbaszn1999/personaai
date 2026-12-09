import { leafKeysFor } from "@/modules/store/mapping/persona-taxonomy";
import { tableCharts, type BrandSeed, type OfficialTable } from "../build";
import { exact } from "../types";

/**
 * Liquorish (womenswear), transcribed from the brand's own size guide.
 *
 *   https://liquorishonline.com/pages/size-guide
 *
 * Captured in a real browser on 2026-12-04. The page prints an alpha conversion (XS-XXL = UK 6-16),
 * a UK conversion (UK 6-28 to EU/IT/US) and a body table (UK 4-24, bust/waist/hips in CM and inches),
 * "for reference only". Body values come from the body table; the CM columns are stored.
 */

const BRAND = "liquorish";
const SOURCE_URL = "https://liquorishonline.com/pages/size-guide";
const VERIFIED = {
  verifiedAt: "2026-12-04",
  status: "verified" as const,
  locale: "en-GB",
  evidenceLocator: "Size Guide page tables (capture sha256 prefix 8726886adf9dda9e)",
};

const SCOPES = (suffix: string) => [
  { group: "tops" as const, variant: `Women Tops${suffix}`, leaves: leafKeysFor("women", "top").filter((leaf) => leaf !== "women:top:bra") },
  { group: "bottoms" as const, variant: `Women Bottoms${suffix}`, leaves: leafKeysFor("women", "bottom") },
  { group: "dresses" as const, variant: `Women Full-body${suffix}`, leaves: leafKeysFor("women", "full-body") },
  { group: "outerwear" as const, variant: `Women Outerwear${suffix}`, leaves: leafKeysFor("women", "outerwear") },
];

const BUST = [76, 78.5, 81, 86, 91, 96, 101, 108.5, 113.5, 118.5, 123.5];
const WAIST = [58, 60.5, 63, 68, 73, 78, 83, 90.5, 95.5, 100.5, 105.5];
const HIP = [83.5, 86, 88.5, 93.5, 98.5, 103.5, 108.5, 116, 121, 126, 131];

const UK_CHART: OfficialTable = {
  brandKey: BRAND,
  sourceTableId: "uk-body",
  title: "UK Size Guide (body)",
  url: SOURCE_URL,
  audience: "womens",
  verification: VERIFIED,
  sizes: ["4", "6", "8", "10", "12", "14", "16", "18", "20", "22", "24"],
  bounds: { chest: exact(BUST), waist: exact(WAIST), hip: exact(HIP) },
  points: true,
  scopes: SCOPES(""),
  notes: [
    "Sizes are UK. The EU/IT/US conversion starts at UK 6 (no UK 4), so it is not stored here; EU and IT are stored on the alpha chart, whose rows it covers.",
  ],
};

const ALPHA_CHART: OfficialTable = {
  brandKey: BRAND,
  sourceTableId: "alpha-body",
  title: "UK Size Guide (XS-XXL)",
  url: SOURCE_URL,
  audience: "womens",
  verification: VERIFIED,
  sizes: ["XS", "S", "M", "L", "XL", "XXL"],
  aliases: {
    eu: ["34", "36", "38", "40", "42", "44"],
    it: ["38", "40", "42", "44", "46", "48"],
  },
  bounds: { chest: exact(BUST.slice(1, 7)), waist: exact(WAIST.slice(1, 7)), hip: exact(HIP.slice(1, 7)) },
  points: true,
  scopes: SCOPES(" (Alpha)"),
  notes: [
    "The alpha table maps XS-XXL to UK 6-16 one to one; body values are those UK rows of the body table.",
    "US (2-12) is not stored: those numbers are also UK sizes on the UK chart, and a product labelled 4-12 would then match both charts.",
  ],
};

export const LIQUORISH: BrandSeed = {
  brandKey: BRAND,
  brandName: "Liquorish",
  charts: [UK_CHART, ALPHA_CHART].flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [
      { departments: ["men", "unisex"], reason: "Liquorish is a womenswear brand; the guide covers women only." },
      { departments: ["kids-girls", "kids-boys", "kids-unisex"], reason: "No kids table is published." },
    ],
    gaps: [
      { leaves: ["women:top:bra"], reason: "No bra table is published, and Persona does not carry lingerie." },
      { leaves: leafKeysFor("women", "footwear"), reason: "No footwear table is published." },
    ],
  },
  unmodelledTables: [],
  sourcesChecked: [{ url: SOURCE_URL, result: "Alpha conversion (XS-XXL), UK conversion (6-28 to EU/IT/US), body table UK 4-24 (CM and inches)." }],
};
