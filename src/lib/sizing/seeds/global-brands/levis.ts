import { leafKeysFor, type PersonaDepartmentId } from "@/modules/store/mapping/persona-taxonomy";
import type { SizingGroup } from "@/lib/sizing/measurements";
import type { Audience } from "@/lib/sizing/keys";
import { tableCharts, type BrandSeed, type OfficialTable } from "../build";
import { exact, type SeedBound } from "../types";

/**
 * Levi's (men, women, teens, kids, baby), transcribed from the brand's own size chart page.
 *
 *   https://www.levi.com/GB/en_GB/features/sizechart  (redirects to /info/sizechart)
 *
 * Captured in a real browser on 2026-12-04. Each section's buttons open tables that are all present
 * in the page markup (23 tables, CM). Body measurements; the men's and women's "length" tables map
 * height to an inseam label and are not body charts.
 */

const BRAND = "levis";
const SOURCE_URL = "https://www.levi.com/GB/en_GB/info/sizechart";
const VERIFIED = {
  verifiedAt: "2026-12-04",
  status: "verified" as const,
  locale: "en-GB",
  evidenceLocator: "Levi's Size Chart page tables (capture sha256 prefix fc327746a87c4f33)",
};

const r = (...cells: string[]): SeedBound[] =>
  cells.map((cell) => {
    const [lo, hi = lo] = cell.split("-").map((part) => Number(part.trim()));
    return [lo, hi] as [number, number];
  });
const leaves = (dept: PersonaDepartmentId, category: "top" | "bottom" | "full-body" | "outerwear", ...keep: string[]) =>
  leafKeysFor(dept, category).filter((leaf) => keep.includes(leaf.split(":")[2]));
const noBra = (dept: PersonaDepartmentId) => leafKeysFor(dept, "top").filter((leaf) => !leaf.endsWith(":bra"));
const base = (sourceTableId: string, title: string, audience: Audience) => ({
  brandKey: BRAND,
  sourceTableId,
  title,
  url: SOURCE_URL,
  audience,
  verification: VERIFIED,
});

// ---------------------------------------------------------------- men

const M_JEANS: OfficialTable = {
  ...base("men-bottoms-numeric", "Men's Bottoms - Find your Levi's size", "mens"),
  sizes: ["24", "25", "26", "27", "28", "29", "30", "31", "32", "33", "34", "35", "36", "38", "40", "42", "44", "46", "48", "50", "52", "54", "56", "58", "60"],
  bounds: {
    waist: exact([61, 63.5, 66, 68.6, 71.1, 73.7, 76.2, 78.7, 81.3, 83.8, 86.4, 89, 91.4, 96.5, 101.6, 106.7, 111.8, 116.7, 121.9, 127, 132, 137.2, 142.2, 147.2, 152.4]),
    hip: exact([77.5, 80, 82.5, 85, 87.5, 90.2, 92.7, 95.3, 97.8, 100.3, 103, 105.5, 108, 113, 118, 123.2, 128.3, 133.5, 138.5, 143.5, 148.6, 153.7, 158.8, 163.8, 169]),
    thigh: exact([47, 48.3, 49.4, 50.8, 52, 53.3, 54.6, 56, 57.2, 58.4, 59.7, 61, 62.2, 64, 66.5, 68.3, 70.5, 72.5, 74.3, 76.2, 78, 80, 82, 83.8, 85.7]),
  },
  points: true,
  scopes: [{ group: "bottoms", variant: "Men Jeans & Trousers", leaves: leaves("men", "bottom", "trouser", "jean", "short") }],
  notes: ["Sizes are the waist size (inches); 'Seat' is stored as hip.", "The length table maps height to inseam 30-38 (a fitting suggestion, not a body measurement) and is not stored."],
};

const M_ALPHA_BOTTOMS: OfficialTable = {
  ...base("men-bottoms-alpha", "Men's Bottoms - Alpha sizes", "mens"),
  sizes: ["XXS", "XS", "S", "M", "L", "XL", "XXL"],
  bounds: {
    waist: r("61-63.5", "66-71", "73.7-78.7", "81.3-86.4", "89-94", "96.5-104", "106.7-114.3"),
    hip: r("77.5-80", "82.5-87.5", "90.2-95.3", "97.8-103", "105.5-110", "113-121", "123.2-133.4"),
    thigh: r("47-48.3", "49.5-52", "53.3-56", "57.2-59.7", "61-63", "63.5-66.7", "67.6-70.5"),
  },
  scopes: [{ group: "bottoms", variant: "Men Bottoms (Alpha)", leaves: leafKeysFor("men", "bottom") }],
  notes: ["The 'JEANS SIZE' spans (XXS = 24-25 ...) are not stored as aliases: they overlap the numeric chart's labels. Waist is the 'NATURAL WAIST' column."],
};

const M_TOPS: OfficialTable = {
  ...base("men-tops", "Men's Tops and Outerwear", "mens"),
  sizes: ["XS", "S", "M", "L", "XL", "XXL", "3XL", "4XL", "5XL"],
  bounds: {
    neck: r("37.4-37.7", "38.1-38.7", "39-40", "40.9-41.9", "42.8-43.8", "44.7-45.7", "46.6-47.6", "48.5-49.5", "51.1-52"),
    chest: r("81.3-86.4", "88.9-94", "96.5-101.6", "104.1-109.2", "111.8-116.8", "119.4-124.5", "127-132.1", "137.2-142.2", "157.5-162.6"),
    waist: r("66-71.1", "73.7-78.7", "81.3-86.4", "88.9-94", "96.5-101.6", "104.1-109.2", "111.8-116.8", "122-127", "132.1-137.2"),
    hip: r("81.3-86.4", "89-94", "96.5-101.6", "104.1-109.2", "111.8-116.8", "119.4-124.5", "127-132.1", "137.2-142.2", "147.3-152.4"),
  },
  scopes: [
    { group: "tops", variant: "Men Tops", leaves: leafKeysFor("men", "top") },
    { group: "outerwear", variant: "Men Outerwear", leaves: leafKeysFor("men", "outerwear") },
  ],
  notes: [
    "'Seat' is stored as hip. 5XL chest is printed 157.5-162.6 (the big-tops table prints 147.3-152.4 for 5XL); stored as printed.",
  ],
};

// ---------------------------------------------------------------- women

const W_ALPHA = {
  sizes: ["XXS", "XS", "S", "M", "L", "XL", "XXL"],
  bounds: {
    chest: exact([79, 84, 89, 94, 100, 108, 115]),
    waist: exact([62, 66, 71, 76, 83, 90, 99]),
    hip: exact([86, 91, 97, 102, 108, 116, 123]),
  },
  points: true,
};

const W_TOPS: OfficialTable = {
  ...base("women-tops", "Women's Tops & Outerwear", "womens"),
  ...W_ALPHA,
  scopes: [
    { group: "tops", variant: "Women Tops", leaves: noBra("women") },
    { group: "outerwear", variant: "Women Outerwear", leaves: leafKeysFor("women", "outerwear") },
  ],
};

const W_DRESSES: OfficialTable = {
  ...base("women-dresses-jumpsuits", "Women's Dresses & Jumpsuits", "womens"),
  ...W_ALPHA,
  scopes: [{ group: "dresses", variant: "Women Dresses & Jumpsuits", leaves: leafKeysFor("women", "full-body") }],
  notes: ["Prints the same values as the women's tops table."],
};

const W_PLUS_TOPS: OfficialTable = {
  ...base("women-plus-tops", "Plus Tops & Outerwear", "womens"),
  sizes: ["14", "16", "18", "20", "22", "24"],
  aliases: { alpha: ["1X", "1X", "2X", "2X", "3X", "3X"] },
  bounds: {
    chest: exact([108, 113, 118, 123, 128.25, 133]),
    waist: exact([92, 97, 102.25, 107, 112, 117.5]),
    hip: exact([115, 120, 125, 130, 136, 140]),
  },
  points: true,
  applicability: { fitClass: "Plus" },
  scopes: [
    { group: "tops", variant: "Women Plus Tops", leaves: noBra("women") },
    { group: "outerwear", variant: "Women Plus Outerwear", leaves: leafKeysFor("women", "outerwear") },
  ],
  notes: ["Keyed on the 'NUMERIC' column; 1X, 2X and 3X each span two numeric rows as printed."],
};

const W_JEANS_SIZES = ["24", "25", "26", "27", "28", "29", "30", "31", "32", "33", "34"];
const W_JEANS_BOUNDS = {
  waist: exact([64, 66, 69, 72, 74, 77, 79, 83, 87, 90, 96]),
  hip: exact([86, 89, 91.5, 94, 96.5, 99, 101, 105, 109, 113, 118]),
};

const W_JEANS: OfficialTable = {
  ...base("women-bottoms-numeric", "Women's Bottoms - Find your Levi's size", "womens"),
  sizes: W_JEANS_SIZES,
  bounds: W_JEANS_BOUNDS,
  points: true,
  scopes: [{ group: "bottoms", variant: "Women Jeans & Trousers", leaves: leaves("women", "bottom", "trouser", "jean", "short") }],
  notes: ["Sizes are the jean size (waist, inches). The length table (height to inseam 28-34 / S-L) is not stored."],
};

const W_SKIRTS: OfficialTable = {
  ...base("women-skirts", "Skirts", "womens"),
  sizes: W_JEANS_SIZES,
  bounds: W_JEANS_BOUNDS,
  points: true,
  scopes: [{ group: "bottoms", variant: "Women Skirts", leaves: leaves("women", "bottom", "skirt") }],
  notes: ["Prints the same values as the women's jean-size table."],
};

const W_ALPHA_BOTTOMS: OfficialTable = {
  ...base("women-bottoms-alpha", "Women's Bottoms - Alpha sizes", "womens"),
  sizes: ["XXS", "XS", "S", "M", "L", "XL", "XXL"],
  bounds: {
    waist: r("61-63.5", "66-68.6", "71.1-73.7", "76.2-78.7", "81.3-86.4", "88.9-94", "96.5-101.6"),
    hip: r("83.8-86.4", "88.9-91.4", "94-96.5", "99.1-101.6", "104.1-109.2", "111.8-116.8", "119.4-124.5"),
  },
  scopes: [{ group: "bottoms", variant: "Women Bottoms (Alpha)", leaves: leafKeysFor("women", "bottom") }],
  notes: ["The 'JEAN SIZE' spans (XXS = 23-24 ...) are not stored as aliases: they overlap the numeric charts' labels."],
};

// ---------------------------------------------------------------- kids

interface KidRow {
  size: string;
  height: number;
  chest: number;
  waist: number;
  hip: number;
}
const BABY: KidRow[] = [
  { size: "3M", height: 62, chest: 42, waist: 43, hip: 43 },
  { size: "6M", height: 68, chest: 44, waist: 46, hip: 46 },
  { size: "9M", height: 74, chest: 46, waist: 47, hip: 47 },
  { size: "12M", height: 80, chest: 47, waist: 48, hip: 48 },
  { size: "18M", height: 86, chest: 50, waist: 50, hip: 51 },
];
const TODDLER: KidRow[] = [
  { size: "2A", height: 92, chest: 52, waist: 52, hip: 53 },
  { size: "3A", height: 98, chest: 53, waist: 53, hip: 54.5 },
  { size: "4A", height: 104, chest: 56, waist: 54.5, hip: 57 },
  { size: "5A", height: 110, chest: 58.5, waist: 56, hip: 60 },
  { size: "6A", height: 116, chest: 61, waist: 57, hip: 62 },
  { size: "8A", height: 128, chest: 66, waist: 61, hip: 68.5 },
];
const TEEN_GIRLS: KidRow[] = [
  { size: "10A", height: 140, chest: 72, waist: 63.5, hip: 76 },
  { size: "12A", height: 152, chest: 76, waist: 66, hip: 81 },
  { size: "14A", height: 158, chest: 80, waist: 70, hip: 86 },
  { size: "16A", height: 164, chest: 84, waist: 76, hip: 91.5 },
];
const TEEN_BOYS: KidRow[] = [
  { size: "10A", height: 140, chest: 71, waist: 66, hip: 72 },
  { size: "12A", height: 152, chest: 75, waist: 68.5, hip: 76 },
  { size: "14A", height: 164, chest: 79, waist: 71, hip: 80 },
  { size: "16A", height: 176, chest: 82.5, waist: 75, hip: 84 },
];

function kids(dept: "kids-girls" | "kids-boys" | "kids-unisex"): OfficialTable {
  const rows = dept === "kids-girls" ? [...BABY, ...TODDLER, ...TEEN_GIRLS] : dept === "kids-boys" ? [...BABY, ...TODDLER, ...TEEN_BOYS] : [...BABY, ...TODDLER];
  const name = dept === "kids-girls" ? "Girls" : dept === "kids-boys" ? "Boys" : "Kids";
  return {
    ...base(`kids-${dept}`, dept === "kids-unisex" ? "Baby + Toddler & Kids" : `Baby + Toddler & Kids + Teenagers ${name}`, dept === "kids-girls" ? "girls" : dept === "kids-boys" ? "boys" : "kids"),
    sizes: rows.map((row) => row.size),
    aliases: { eu: rows.map((row) => String(row.height)) },
    bounds: {
      height: exact(rows.map((row) => row.height)),
      chest: exact(rows.map((row) => row.chest)),
      waist: exact(rows.map((row) => row.waist)),
      hip: exact(rows.map((row) => row.hip)),
    },
    points: true,
    scopes: [
      { group: "tops", variant: `${name} Tops`, leaves: noBra(dept) },
      { group: "bottoms", variant: `${name} Bottoms`, leaves: leafKeysFor(dept, "bottom") },
      { group: "dresses", variant: `${name} Full-body`, leaves: leafKeysFor(dept, "full-body") },
      { group: "outerwear", variant: `${name} Outerwear`, leaves: leafKeysFor(dept, "outerwear") },
    ],
    notes: [
      "Joins the Baby (3M-18M), Toddler & Kids (2A-8A)" + (dept === "kids-unisex" ? "" : ` and Teenagers ${name} (10A-16A)`) + " tables, which are one height scale; the EU size in cm (height) is stored as the eu alias.",
      "'Seat' is stored as hip; weight rows are not stored.",
      ...(dept === "kids-unisex" ? ["Stops at 8A: from 10A the guide prints separate girls' and boys' teen tables."] : []),
    ],
  };
}

const TABLES: OfficialTable[] = [
  M_JEANS, M_ALPHA_BOTTOMS, M_TOPS,
  W_TOPS, W_DRESSES, W_PLUS_TOPS, W_JEANS, W_SKIRTS, W_ALPHA_BOTTOMS,
  kids("kids-girls"), kids("kids-boys"), kids("kids-unisex"),
];

const unmodelled = (sourceTableId: string, sourceTitle: string, audience: Audience, sizingCategory: SizingGroup, reason: string) => ({
  sourceTableId,
  sourceTitle,
  sourceUrl: SOURCE_URL,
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

export const LEVIS: BrandSeed = {
  brandKey: BRAND,
  brandName: "Levi's",
  charts: TABLES.flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [{ departments: ["unisex"], reason: "The guide is split into men, women, teenagers, kids and baby; no unisex adult table." }],
    gaps: [
      { leaves: ["women:top:bra", "kids-girls:top:bra"], reason: "No bra table is published, and Persona does not carry lingerie." },
      { leaves: leafKeysFor("men", "full-body"), reason: "No men's suit, jumpsuit or set table is published." },
      {
        leaves: [...leafKeysFor("men", "footwear"), ...leafKeysFor("women", "footwear"), ...leafKeysFor("kids-girls", "footwear"), ...leafKeysFor("kids-boys", "footwear"), ...leafKeysFor("kids-unisex", "footwear")],
        reason: "The size chart page publishes no footwear table.",
      },
    ],
  },
  unmodelledTables: [
    unmodelled("men-big-tops-a", "Men's Big Tops & Outerwear (LT, 3XL-6XL)", "mens", "tops", "One of two big-size tables behind 'MEN'S BIG TOPS & OUTERWEAR'; the capture does not say which is Big and which is Big & Tall, so neither is stored rather than guessing the fit class."),
    unmodelled("men-big-tops-b", "Men's Big Tops & Outerwear (1XL-6XL)", "mens", "tops", "The second big-size table (1XL-6XL, neck/chest/waist); not stored for the same reason."),
    unmodelled("men-length", "Men's Bottoms - Find your Levi's length", "mens", "bottoms", "Height to inseam 30-38 (a length suggestion), not body measurements."),
    unmodelled("women-length", "Women's Bottoms - Find your Levi's length", "womens", "bottoms", "Height to inseam 28-34 / S-L (a length suggestion), not body measurements."),
    unmodelled("belts", "Women's and Men's Belts", "mens", "bottoms", "Belt size to waist; accessories are not Persona leaves."),
  ],
  sourcesChecked: [
    { url: SOURCE_URL, result: "Men's bottoms (numeric, alpha, length), men's tops and two big tables, women's bottoms (numeric, alpha, length), women's tops and plus, belts, dresses and skirts, teenagers girls/boys, toddler & kids, baby." },
    { url: "https://www.levi.com/GB/en_GB/size-guide", result: "404." },
    { url: "https://www.levi.com/GB/en_GB/", result: "Homepage returned 'Access Denied' to the automated browser; the size chart page itself loaded." },
  ],
};
