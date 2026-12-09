import { leafKeysFor, type PersonaDepartmentId } from "@/modules/store/mapping/persona-taxonomy";
import type { Audience } from "@/lib/sizing/keys";
import { tableCharts, type BrandSeed, type OfficialTable } from "../build";
import { exact, type SeedBound } from "../types";

/**
 * Regatta (Regatta Great Outdoors), transcribed from the brand's own size guide:
 *
 *   https://www.regatta.com/size-guide/   (Mens / Womens / Kids tabs)
 *
 * Captured in a real browser on 2026-12-05. Body measurements are printed in inches and cm; the cm
 * rows are stored as printed. Hats, gloves and footwear (UK -> EU conversion only) are not charts here.
 */

const BRAND = "regatta";
const URL = "https://www.regatta.com/size-guide/";
const VERIFIED = {
  verifiedAt: "2026-12-05",
  status: "verified" as const,
  locale: "en-GB",
  evidenceLocator: "Regatta SIZE GUIDE, Mens / Womens / Kids tabs (capture sha256 prefix 84554cb784deb136)",
};
const base = (sourceTableId: string, title: string, audience: Audience) => ({ brandKey: BRAND, sourceTableId, title, url: URL, audience, verification: VERIFIED });

// ---------------------------------------------------------------- men
const MEN_CHEST: OfficialTable = {
  ...base("men-chest", "Men's Chest Size Chart - Jackets, Fleeces, Gilets, Shirts & T-Shirts", "mens"),
  sizes: ["XXS", "XS", "S", "M", "L", "XL", "XXL", "3XL", "4XL", "5XL", "6XL"],
  aliases: { us: ["34", "36", "38", "40", "42", "44", "46", "48", "50", "52", "54"] },
  bounds: { chest: [[81, 86], [89, 91.5], [94, 96.5], [99, 101.5], [104, 106.5], [109, 112], [117, 122], [124.5, 129.5], [132, 137], [140, 145], [147, 152.5]] },
  scopes: [
    { group: "tops", variant: "Men Tops", leaves: leafKeysFor("men", "top") },
    { group: "outerwear", variant: "Men Outerwear", leaves: leafKeysFor("men", "outerwear") },
  ],
  notes: ["'Chest cm's' as printed; the USA row is an alias."],
};

const MEN_WAIST: OfficialTable = {
  ...base("men-waist", "Men's Waist Size Chart - Trousers & Shorts", "mens"),
  sizes: ["26", "28", "30", "32", "33", "34", "36", "38", "40", "42", "44", "46", "48", "50"],
  aliases: { de: ["40", "42", "44", "46", "48", "50", "52", "54", "56", "58", "60", "62", "64", "66"] },
  bounds: { waist: exact([66, 71, 76, 81, 84, 86.5, 91.5, 96.5, 101.5, 106.5, 111.5, 117, 122, 127]) },
  points: true,
  scopes: [{ group: "bottoms", variant: "Men Trousers & Shorts", leaves: leafKeysFor("men", "bottom") }],
  notes: [
    "Sizes are the waist in inches (the USA row repeats them); 'Waist cm's' prints one number per size, stored as points. Germany is an alias.",
    "Inside leg is printed as Short 30 / Regular 32 / Long 34 inches for all sizes (a length option), not stored.",
  ],
};

const MEN_OVERTROUSERS: OfficialTable = {
  ...base("men-overtrousers", "Men's Overtrousers", "mens"),
  sizes: ["XXS", "XS", "S", "M", "L", "XL", "2XL", "3XL", "4XL"],
  bounds: { waist: [[66, 71], [71, 76], [76, 81], [84, 86], [92, 94], [97, 102], [107, 112], [117, 122], [127, 132]] },
  scopes: [{ group: "bottoms", variant: "Men Overtrousers", leaves: leafKeysFor("men", "bottom") }],
  notes: ["The USA (26-28 ...) and Germany (40-42 ...) rows are printed as overlapping ranges and are not stored as aliases."],
};

// ---------------------------------------------------------------- women
const W_SIZES = ["6", "8", "10", "12", "14", "16", "18", "20", "22", "24", "26", "28", "30", "32", "34", "36"];
const W_US = ["2", "4", "6", "8", "10", "12", "14", "16", "18", "20", "22", "24", "26", "28", "30", "32"];
const W_DE = ["32", "34", "36", "38", "40", "42", "44", "46", "48", "50", "52", "54", "56", "58", "60", "62"];
const W_BUST = exact([76, 81, 86, 92, 97, 102, 109, 114, 122, 127, 132, 137, 142, 147, 152, 158]);
const W_WAIST = exact([58, 63, 68, 74, 79, 84, 91, 96, 104, 109, 114, 119, 124, 129, 135, 140]);
const W_HIP = exact([84, 89, 94, 99, 104, 109, 114, 119, 127, 132, 137, 145, 150, 155, 160, 166]);

const WOMEN_CHEST: OfficialTable = {
  ...base("women-chest", "Women's Chest Size Chart - Jackets, Fleeces, Gilets, Shirts & T-Shirts", "womens"),
  sizes: W_SIZES,
  aliases: { us: W_US },
  bounds: { chest: W_BUST },
  points: true,
  scopes: [
    { group: "tops", variant: "Women Tops", leaves: leafKeysFor("women", "top").filter((leaf) => !leaf.endsWith(":bra")) },
    { group: "outerwear", variant: "Women Outerwear", leaves: leafKeysFor("women", "outerwear") },
  ],
  notes: ["Sizes are UK; 'Bust cm's' prints one number per size (stored as points); USA is an alias."],
};

const WOMEN_FULL: OfficialTable = {
  ...base("women-full-body", "Women's Chest Size Chart + Women's Waist Size (same UK sizes)", "womens"),
  sizes: W_SIZES,
  aliases: { us: W_US, de: W_DE },
  bounds: { chest: W_BUST, waist: W_WAIST, hip: W_HIP },
  points: true,
  scopes: [{ group: "dresses", variant: "Women Full-body", leaves: leafKeysFor("women", "full-body") }],
  notes: ["Bust (chest table) joined with waist and hips (trousers table) on the shared UK size column; both print USA 2-32, the trousers table also Germany 32-62."],
};

const WOMEN_WAIST: OfficialTable = {
  ...base("women-waist", "Women's Waist Size - Trousers & Shorts", "womens"),
  sizes: W_SIZES,
  aliases: { us: W_US, de: W_DE },
  bounds: { waist: W_WAIST, hip: W_HIP },
  points: true,
  scopes: [{ group: "bottoms", variant: "Women Trousers & Shorts", leaves: leafKeysFor("women", "bottom") }],
  notes: ["Sizes are UK; 'Waist cm's' and 'Hips cm's' as printed. Inside leg Short 29 / Regular 31 / Long 33 inches (length option) not stored."],
};

const WOMEN_ALPHA_WAIST: OfficialTable = {
  ...base("women-waist-alpha", "Women's Trousers & Shorts (S-XL)", "womens"),
  sizes: ["S", "M", "L", "XL"],
  bounds: { waist: [[66, 71], [76, 81], [86, 92], [97, 97]] as SeedBound[] },
  points: true,
  scopes: [{ group: "bottoms", variant: "Women Trousers & Shorts Alpha", leaves: leafKeysFor("women", "bottom") }],
  notes: ["Second women's trousers table in alpha sizes; XL prints a single 97 cm. USA (4-6 ...) and Germany (34-36 ...) rows are ranges and not stored."],
};

// ---------------------------------------------------------------- kids
const KID_SIZES = ["2 Years", "3-4 Years", "5-6 Years", "7-8 Years", "9-10 Years", "11-12 Years", "13 Years", "14 Years", "15-16 Years"];
function kids(dept: "kids-girls" | "kids-boys" | "kids-unisex"): OfficialTable {
  const audience: Audience = dept === "kids-girls" ? "girls" : dept === "kids-boys" ? "boys" : "kids";
  const name = dept === "kids-girls" ? "Girls" : dept === "kids-boys" ? "Boys" : "Kids";
  return {
    ...base(`kids-${dept}`, "Kids' Unisex Chest Size Chart - Jackets, Fleeces, Gilets, Shirts & T-Shirts", audience),
    sizes: KID_SIZES,
    aliases: { us: ["2", "3-4", "5-6", "7-8", "9-10", "11-12", "13", "14", "15-16"] },
    bounds: {
      height: [[92, 92], [98, 104], [110, 116], [122, 128], [135, 140], [146, 152], [153, 158], [164, 170], [170, 176]],
      chest: [[53, 55], [55, 57], [59, 61], [63, 67], [69, 73], [75, 79], [82, 82], [86, 86], [89, 92]],
    },
    points: true,
    scopes: [
      { group: "tops", variant: `${name} Tops`, leaves: leafKeysFor(dept, "top").filter((leaf) => !leaf.endsWith(":bra")) },
      { group: "outerwear", variant: `${name} Outerwear`, leaves: leafKeysFor(dept, "outerwear") },
      { group: "bottoms", variant: `${name} Bottoms`, leaves: leafKeysFor(dept, "bottom") },
      { group: "dresses", variant: `${name} Full-body`, leaves: leafKeysFor(dept, "full-body") },
    ],
    notes: [
      "One unisex kids table, stored once per kids department. Sizes are the printed ages; the USA row is an alias. 2 Years (height 92), 13 and 14 Years (chest 82, 86) print single numbers.",
      "The guide notes height is often a better guide than age.",
    ],
  };
}
const KIDS = ["kids-girls", "kids-boys", "kids-unisex"] as const;

export const REGATTA: BrandSeed = {
  brandKey: BRAND,
  brandName: "Regatta",
  charts: [MEN_CHEST, MEN_WAIST, MEN_OVERTROUSERS, WOMEN_CHEST, WOMEN_FULL, WOMEN_WAIST, WOMEN_ALPHA_WAIST, ...KIDS.map(kids)].flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [{ departments: ["unisex"], reason: "The guide is split into Mens, Womens and Kids; no unisex table." }],
    gaps: [
      { leaves: ["women:top:bra", "kids-girls:top:bra"], reason: "Persona does not carry lingerie." },
      { leaves: leafKeysFor("men", "full-body"), reason: "No men's full-body table (suits, sets, jumpsuits)." },
      {
        leaves: (["men", "women", ...KIDS] as PersonaDepartmentId[]).flatMap((dept) => leafKeysFor(dept, "footwear")),
        reason: "Mens, Womens and Kids footwear tables are UK -> EU conversions only (no foot length); no sock measurements.",
      },
    ],
  },
  unmodelledTables: [
    {
      sourceTableId: "footwear-conversions",
      sourceTitle: "Mens / Womens / Kids - Footwear",
      sourceUrl: URL,
      audience: "unisex",
      sizingCategory: "footwear",
      applicability: {},
      decidingMeasurements: [],
      coversLeaves: [],
      expectedLabels: {},
      verification: VERIFIED,
      state: "unsupported",
      reason: "UK 3-12 -> EU 36-47 (adults) and UK 8-6 -> EU 27-39 (kids); conversion only.",
    },
  ],
  sourcesChecked: [
    { url: URL, result: "Men chest, waist, overtrousers, inside leg; women bust, waist/hips, alpha trousers, inside leg; kids chest/height/age; hats, gloves, footwear conversions." },
  ],
};
