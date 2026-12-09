import { leafKeysFor } from "@/modules/store/mapping/persona-taxonomy";
import { tableCharts, type BrandSeed, type OfficialTable } from "../build";
import { exact } from "../types";

/**
 * Lace & Beads (UK occasionwear), transcribed from the brand's own size chart.
 *
 *   https://www.laceandbeads.co.uk/pages/size-chart
 *
 * Captured on 2026-12-04. The page body (Shopify page JSON, updated 2026-03-13) is one image,
 * "CORE.png" (sha256 prefix e1adc3cfad2f558b): UK 6-30 with LENGTH, BUST, WAIST and HIP in CM and
 * inches. The CM columns are stored. (laceandbeads.com is a parked domain; the brand trades on .co.uk.)
 */

const BRAND = "lace_beads";
const SOURCE_URL = "https://www.laceandbeads.co.uk/pages/size-chart";

const CHART: OfficialTable = {
  brandKey: BRAND,
  sourceTableId: "size-chart",
  title: "Size Chart",
  url: SOURCE_URL,
  audience: "womens",
  verification: {
    verifiedAt: "2026-12-04",
    status: "verified",
    locale: "en-GB",
    evidenceLocator: "Size Chart page image CORE.png (sha256 prefix e1adc3cfad2f558b); page capture e3fc574f41b4c0cc",
  },
  sizes: ["6", "8", "10", "12", "14", "16", "18", "20", "22", "24", "26", "28", "30"],
  bounds: {
    chest: exact([80, 85, 90, 95, 100, 106, 112, 118, 124, 130, 138, 146, 154]),
    waist: exact([61, 66, 71, 76, 81, 87, 93, 99, 105, 111, 119, 125, 131]),
    hip: exact([87, 92, 97, 102, 107, 118, 119, 125, 131, 137, 145, 153, 161]),
  },
  points: true,
  scopes: [
    { group: "dresses", variant: "Women Full-body", leaves: leafKeysFor("women", "full-body") },
    { group: "tops", variant: "Women Tops", leaves: leafKeysFor("women", "top").filter((leaf) => leaf !== "women:top:bra") },
    { group: "bottoms", variant: "Women Bottoms", leaves: leafKeysFor("women", "bottom") },
    { group: "outerwear", variant: "Women Outerwear", leaves: leafKeysFor("women", "outerwear") },
  ],
  notes: [
    "Sizes are UK (products are labelled UK6, UK8 ...). CM values as printed.",
    "Hip jumps from 107 (UK 14) to 118 (UK 16) and then 119 (UK 18); the inch columns agree (42.3, 46.5, 47), so the values are stored as printed.",
    "LENGTH (151-163 cm) is a garment length and is not stored. The chart says it 'can vary slightly depending on each individual garment'.",
  ],
};

export const LACE_BEADS: BrandSeed = {
  brandKey: BRAND,
  brandName: "Lace & Beads",
  charts: tableCharts(CHART),
  audit: {
    unsupportedDepartments: [
      { departments: ["men", "unisex"], reason: "Lace & Beads is a womenswear brand; the size chart covers women only." },
      { departments: ["kids-girls", "kids-boys", "kids-unisex"], reason: "No kids table is published." },
    ],
    gaps: [
      { leaves: ["women:top:bra"], reason: "No bra table is published, and Persona does not carry lingerie." },
      { leaves: leafKeysFor("women", "footwear"), reason: "No footwear table is published." },
    ],
  },
  unmodelledTables: [],
  sourcesChecked: [
    { url: "https://www.laceandbeads.com", result: "Parked domain (GoDaddy for-sale page)." },
    { url: SOURCE_URL, result: "One image chart: UK 6-30, length/bust/waist/hip, CM and inches." },
    { url: "https://www.laceandbeads.co.uk/products/katrina-embellished-top-in-black", result: "Product page links the same Size Guide page; no per-product table." },
  ],
};
