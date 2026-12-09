import { leafKeysFor } from "@/modules/store/mapping/persona-taxonomy";
import { tableCharts, type BrandSeed, type OfficialTable } from "../build";
import { exact } from "../types";

/**
 * Base London (UK men's footwear), transcribed from the brand's own Size Guide page (captured 2026-12-06):
 *
 *   https://baselondon.com/pages/size-guide
 *
 * One table: UK / EU / USA / FOOT LENGTH (mm), UK 5-12.
 */

const BRAND = "base_london";
const URL = "https://baselondon.com/pages/size-guide";
const SHOES: OfficialTable = {
  brandKey: BRAND, sourceTableId: "mens-shoes", title: "UK to EU shoe size conversion for men", url: URL, audience: "mens",
  verification: { verifiedAt: "2026-12-06", status: "verified", locale: "en-GB", evidenceLocator: "baselondon.com/pages/size-guide table UK/EU/USA/FOOT LENGTH (evidence/base-london/size-guide.tables.txt)" },
  sizes: ["5", "6", "7", "8", "9", "10", "11", "12"],
  aliases: { eu: ["39", "40", "41", "42", "43", "44", "45", "46"], us: ["6", "7", "8", "9", "10", "11", "12", "13"] },
  bounds: { foot_length: exact([24.6, 25, 25.4, 26.3, 27.2, 27.6, 28, 28.9]) },
  points: true,
  notes: ["Sizes are UK. FOOT LENGTH printed in mm, converted to cm."],
  scopes: [{ group: "footwear", variant: "Men Shoes", leaves: leafKeysFor("men", "footwear").filter((l) => !l.endsWith(":sock")) }],
};

export const BASE_LONDON: BrandSeed = {
  brandKey: BRAND,
  brandName: "Base London",
  charts: tableCharts(SHOES),
  audit: {
    unsupportedDepartments: [{ departments: ["women", "unisex", "kids-boys", "kids-girls", "kids-unisex"], reason: "Base London is a men's footwear brand." }],
    gaps: [{ leaves: [...(["top", "bottom", "full-body", "outerwear"] as const).flatMap((c) => leafKeysFor("men", c)), "men:footwear:sock"], reason: "Footwear brand: no apparel or sock size table." }],
  },
  unmodelledTables: [],
  sourcesChecked: [{ url: URL, result: "UK 5-12 / EU / USA / foot length mm." }],
};
