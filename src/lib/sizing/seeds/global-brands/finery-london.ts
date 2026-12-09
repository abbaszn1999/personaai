import { leafKeysFor, type PersonaDepartmentId } from "@/modules/store/mapping/persona-taxonomy";
import { tableCharts, type BrandSeed, type OfficialTable } from "../build";
import { exact } from "../types";

/**
 * Finery London (womenswear), transcribed from the brand's own size guide:
 *
 *   https://www.finerylondon.com/pages/size-guide
 *
 * Captured in a real browser on 2026-12-05. One UK table (XS/6 ... XXXL/24) of body bust, waist and
 * hip, printed in inches and cm, one value per size; the cm values are stored as points.
 */

const BRAND = "finery_london";
const URL = "https://www.finerylondon.com/pages/size-guide";

const WOMEN: OfficialTable = {
  brandKey: BRAND,
  sourceTableId: "women",
  title: "Size Guide",
  url: URL,
  audience: "womens",
  verification: {
    verifiedAt: "2026-12-05",
    status: "verified",
    locale: "en-GB",
    evidenceLocator: "Size Guide, UK Bust/Waist/Hip table (capture sha256 prefix d18525561151ff88)",
  },
  sizes: ["6", "8", "10", "12", "14", "16", "18", "20", "22", "24"],
  bounds: {
    chest: exact([79, 84, 89, 94, 99, 104, 109, 114, 119, 124]),
    waist: exact([62, 67, 72, 77, 82, 87, 92, 97, 102, 107]),
    hip: exact([86, 91, 96, 101, 106, 111, 116, 121, 126, 131]),
  },
  points: true,
  scopes: [
    { group: "tops", variant: "Women Tops", leaves: leafKeysFor("women", "top").filter((leaf) => !leaf.endsWith(":bra")) },
    { group: "outerwear", variant: "Women Outerwear", leaves: leafKeysFor("women", "outerwear") },
    { group: "dresses", variant: "Women Full-body", leaves: leafKeysFor("women", "full-body") },
    { group: "bottoms", variant: "Women Bottoms", leaves: leafKeysFor("women", "bottom") },
  ],
  notes: [
    "Sizes are UK 6-24. The alpha half of each label (XS/6, S/8, S/10, M/12 ...) gives S, M and L to two UK sizes each, so alpha is not stored. US sizes sit behind a 'Switch to US sizes' toggle and are not stored.",
    "The trouser length rows (Short 68 cm, Regular 74 cm inside leg) are a length option, not a size, and are not stored.",
  ],
};

const OTHER: PersonaDepartmentId[] = ["men", "unisex", "kids-girls", "kids-boys", "kids-unisex"];

export const FINERY_LONDON: BrandSeed = {
  brandKey: BRAND,
  brandName: "Finery London",
  charts: tableCharts(WOMEN),
  audit: {
    unsupportedDepartments: [{ departments: OTHER, reason: "Finery London is womenswear only; the guide has one women's table." }],
    gaps: [
      { leaves: ["women:top:bra"], reason: "Persona does not carry lingerie." },
      { leaves: leafKeysFor("women", "footwear"), reason: "No footwear table is published." },
    ],
  },
  unmodelledTables: [],
  sourcesChecked: [{ url: URL, result: "UK 6-24 bust/waist/hip (in + cm); trouser length guide (Short/Regular inside leg)." }],
};
