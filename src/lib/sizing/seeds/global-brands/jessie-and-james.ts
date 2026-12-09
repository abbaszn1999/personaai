import { leafKeysFor } from "@/modules/store/mapping/persona-taxonomy";
import { tableCharts, type BrandSeed, type OfficialTable } from "../build";
import { exact } from "../types";

/**
 * Jessie and James London (girls' designer dresses and separates), transcribed from the brand's own
 * size chart page.
 *
 *   https://www.jessieandjames.co.uk/pages/size-chart
 *
 * Captured in a real browser on 2026-12-05. One table of average child body measurements by age.
 */

const BRAND = "jessie_and_james";
const SOURCE_URL = "https://www.jessieandjames.co.uk/pages/size-chart";
const VERIFIED = {
  verifiedAt: "2026-12-05",
  status: "verified" as const,
  locale: "en-GB",
  evidenceLocator: "Size Chart page table (capture sha256 prefix a8cf8c1f5067c47c)",
};

const GIRLS: OfficialTable = {
  brandKey: BRAND,
  sourceTableId: "size-chart",
  title: "Size Chart",
  url: SOURCE_URL,
  audience: "girls",
  verification: VERIFIED,
  sizes: ["3 Years", "4 Years", "5 Years", "6 Years", "7 Years", "8 Years", "10 Years", "12 Years", "14 Years"],
  aliases: { age: ["3", "4", "5", "6", "7", "8", "10", "12", "14"] },
  bounds: {
    height: exact([98, 104, 110, 116, 122, 128, 140, 152, 160]),
    chest: exact([53, 56, 58, 60, 62, 65, 71, 77, 85]),
    waist: exact([53, 54, 55, 56, 57, 59, 62, 64, 66]),
    hip: exact([54, 58, 60, 63, 66, 69, 76, 83, 90]),
  },
  points: true,
  scopes: [
    { group: "tops", variant: "Girls Tops", leaves: leafKeysFor("kids-girls", "top").filter((leaf) => !leaf.endsWith(":bra")) },
    { group: "bottoms", variant: "Girls Bottoms", leaves: leafKeysFor("kids-girls", "bottom") },
    { group: "dresses", variant: "Girls Full-body", leaves: leafKeysFor("kids-girls", "full-body") },
    { group: "outerwear", variant: "Girls Outerwear", leaves: leafKeysFor("kids-girls", "outerwear") },
  ],
  notes: ["The page notes the chart 'only references the average child sizes we base our sizes on'. One value per age; stored as points."],
};

export const JESSIE_AND_JAMES: BrandSeed = {
  brandKey: BRAND,
  brandName: "Jessie And James",
  charts: [GIRLS].flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [
      { departments: ["women", "men", "unisex", "kids-boys", "kids-unisex"], reason: "Jessie and James designs girls' dresses and separates only; the chart is a girls' age chart." },
    ],
    gaps: [
      { leaves: ["kids-girls:top:bra"], reason: "Persona does not carry lingerie." },
      { leaves: leafKeysFor("kids-girls", "footwear"), reason: "The size chart page has no footwear table." },
    ],
  },
  unmodelledTables: [],
  sourcesChecked: [{ url: SOURCE_URL, result: "One table: 3-14 years height, chest, waist, hip (cm)." }],
};
