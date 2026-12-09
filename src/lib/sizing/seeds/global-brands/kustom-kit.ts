import { leafKeysFor } from "@/modules/store/mapping/persona-taxonomy";
import { tableCharts, type BrandSeed, type OfficialTable } from "../build";
import { exact, type SeedBound } from "../types";

/**
 * Kustom Kit (workwear and corporate wear), transcribed from the brand's own "Find Your Fit" page:
 *
 *   https://www.kustomkit.com/marketing-support/brand-product-information/find-your-fit
 *
 * Captured on 2026-12-05. The "KUSTOM KIT SIZE CHART" is one image on that page
 * (globalassets/kustom-kit/pages/find-your-fit/kk-measure-guided-26.jpg, saved as evidence) with
 * MEN'S UK, SHORTS & PANTS, MEN'S EUROPEAN, WOMEN'S UK and WOMEN'S EUROPEAN tables. The page says it
 * is a 'to fit' (body) guide; the per-style product sheets carry garment measurements.
 */

const BRAND = "kustom_kit";
const URL = "https://www.kustomkit.com/marketing-support/brand-product-information/find-your-fit";
const VERIFIED = {
  verifiedAt: "2026-12-05",
  status: "verified" as const,
  locale: "en-GB",
  evidenceLocator: "Find Your Fit, KUSTOM KIT SIZE CHART image kk-measure-guided-26.jpg (image sha256 prefix a94e8db4c4911ec1; page capture 2d578b19729dc95d)",
};
const r = (...values: (number | [number, number])[]): SeedBound[] => values.map((v) => (Array.isArray(v) ? v : [v, v]));
const base = (sourceTableId: string, title: string, audience: "mens" | "womens") => ({ brandKey: BRAND, sourceTableId, title, url: URL, audience, verification: VERIFIED });

// ---------------------------------------------------------------- men
const MEN_ALPHA: OfficialTable = {
  ...base("men-alpha", "Men's European / Men's UK - To fit (alpha columns)", "mens"),
  sizes: ["XXS", "XS", "S", "M", "L", "XL", "2XL", "3XL", "4XL", "5XL", "6XL", "7XL"],
  bounds: {
    chest: r([71, 76], [81, 86], [92, 97], 102, 107, 112, [117, 122], [127, 132], [137, 142], [147, 152], [157, 162], [168, 173]),
  },
  points: true,
  scopes: [
    { group: "tops", variant: "Men Tops", leaves: leafKeysFor("men", "top") },
    { group: "outerwear", variant: "Men Outerwear", leaves: leafKeysFor("men", "outerwear") },
  ],
  notes: [
    "Chest is the 'Chest cms' row of MEN'S EUROPEAN; M, L and XL print one number and are stored as points, the other sizes as the printed ranges.",
    "The European row (38-40 ... 76-78) and collar rows are not stored here; collar sizes are the shirt chart.",
  ],
};

const MEN_SHIRTS: OfficialTable = {
  ...base("men-shirts-collar", "Men's European - To fit (collar sizes)", "mens"),
  sizes: ["13.5", "14", "14.5", "15", "15.5", "16", "16.5", "17", "17.5", "18", "18.5", "19", "19.5", "20", "21", "22", "23"],
  bounds: {
    neck: r([34, 35], 36, 37, 38, [39, 40], 41, 42, 43, 44, [45, 46], 47, 48, [49, 50], 51, [53, 54], 56, [58, 59]),
    chest: r([81, 86], 89, [92, 97], 99, 102, 104, 107, 109, 112, 114, [117, 122], 124, [127, 132], [137, 142], [147, 152], [157, 162], [168, 173]),
  },
  points: true,
  scopes: [{ group: "tops", variant: "Men Shirts (Collar)", leaves: leafKeysFor("men", "top").filter((leaf) => leaf.endsWith(":shirt")) }],
  notes: [
    "Sizes are the 'Collar inches' row (13.5 ... 23); neck is the 'Collar cms' row and chest the 'Chest cms' row of the same column.",
    "The page recommends buying to the collar size when wearing a tie, otherwise to the chest.",
  ],
};

const MEN_BOTTOMS: OfficialTable = {
  ...base("men-shorts-pants", "Shorts & Pants", "mens"),
  sizes: ["XXS", "XS", "S", "M", "L", "XL", "2XL"],
  bounds: { waist: r([58, 63], [66, 71], [74, 79], [81, 86], [89, 91], [94, 96], [99, 101]) },
  scopes: [{ group: "bottoms", variant: "Men Bottoms", leaves: leafKeysFor("men", "bottom") }],
  notes: ["Waist cms as printed; 3XL-7XL are printed '-' (no waist)."],
};

// ---------------------------------------------------------------- women
const W_SIZES = ["6", "8", "10", "12", "14", "16", "18", "20", "22", "24", "26", "28"];
const W_ALIASES = {
  alpha: ["XXS", "XS", "S", "M", "L", "XL", "2XL", "3XL", "4XL", "5XL", "6XL", "7XL"],
  eu: ["32", "34", "36", "38", "40", "42", "44", "46", "48", "50", "52", "54"],
  fr: ["34", "36", "38", "40", "42", "44", "46", "48", "50", "52", "54", "56"],
  es: ["34", "36", "38", "40", "42", "44", "46", "48", "50", "52", "54", "56"],
  it: ["38", "40", "42", "44", "46", "48", "50", "52", "54", "56", "58", "60"],
};

const WOMEN: OfficialTable = {
  ...base("women", "Women's UK / Women's European - To fit", "womens"),
  sizes: W_SIZES,
  aliases: W_ALIASES,
  bounds: {
    chest: exact([71, 76, 81, 86, 91, 96, 102, 107, 112, 117, 122, 127]),
    waist: exact([54, 59, 64, 69, 74, 79, 84, null, null, null, null, null]),
  },
  points: true,
  scopes: [
    { group: "tops", variant: "Women Tops", leaves: leafKeysFor("women", "top").filter((leaf) => !leaf.endsWith(":bra")) },
    { group: "outerwear", variant: "Women Outerwear", leaves: leafKeysFor("women", "outerwear") },
    { group: "dresses", variant: "Women Full-body", leaves: leafKeysFor("women", "full-body") },
  ],
  notes: [
    "Sizes are the 'To fit' UK sizes; the UK row (XXS ... 7XL) and the European / France/Spain / Italy rows are aliases. Bust cms is stored as chest.",
    "Waist is printed for UK 6-18 only (20-28 are '-').",
  ],
};

const WOMEN_BOTTOMS: OfficialTable = {
  ...base("women-bottoms", "Women's UK - To fit (waist)", "womens"),
  sizes: W_SIZES.slice(0, 7),
  aliases: Object.fromEntries(Object.entries(W_ALIASES).map(([key, values]) => [key, values.slice(0, 7)])),
  bounds: { waist: exact([54, 59, 64, 69, 74, 79, 84]) },
  points: true,
  scopes: [{ group: "bottoms", variant: "Women Bottoms", leaves: leafKeysFor("women", "bottom") }],
  notes: ["Only UK 6-18 print a waist; UK 20-28 have no waist and are not on this chart."],
};

export const KUSTOM_KIT: BrandSeed = {
  brandKey: BRAND,
  brandName: "Kustom Kit",
  charts: [MEN_ALPHA, MEN_SHIRTS, MEN_BOTTOMS, WOMEN, WOMEN_BOTTOMS].flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [
      { departments: ["kids-girls", "kids-boys", "kids-unisex"], reason: "The size chart has men's and women's tables only; no kids sizes." },
      { departments: ["unisex"], reason: "The size chart is split into men's and women's; no unisex table." },
    ],
    gaps: [
      { leaves: ["women:top:bra"], reason: "Persona does not carry lingerie." },
      { leaves: [...leafKeysFor("men", "full-body")], reason: "No men's full-body (suit, set, jumpsuit) table is printed." },
      { leaves: [...leafKeysFor("men", "footwear"), ...leafKeysFor("women", "footwear")], reason: "Kustom Kit makes no footwear; no shoe table." },
    ],
  },
  unmodelledTables: [],
  sourcesChecked: [
    { url: URL, result: "Men's UK / European (collar, chest, EU, waist), Shorts & Pants (waist), Women's UK / European (bust, waist, EU/FR/ES/IT)." },
    { url: "https://www.kustomkit.com/kk460-cotton-klassic-polo", result: "Product 'Size Guide' links to Find Your Fit; Technical Specification PDF has garment measurements." },
  ],
};
