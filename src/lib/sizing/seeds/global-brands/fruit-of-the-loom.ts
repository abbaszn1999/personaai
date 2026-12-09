import { leafKeysFor, type PersonaDepartmentId } from "@/modules/store/mapping/persona-taxonomy";
import type { SizingGroup } from "@/lib/sizing/measurements";
import type { Audience } from "@/lib/sizing/keys";
import { tableCharts, type BrandSeed, type OfficialTable } from "../build";
import type { SeedBound } from "../types";

/**
 * Fruit of the Loom, transcribed from the brand's own size guide.
 *
 *   https://www.fruit.com/size-guide/{men,women,boys,girls}
 *
 * Captured in a real browser on 2026-12-04 (each gender page, every sub-tab clicked). The guide prints
 * body measurements in inches only; they are stored in cm (x 2.54, one decimal). Underwear,
 * undershirt, bra, thermal, sock and slipper tables are not stored (no Persona leaf, or shoe-size
 * mappings only).
 */

const BRAND = "fruit_of_the_loom";
const URL = (g: string) => `https://www.fruit.com/size-guide/${g}`;
const VERIFIED = {
  verifiedAt: "2026-12-04",
  status: "verified" as const,
  locale: "en-US",
  evidenceLocator: "fruit.com size guide, every gender tab and sub-tab (capture sha256 prefix d32df68d40b55748)",
};

const cm = (inch: number) => Math.round(inch * 2.54 * 10) / 10;
/** "34 - 36" (inches) -> [86.4, 91.4] cm; "27" -> [68.6, 68.6]. */
const r = (...cells: string[]): SeedBound[] =>
  cells.map((cell) => {
    const [lo, hi = lo] = cell.split("-").map((part) => Number(part.trim()));
    return [cm(lo), cm(hi)] as [number, number];
  });
const leaves = (dept: PersonaDepartmentId, category: "top" | "bottom" | "full-body" | "outerwear" | "footwear", ...keep: string[]) =>
  leafKeysFor(dept, category).filter((leaf) => keep.length === 0 || keep.includes(leaf.split(":")[2]));
const INCH_NOTE = "Printed in inches only; stored in cm (x 2.54, rounded to one decimal).";

const base = (sourceTableId: string, title: string, url: string, audience: Audience) => ({
  brandKey: BRAND,
  sourceTableId,
  title,
  url,
  audience,
  verification: VERIFIED,
});

const MEN: OfficialTable = {
  ...base("men-clothing", "Men - Clothing", URL("men"), "mens"),
  sizes: ["S", "M", "L", "XL", "2XL", "3XL", "4XL"],
  bounds: {
    chest: r("34 - 36", "38 - 40", "42 - 44", "46 - 48", "50 - 52", "54 - 56", "58 - 60"),
    waist: r("28 - 30", "32 - 34", "36 - 38", "40 - 42", "44 - 46", "48 - 50", "52 - 54"),
    neck: r("14 - 14.5", "15 - 15.5", "16 - 16.5", "17 - 17.5", "18 - 18.5", "19 - 19.5", "20 - 20.5"),
    sleeve: r("32.5 - 33", "33.5 - 34", "34.5 - 35", "35 - 35.5", "35.5 - 36", "36 - 36.5", "36.5 - 37"),
  },
  scopes: [
    { group: "tops", variant: "Men Clothing Tops", leaves: leaves("men", "top") },
    { group: "outerwear", variant: "Men Clothing Outerwear", leaves: leaves("men", "outerwear") },
    { group: "bottoms", variant: "Men Clothing Bottoms", leaves: leaves("men", "bottom", "trouser", "short", "activewear-bottom", "sleep-bottom") },
  ],
  notes: [INCH_NOTE, "One 'Clothing' table (chest, waist, neck, sleeve) covers the men's apparel range."],
};

const MEN_BT: OfficialTable = {
  ...base("men-big-tall", "Men - Big & Tall", URL("men"), "mens"),
  sizes: ["LT", "XLT", "2XLT", "2XB", "3XLT", "3XB", "4XB", "5XB"],
  bounds: {
    chest: r("42 - 44", "46 - 48", "50 - 52", "50 - 52", "54 - 56", "54 - 56", "58 - 60", "62 - 64"),
    waist: r("36 - 38", "40 - 42", "44 - 46", "46 - 48", "48 - 50", "50 - 52", "54 - 56", "58 - 60"),
  },
  applicability: { fitClass: "Big & Tall" },
  scopes: [
    { group: "tops", variant: "Men Big & Tall Tops", leaves: leaves("men", "top") },
    { group: "outerwear", variant: "Men Big & Tall Outerwear", leaves: leaves("men", "outerwear") },
    { group: "bottoms", variant: "Men Big & Tall Bottoms", leaves: leaves("men", "bottom", "trouser", "short", "activewear-bottom", "sleep-bottom") },
  ],
  notes: [INCH_NOTE, "Tall (T) and Big (B) sizes printed in one table, ordered as printed."],
};

const WOMEN_TOPS: OfficialTable = {
  ...base("women-clothing-tops", "Women - Clothing (Chest/Bust)", URL("women"), "womens"),
  sizes: ["S", "M", "L", "XL", "2XL"],
  bounds: { chest: r("34 - 35", "36 - 37", "38 - 40", "41 - 44", "45 - 46") },
  scopes: [
    { group: "tops", variant: "Women Clothing Tops", leaves: leafKeysFor("women", "top").filter((leaf) => leaf !== "women:top:bra") },
    { group: "outerwear", variant: "Women Clothing Outerwear", leaves: leafKeysFor("women", "outerwear") },
  ],
  notes: [INCH_NOTE, "The same table continues with plus sizes 1X-4X, stored as a separate Plus chart."],
};

const WOMEN_PLUS: OfficialTable = {
  ...base("women-clothing-plus", "Women - Clothing (Chest/Bust) 1X-4X", URL("women"), "womens"),
  sizes: ["1X", "2X", "3X", "4X"],
  bounds: { chest: r("41.5 - 43", "45 - 47", "49 - 51", "53 - 55") },
  applicability: { fitClass: "Plus" },
  scopes: [
    { group: "tops", variant: "Women Plus Tops", leaves: leafKeysFor("women", "top").filter((leaf) => leaf !== "women:top:bra") },
    { group: "outerwear", variant: "Women Plus Outerwear", leaves: leafKeysFor("women", "outerwear") },
  ],
  notes: [INCH_NOTE],
};

const WOMEN_BOTTOMS: OfficialTable = {
  ...base("women-clothing-bottoms", "Women - Clothing (Waist/Inseam)", URL("women"), "womens"),
  sizes: ["S", "M", "L", "XL", "2XL"],
  bounds: {
    waist: r("29 - 30", "31 - 32", "33 - 35", "36 - 39", "41.5"),
    inseam: r("31.25", "31.25", "31.25", "31.25", "31.25"),
  },
  points: true,
  scopes: [{ group: "bottoms", variant: "Women Clothing Bottoms", leaves: leaves("women", "bottom", "trouser", "short", "legging", "sleep-bottom") }],
  notes: [INCH_NOTE, "2XL waist is printed as one value (41.5 in). Inseam is 31.25 in for every size."],
};

const BOYS: OfficialTable = {
  ...base("boys-clothing", "Boys - Clothing", URL("boys"), "boys"),
  sizes: ["XS", "S", "M", "L", "XL", "2XL"],
  bounds: {
    chest: r("20 - 23", "24 - 26", "27", "28 - 29", "31 - 32", "34"),
    waist: r("23", "23 - 24", "25", "26 - 27", "28 - 30", "31"),
  },
  points: true,
  scopes: [
    { group: "tops", variant: "Boys Clothing Tops", leaves: leaves("kids-boys", "top", "t-shirt", "shirt", "knit", "hoodie", "activewear-top", "sleep-top") },
    { group: "outerwear", variant: "Boys Clothing Outerwear", leaves: leaves("kids-boys", "outerwear", "jacket", "cardigan") },
    { group: "bottoms", variant: "Boys Clothing Bottoms", leaves: leaves("kids-boys", "bottom", "trouser", "short", "legging", "sleep-bottom") },
  ],
  notes: [INCH_NOTE, "M chest, 2XL chest and XS, M, 2XL waist are printed as single values."],
};

const unmodelled = (sourceTableId: string, sourceTitle: string, url: string, audience: Audience, sizingCategory: SizingGroup, reason: string) => ({
  sourceTableId,
  sourceTitle,
  sourceUrl: url,
  audience,
  sizingCategory,
  applicability: {},
  decidingMeasurements: [],
  coversLeaves: [],
  expectedLabels: {},
  verification: VERIFIED,
  state: "unsupported" as const,
  reason,
});

export const FRUIT_OF_THE_LOOM: BrandSeed = {
  brandKey: BRAND,
  brandName: "Fruit of the Loom",
  charts: [MEN, MEN_BT, WOMEN_TOPS, WOMEN_PLUS, WOMEN_BOTTOMS, BOYS].flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [
      { departments: ["unisex"], reason: "The guide is split into Men, Women, Boys and Girls; no unisex table." },
      { departments: ["kids-girls"], reason: "The Girls guide prints underwear, tanks & camis, bras, toddler underwear and socks only; no girls' clothing table." },
      { departments: ["kids-unisex"], reason: "Toddler tables are underwear and socks only; no baby or toddler clothing table." },
    ],
    gaps: [
      { leaves: ["men:bottom:jean", "men:bottom:swim-short", "women:bottom:jean", "women:bottom:skirt", "women:bottom:swim-bottom"], reason: "No jeans, skirt or swimwear table is published." },
      { leaves: [...leaves("men", "full-body"), ...leaves("women", "full-body"), ...leaves("kids-boys", "full-body")], reason: "No full-body table is published." },
      { leaves: ["women:top:bra"], reason: "Persona does not carry lingerie." },
      { leaves: ["kids-boys:top:bodysuit", "kids-boys:bottom:swim-short", "kids-boys:outerwear:snowsuit"], reason: "No bodysuit, swimwear or snowsuit table is published." },
      { leaves: [...leaves("men", "footwear"), ...leaves("women", "footwear"), ...leaves("kids-boys", "footwear")], reason: "Sock and slipper tables map S/M/L to shoe-size ranges; no foot length." },
    ],
  },
  unmodelledTables: [
    unmodelled("men-underwear-undershirts", "Men - Underwear / Undershirts", URL("men"), "mens", "tops", "Underwear and undershirts; not Persona leaves."),
    unmodelled("women-underwear-bras-thermals", "Women - Underwear / Bras / Thermals", URL("women"), "womens", "tops", "Underwear, bras and thermal base layers; not Persona leaves."),
    unmodelled("boys-underwear-toddler", "Boys - Underwear / Undershirts / Toddler", URL("boys"), "boys", "tops", "Underwear and undershirts (weight/height/waist); not Persona leaves."),
    unmodelled("girls-all", "Girls - Underwear / Tanks & Camis / Bras / Toddler", URL("girls"), "girls", "tops", "Underwear, camisoles and bras; not Persona leaves."),
    unmodelled("socks-slippers", "Socks / Slippers", URL("men"), "mens", "footwear", "S/M/L to shoe-size ranges; no foot length."),
  ],
  sourcesChecked: [
    { url: "https://www.fruit.com/size-guide", result: "Men's guide landing; per-gender pages at /size-guide/{men,women,boys,girls}, each sub-tab captured." },
    { url: "https://www.fruitoftheloom.eu/catalogue-guides", result: "European catalogue guide (styles, colours, packing); no body size table on the page." },
  ],
};
