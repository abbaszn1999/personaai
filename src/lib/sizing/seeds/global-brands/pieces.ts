import { leafKeysFor } from "@/modules/store/mapping/persona-taxonomy";
import { tableCharts, type BrandSeed, type OfficialTable } from "../build";
import { exact } from "../types";

/**
 * PIECES (Bestseller womenswear), transcribed from the brand's own size guide page (captured 2026-12-06):
 *
 *   https://www.pieces.com/en-gb/folders/pd_pages/PIECES-SIZEGUIDE.html  (footer "Size guide" link)
 *
 * HTML tables: "Body measurements in cm" XXS-XXL (Chest/Waist/Hip/Inseam, one value per size, based on a body
 * height of 170 cm), a size converter (alpha/numeric/inches), a jeans leg-length guide and "Shoe size guide in CM".
 */

const BRAND = "pieces";
const URL = "https://www.pieces.com/en-gb/folders/pd_pages/PIECES-SIZEGUIDE.html";
const noBra = (l: string) => !l.endsWith(":bra");
const VER = (tab: string) => ({ verifiedAt: "2026-12-06", status: "verified" as const, locale: "en-GB", evidenceLocator: `pieces.com PIECES-SIZEGUIDE page, '${tab}' (evidence/pieces/sizeguide.txt)` });

const BODY: OfficialTable = {
  brandKey: BRAND, sourceTableId: "body", title: "Body measurements in cm", url: URL, audience: "womens", verification: VER("Body measurements in cm"),
  sizes: ["XXS", "XS", "S", "M", "L", "XL", "XXL"],
  bounds: { chest: exact([78, 82, 86, 90, 96, 102, 110]), waist: exact([60, 64, 68, 72, 78, 84, 92]), hip: exact([86, 90, 94, 98, 104, 110, 118]) },
  points: true,
  notes: ["Inseam prints 80 for every size (guide based on 170 cm body height) and is not stored as it does not grade."],
  scopes: [
    { group: "tops", variant: "Women", leaves: leafKeysFor("women", "top").filter(noBra) },
    { group: "bottoms", variant: "Women", leaves: leafKeysFor("women", "bottom") },
    { group: "dresses", variant: "Women", leaves: leafKeysFor("women", "full-body") },
    { group: "outerwear", variant: "Women", leaves: leafKeysFor("women", "outerwear") },
  ],
};
const SHOES: OfficialTable = {
  brandKey: BRAND, sourceTableId: "shoes", title: "Shoe size guide in CM", url: URL, audience: "womens", verification: VER("Shoe Size Guide"),
  sizes: ["36", "37", "38", "39", "40", "41"],
  bounds: { foot_length: exact([23.5, 24, 24.5, 25, 26, 26.5]) },
  points: true,
  notes: ["Sizes are EU; the CM value is stored as foot length."],
  scopes: [{ group: "footwear", variant: "Women Shoes", leaves: leafKeysFor("women", "footwear").filter((l) => !l.endsWith(":sock")) }],
};
const TABLES = [BODY, SHOES];
const claimed = new Set(TABLES.flatMap((x) => x.scopes.flatMap((s) => s.leaves)));
const rest = (["top", "bottom", "full-body", "outerwear", "footwear"] as const).flatMap((c) => leafKeysFor("women", c)).filter((l) => !claimed.has(l));

export const PIECES: BrandSeed = {
  brandKey: BRAND,
  brandName: "PIECES",
  charts: TABLES.flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [{ departments: ["men", "unisex", "kids-boys", "kids-girls", "kids-unisex"], reason: "PIECES is a womenswear-only brand." }],
    gaps: [{ leaves: rest, reason: "Bras not carried; no sock table." }],
  },
  unmodelledTables: [],
  sourcesChecked: [
    { url: URL, result: "Body measurements XXS-XXL chest/waist/hip/inseam; size converter; jeans leg length 28-34 in; shoe EU 36-41 cm." },
    { url: "https://www.pieces.com/en-gb/sizeguide", result: "404." },
  ],
};
