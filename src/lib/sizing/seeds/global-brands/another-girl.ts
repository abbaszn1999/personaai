import { leafKeysFor } from "@/modules/store/mapping/persona-taxonomy";
import { tableCharts, type BrandSeed, type OfficialTable } from "../build";
import { exact } from "../types";

/**
 * Another Girl (womenswear), transcribed from the brand's own size guide page.
 *
 *   https://www.anothergirl.co.uk/pages/size-guide
 *
 * Captured in a real browser on 2026-12-05. One table: Letter / UK / US / EU / IT sizes with bust, waist
 * and hips, each printed as one cm value with the inch value beside it.
 */

const BRAND = "another_girl";
const SOURCE_URL = "https://www.anothergirl.co.uk/pages/size-guide";
const VERIFIED = {
  verifiedAt: "2026-12-05",
  status: "verified" as const,
  locale: "en-GB",
  evidenceLocator: "size guide page table (capture sha256 prefix a87a62a8af21b338)",
};

const WOMEN: OfficialTable = {
  brandKey: BRAND,
  sourceTableId: "size-guide",
  title: "Size Guide",
  url: SOURCE_URL,
  audience: "womens",
  verification: VERIFIED,
  sizes: ["XS", "S", "M", "L", "XL", "XXL"],
  aliases: {
    uk: ["6", "8", "10", "12", "14", "16"],
    us: ["2", "4", "6", "8", "10", "12"],
    eu: ["34", "36", "38", "40", "42", "44"],
    it: ["38", "40", "42", "44", "46", "48"],
  },
  bounds: {
    chest: exact([81.5, 86.5, 91.5, 96.5, 101.5, 106.5]),
    waist: exact([63.5, 66, 73.5, 79, 84, 89]),
    hip: exact([89, 91.5, 96.5, 101.5, 106.5, 112]),
  },
  points: true,
  scopes: [
    { group: "tops", variant: "Women Tops", leaves: leafKeysFor("women", "top").filter((leaf) => !leaf.endsWith(":bra")) },
    { group: "bottoms", variant: "Women Bottoms", leaves: leafKeysFor("women", "bottom") },
    { group: "dresses", variant: "Women Full-body", leaves: leafKeysFor("women", "full-body") },
    { group: "outerwear", variant: "Women Outerwear", leaves: leafKeysFor("women", "outerwear") },
  ],
  notes: ["cm values stored; bust stored as chest; one value per size. S waist prints '66 cm' beside 27\" (68.6 cm); the cm value is stored as printed."],
};

export const ANOTHER_GIRL: BrandSeed = {
  brandKey: BRAND,
  brandName: "Another Girl",
  charts: [WOMEN].flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [{ departments: ["men", "unisex", "kids-girls", "kids-boys", "kids-unisex"], reason: "Another Girl sells womenswear only; the size guide has one women's table." }],
    gaps: [
      { leaves: ["women:top:bra"], reason: "Persona does not carry lingerie." },
      { leaves: leafKeysFor("women", "footwear"), reason: "The size guide has no footwear table." },
    ],
  },
  unmodelledTables: [],
  sourcesChecked: [{ url: SOURCE_URL, result: "One table XS-XXL with UK/US/EU/IT and bust/waist/hips (cm and inches)." }],
};
