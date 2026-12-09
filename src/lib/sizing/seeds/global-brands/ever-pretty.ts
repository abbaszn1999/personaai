import { leafKeysFor } from "@/modules/store/mapping/persona-taxonomy";
import { tableCharts, type BrandSeed, type OfficialTable } from "../build";
import { exact } from "../types";

/**
 * Ever-Pretty (womenswear, including EP Curve plus sizes), transcribed from the brand's own product
 * size charts.
 *
 *   https://www.ever-pretty.com/products/a-line-pleated-chiffon-tie-waist-bridesmaid-dress-ee0164a
 *   https://www.ever-pretty.com/products/glitter-v-neck-high-slit-sequin-shoulder-strap-evening-dress-ee01888
 *
 * Captured in a real browser on 2026-12-04. The site has no standalone guide; every product's
 * "Size Chart" opens "Find Your Size" ("Use your body measurements to determine your recommended
 * size") with US SIZE, BUST, WAIST, HIP and a per-product garment length. Bust, waist and hip were the
 * same on all seven products checked (regular and plus), so they are the brand's body chart; the
 * hollow-to-hem and sleeve columns change per product and are not stored. CM tab stored.
 */

const BRAND = "ever_pretty";
const SOURCE_URL = "https://www.ever-pretty.com/products/a-line-pleated-chiffon-tie-waist-bridesmaid-dress-ee0164a";

const CHART: OfficialTable = {
  brandKey: BRAND,
  sourceTableId: "find-your-size",
  title: "Find Your Size (body measurements)",
  url: SOURCE_URL,
  audience: "womens",
  verification: {
    verifiedAt: "2026-12-04",
    status: "verified",
    locale: "en-US",
    evidenceLocator:
      "Product 'Size Chart' > SIZE & FIT > CM, EE0164A (US 4-28, capture sha256 prefix b2e93f40a8cd6aae) and EE01888 (US 2, capture 9753874aca978dc6)",
  },
  sizes: ["2", "4", "6", "8", "10", "12", "14", "16", "18", "20", "22", "24", "26", "28"],
  bounds: {
    chest: exact([83.8, 86.4, 88.9, 91.4, 95.3, 99.1, 104.1, 109.2, 115.6, 121.9, 127, 134.6, 142.2, 149.9]),
    waist: exact([67.3, 69.9, 72.4, 74.9, 78.7, 82.6, 88.9, 94, 101.6, 106.7, 114.3, 121.9, 129.5, 138.4]),
    hip: exact([92.7, 95.3, 97.8, 100.3, 104.1, 108, 113, 119.4, 124.5, 129.5, 135.9, 143.5, 151.1, 158.8]),
  },
  points: true,
  scopes: [
    { group: "dresses", variant: "Women Dresses", leaves: leafKeysFor("women", "full-body") },
    { group: "tops", variant: "Women Tops", leaves: leafKeysFor("women", "top").filter((leaf) => leaf !== "women:top:bra") },
    { group: "bottoms", variant: "Women Bottoms", leaves: leafKeysFor("women", "bottom") },
    { group: "outerwear", variant: "Women Outerwear", leaves: leafKeysFor("women", "outerwear") },
  ],
  notes: [
    "Sizes are US. Each product prints only the sizes it is sold in (US 2-26, 4-28 or 16-26 for EP Curve); the body values agree wherever they overlap and are joined here.",
    "Products checked: EE0164A, EE01888, EG01756, EE02559 (plus), EE02901 (plus), ES02706 (plus), plus the CM tab of EE0164A and EE01888.",
  ],
};

export const EVER_PRETTY: BrandSeed = {
  brandKey: BRAND,
  brandName: "Ever-Pretty",
  charts: tableCharts(CHART),
  audit: {
    unsupportedDepartments: [
      { departments: ["men", "unisex"], reason: "Ever-Pretty is a womenswear brand; its charts cover women only." },
      { departments: ["kids-girls", "kids-boys", "kids-unisex"], reason: "Ever-Pretty publishes no kids chart." },
    ],
    gaps: [
      { leaves: ["women:top:bra"], reason: "No bra table is published, and Persona does not carry lingerie." },
      { leaves: leafKeysFor("women", "footwear"), reason: "No footwear chart is published." },
    ],
  },
  unmodelledTables: [],
  sourcesChecked: [
    { url: "https://www.ever-pretty.com/pages/size-chart", result: "404; no standalone size guide page." },
    { url: SOURCE_URL, result: "Product size chart: body (US 4-28) and actual dress measurements, IN/CM." },
    { url: "https://www.ever-pretty.com/products/plus-size-gathered-chiffon-bridesmaid-dress-es02706", result: "EP Curve product: same body values for US 16-26." },
  ],
};
