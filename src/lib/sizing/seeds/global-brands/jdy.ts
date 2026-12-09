import { leafKeysFor } from "@/modules/store/mapping/persona-taxonomy";
import { tableCharts, type BrandSeed, type OfficialTable } from "../build";
import { exact } from "../types";

/**
 * JDY (Bestseller womenswear). JDY's own domain (jdy.com) belongs to an unrelated company; JDY's official
 * store is on only.com (https://www.only.com/en-gb/jdy, "JDY Women's Clothing | Official Store"). Its product
 * pages' "Size guide" opens the ONLY women's size-guide image (captured 2026-12-06):
 *
 *   PDP:   https://www.only.com/en-gb/product/15180497_766/v-neck-pullover  (JDYNANNA KNITTED TOP)
 *   image: https://images.only.com/p/media/store-assets-static-2024-w24-update1-smart-widget-contentpage-on-sizeguide-en.jpg
 *
 * "BODY MEASUREMENTS" chest/waist/hips, one cm value per size (stored as points).
 */

const BRAND = "jdy";
const URL = "https://www.only.com/en-gb/product/15180497_766/v-neck-pullover";
const noBra = (l: string) => !l.endsWith(":bra");
const BASE = {
  brandKey: BRAND, url: URL, audience: "womens" as const,
  verification: { verifiedAt: "2026-12-06", status: "verified" as const, locale: "en-GB", evidenceLocator: "JDY PDP on only.com 'Size guide' -> SIZE GUIDE image, BODY MEASUREMENTS + SIZE (evidence/jdy/only-sizeguide-desktop.jpg)" },
  sizes: ["32", "34", "36", "38", "40", "42", "44", "46"],
  bounds: { chest: exact([80, 82, 86, 90, 94, 98, 104, 109]), waist: exact([63, 65, 69, 73, 77, 81, 87, 92]), hip: exact([90, 92, 96, 100, 104, 108, 114, 119]) },
  points: true as const,
};
const ALIASES = { uk: ["4", "6", "8", "10", "12", "14", "16", "18"], us: ["0", "2", "4", "6", "8", "10", "12", "14"], alpha: ["XXS", "XS", "S", "M", "L", "L-XL", "XL-XXL", "XXL"] };
const NOTES = ["Sizes are the EU column; UK, US and 'Size' kept as aliases (EU 42 = 'L-XL', EU 44 = 'XL-XXL'). Chest measured over a bra.", "XXXL row (116/100/126) prints no EU/UK/US size and is not stored."];

const WOMEN: OfficialTable = {
  ...BASE, sourceTableId: "women", title: "Size Guide - Body Measurements", aliases: ALIASES, notes: NOTES,
  scopes: [
    { group: "tops", variant: "Women Tops", leaves: leafKeysFor("women", "top").filter(noBra) },
    { group: "dresses", variant: "Women Full-body", leaves: leafKeysFor("women", "full-body") },
    { group: "outerwear", variant: "Women Outerwear", leaves: leafKeysFor("women", "outerwear") },
  ],
};
const BOTTOMS: OfficialTable = {
  ...BASE, sourceTableId: "women-bottoms", title: "Size Guide - Body Measurements (with Jeans size)",
  aliases: { ...ALIASES, numeric: ["25", "26", ["27", "28"], "29", ["30", "31"], ["32", "33"], ["34", "35"], "36"] },
  notes: [...NOTES, "Jeans size column stored as numeric alias. LEG LENGTH GUIDE (28\"-38\" = leg 69-94 cm) grades lengths, not sizes; not stored."],
  scopes: [{ group: "bottoms", variant: "Women Bottoms", leaves: leafKeysFor("women", "bottom") }],
};
const TABLES = [WOMEN, BOTTOMS];
const claimed = new Set(TABLES.flatMap((x) => x.scopes.flatMap((s) => s.leaves)));
const rest = (["top", "bottom", "full-body", "outerwear", "footwear"] as const).flatMap((c) => leafKeysFor("women", c)).filter((l) => !claimed.has(l));

export const JDY: BrandSeed = {
  brandKey: BRAND,
  brandName: "JDY",
  charts: TABLES.flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [{ departments: ["men", "unisex", "kids-boys", "kids-girls", "kids-unisex"], reason: "JDY is a womenswear-only brand." }],
    gaps: [{ leaves: rest, reason: "SHOE SIZE table is EU/UK/US conversion only (no foot measurement); bras not carried." }],
  },
  unmodelledTables: [],
  sourcesChecked: [
    { url: URL, result: "JDY PDP; 'Size guide' opens the ONLY women's size-guide image (body measurements EU 32-46, leg length, shoe conversion)." },
    { url: "https://www.only.com/en-gb/jdy", result: "JDY official store on only.com (Bestseller)." },
    { url: "https://www.jdy.com/global/sizeguide", result: "Unrelated company (Kingdee ERP)." },
  ],
};
