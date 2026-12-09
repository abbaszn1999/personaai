import { leafKeysFor, type PersonaDepartmentId } from "@/modules/store/mapping/persona-taxonomy";
import { tableCharts, type BrandSeed, type OfficialTable } from "../build";
import { exact } from "../types";

/**
 * Tamaris (women's shoes and fashion), transcribed from the brand's own size advice page.
 *
 *   https://tamaris.com/en-GB/size-guide/size-advice-tamaris.html
 *
 * Captured in a real browser on 2026-12-05. Shoes: EU / US / UK tabs with foot length (cm) and a
 * conversion table, plus boot shaft widths. Clothing: waist and hip, and chest, each repeated per size
 * system (EU, IT, FR, alpha, UK) with an EU/IT/FR/US/UK conversion. Bras: band and cup tables (not
 * stored; Persona does not carry lingerie).
 */

const BRAND = "tamaris";
const SOURCE_URL = "https://tamaris.com/en-GB/size-guide/size-advice-tamaris.html";
const VERIFIED = {
  verifiedAt: "2026-12-05",
  status: "verified" as const,
  locale: "en-GB",
  evidenceLocator: "size advice page tables (capture sha256 prefix f0a53d9c55945394)",
};

const SHOES: OfficialTable = {
  brandKey: BRAND, sourceTableId: "shoes", title: "Shoes: Size / Foot length (cm)", url: SOURCE_URL, audience: "womens", verification: VERIFIED,
  sizes: ["35", "36", "37", "38", "39", "40", "41", "42", "43", "44", "45"],
  aliases: {
    eu: ["35", "36", "37", "38", "39", "40", "41", "42", "43", "44", "45"],
    us: ["4.5", "5.5", "6", "7", "7.5", "8.5", "9.5", "10", "11", "12", "12.5"],
    uk: ["2.5", "3.5", "4", "5", "6", "6.5", "7.5", "8", "9", "9.5", "10.5"],
  },
  bounds: { foot_length: exact([21.8, 22.5, 23.1, 23.8, 24.5, 25.1, 25.8, 26.5, 27.1, 27.8, 28.5]) },
  points: true,
  scopes: [{ group: "footwear", variant: "Women Shoes", leaves: leafKeysFor("women", "footwear").filter((leaf) => !leaf.endsWith(":sock")) }],
  notes: ["EU labels with one foot length each; the US and UK tabs print the same foot lengths and match the EU/US/UK conversion ('4,5' written 4.5). Boot shaft widths (calf XS-XL) are not stored."],
};

const CLOTHING: OfficialTable = {
  brandKey: BRAND, sourceTableId: "clothing", title: "Clothing: Waist / Hip and Chest (cm)", url: SOURCE_URL, audience: "womens", verification: VERIFIED,
  sizes: ["34", "36", "38", "40", "42", "44", "46"],
  aliases: {
    eu: ["34", "36", "38", "40", "42", "44", "46"],
    it: ["40", "42", "44", "46", "48", "50", "52"],
    fr: ["36", "38", "40", "42", "44", "46", "48"],
    alpha: ["XS", "S", "M", "L", "XL", "XXL", "XXXL"],
    uk: ["6", "8", "10", "12", "14", "16", "18"],
  },
  bounds: { chest: exact([80, 84, 88, 92, 96, 100, 104]), waist: exact([66, 69, 72, 76, 80, 85, 90]), hip: exact([89, 93, 97, 100, 103, 106, 109]) },
  points: true,
  scopes: (["top", "bottom", "full-body", "outerwear"] as const).map((cat) => ({
    group: ({ top: "tops", bottom: "bottoms", "full-body": "dresses", outerwear: "outerwear" } as const)[cat],
    variant: `Women ${cat}`,
    leaves: leafKeysFor("women", cat).filter((leaf) => !leaf.endsWith(":bra")),
  })),
  notes: ["One cm value per size. The waist/hip and chest tables are repeated for each size system with identical values; stored once with EU labels and the conversion as aliases."],
};

const OTHER: PersonaDepartmentId[] = ["men", "unisex", "kids-girls", "kids-boys", "kids-unisex"];

export const TAMARIS: BrandSeed = {
  brandKey: BRAND,
  brandName: "Tamaris",
  charts: [SHOES, CLOTHING].flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [{ departments: OTHER, reason: "Tamaris's size advice covers women's shoes, clothing and bras only." }],
    gaps: [
      { leaves: ["women:top:bra"], reason: "Persona does not carry lingerie." },
      { leaves: leafKeysFor("women", "footwear").filter((leaf) => leaf.endsWith(":sock")), reason: "No sock table is published." },
    ],
  },
  unmodelledTables: [],
  sourcesChecked: [{ url: SOURCE_URL, result: "Women's shoes EU 35-45 foot length; clothing EU 34-46 waist/hip/chest; bra tables; conversions." }],
};
