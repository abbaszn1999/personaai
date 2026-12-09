import { leafKeysFor } from "@/modules/store/mapping/persona-taxonomy";
import { tableCharts, type BrandSeed, type OfficialTable } from "../build";
import { exact } from "../types";

/**
 * Rocket Dog (UK), transcribed from the "Size guide" popup on the brand's own product pages (captured 2026-12-06):
 *
 *   https://www.rocketdog.co.uk/products/abel-plus-black-sequin-clogs
 *
 * One table: UK size 3-9 / Foot Length (inch, cm) / Shoe inner Length (inch, cm) / EU size.
 */

const BRAND = "rocket_dog";
const URL = "https://www.rocketdog.co.uk/products/abel-plus-black-sequin-clogs";
const SHOES: OfficialTable = {
  brandKey: BRAND, sourceTableId: "womens-footwear", title: "Size guide", url: URL, audience: "womens",
  verification: { verifiedAt: "2026-12-06", status: "verified", locale: "en-GB", evidenceLocator: "rocketdog.co.uk PDP 'Size guide' popup table (evidence/rocket-dog/size-guide.tables.txt)" },
  sizes: ["3", "4", "5", "6", "7", "8", "9"],
  aliases: { eu: ["36", "37", "38", "39", "40", "41", "42"] },
  bounds: { foot_length: exact([22.5, 23.3, 24.2, 25.0, 25.9, 26.3, 27.1]) },
  points: true,
  notes: ["Sizes are UK. Foot Length (cm) stored; Shoe inner Length (23.4-28.0 cm) is a shoe dimension and not stored. Range is women's casual footwear."],
  scopes: [{ group: "footwear", variant: "Women Footwear", leaves: leafKeysFor("women", "footwear").filter((l) => !l.endsWith(":sock")) }],
};

export const ROCKET_DOG: BrandSeed = {
  brandKey: BRAND,
  brandName: "Rocket Dog",
  charts: tableCharts(SHOES),
  audit: {
    unsupportedDepartments: [
      { departments: ["men", "unisex", "kids-boys", "kids-girls", "kids-unisex"], reason: "Rocket Dog UK sells and sizes women's footwear only." },
    ],
    gaps: [{ leaves: [...(["top", "bottom", "full-body", "outerwear"] as const).flatMap((c) => leafKeysFor("women", c)), "women:footwear:sock"], reason: "Footwear brand: no apparel or sock size table." }],
  },
  unmodelledTables: [],
  sourcesChecked: [
    { url: URL, result: "Size guide popup: UK 3-9 foot length / shoe inner length / EU." },
    { url: "https://www.rocketdog.co.uk/pages/size-guide", result: "No size-guide page in the sitemap; the PDP popup is the only guide." },
  ],
};
