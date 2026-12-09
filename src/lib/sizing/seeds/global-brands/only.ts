import { leafKeysFor } from "@/modules/store/mapping/persona-taxonomy";
import { tableCharts, type BrandSeed, type OfficialTable } from "../build";
import { exact } from "../types";

/**
 * ONLY (Bestseller womenswear, with ONLY Carmakoma, ONLY Maternity, Kids ONLY and ONLY Play),
 * transcribed from the brand's own size guide pages:
 *
 *   https://www.only.com/en-gb/content/size-guides/size-guide               women
 *   https://www.only.com/en-gb/only-carmakoma/content/size-guide-plus-size  plus (Carmakoma)
 *   https://www.only.com/en-gb/content/size-guides/size-guide-maternity     maternity
 *   https://www.only.com/en-gb/kids/size-guide-kids                         Kids ONLY girls / boys
 *
 * Captured on 2026-12-05. Each page's only content is one size-guide image, named in the page's own
 * content data (images.only.com/p/media/store-assets-static-2024-w24-update1-smart-widget-contentpage-
 * {on,ock,onm,kon}-sizeguide-en.jpg); the images are saved as evidence and read from there. Every body
 * table is headed "BODY MEASUREMENTS" and prints one number per size, so values are stored as points.
 * ONLY Play has no guide of its own; the site links the women's guide.
 */

const BRAND = "only";
const URL = {
  women: "https://www.only.com/en-gb/content/size-guides/size-guide",
  plus: "https://www.only.com/en-gb/only-carmakoma/content/size-guide-plus-size",
  maternity: "https://www.only.com/en-gb/content/size-guides/size-guide-maternity",
  kids: "https://www.only.com/en-gb/kids/size-guide-kids",
};
const verified = (page: string, sha: string) => ({
  verifiedAt: "2026-12-05",
  status: "verified" as const,
  locale: "en-GB",
  evidenceLocator: `${page} size-guide image (image sha256 prefix ${sha})`,
});
const V = {
  women: verified("ONLY SIZE GUIDE, BODY MEASUREMENTS + SIZE", "e59916ba37935b85"),
  plus: verified("ONLY CARMAKOMA SIZE GUIDE, BODY MEASUREMENTS + SIZE", "1c1638082ba89909"),
  maternity: verified("ONLY MATERNITY SIZE GUIDE, BODY MEASUREMENTS + SIZE", "b5c21ad6498a8b6b"),
  kids: verified("KIDS ONLY SIZE GUIDE, BODY MEASUREMENTS GIRLS / BOYS", "03302518ebc0354e"),
};
const noBra = (leaves: string[]) => leaves.filter((leaf) => !leaf.endsWith(":bra"));

// ---------------------------------------------------------------- women
const WOMEN_SIZES = ["32", "34", "36", "38", "40", "42", "44", "46"];
const WOMEN_BASE = {
  brandKey: BRAND,
  url: URL.women,
  audience: "womens" as const,
  verification: V.women,
  sizes: WOMEN_SIZES,
  bounds: {
    chest: exact([80, 82, 86, 90, 94, 98, 104, 109]),
    waist: exact([63, 65, 69, 73, 77, 81, 87, 92]),
    hip: exact([90, 92, 96, 100, 104, 108, 114, 119]),
  },
  points: true as const,
};
const WOMEN_ALIASES = {
  uk: ["4", "6", "8", "10", "12", "14", "16", "18"],
  us: ["0", "2", "4", "6", "8", "10", "12", "14"],
  alpha: ["XXS", "XS", "S", "M", "L", "L-XL", "XL-XXL", "XXL"],
};
const WOMEN_NOTES = [
  "Sizes are the guide's EU column; UK, US and the 'Size' column are aliases as printed (EU 42 = 'L-XL', EU 44 = 'XL-XXL').",
  "The last row (XXXL: chest 116, waist 100, hip 126) prints no EU, UK, US or jeans size and is not stored.",
];

const WOMEN: OfficialTable = {
  ...WOMEN_BASE,
  sourceTableId: "women",
  title: "Size Guide - Body Measurements",
  aliases: WOMEN_ALIASES,
  scopes: [
    { group: "tops", variant: "Women Tops", leaves: noBra(leafKeysFor("women", "top")) },
    { group: "dresses", variant: "Women Full-body", leaves: leafKeysFor("women", "full-body") },
    { group: "outerwear", variant: "Women Outerwear", leaves: leafKeysFor("women", "outerwear") },
  ],
  notes: WOMEN_NOTES,
};

const WOMEN_BOTTOMS: OfficialTable = {
  ...WOMEN_BASE,
  sourceTableId: "women-bottoms",
  title: "Size Guide - Body Measurements (with Jeans size)",
  aliases: {
    ...WOMEN_ALIASES,
    numeric: ["25", "26", ["27", "28"], "29", ["30", "31"], ["32", "33"], ["34", "35"], "36"],
  },
  scopes: [{ group: "bottoms", variant: "Women Bottoms", leaves: leafKeysFor("women", "bottom") }],
  notes: [
    ...WOMEN_NOTES,
    "The 'Jeans size' column (inch waist, 25 ... 36, some rows printed as pairs '27-28') is stored as the numeric alias, both numbers of a pair on that row.",
    "The LEG LENGTH GUIDE (length 28\" ... 38\" = leg 69 ... 94 cm for height 160 ... 185) grades jeans lengths, not sizes, and is not stored.",
  ],
};

const PLUS: OfficialTable = {
  brandKey: BRAND,
  sourceTableId: "carmakoma-plus",
  title: "ONLY Carmakoma Size Guide - Body Measurements",
  url: URL.plus,
  audience: "womens",
  verification: V.plus,
  applicability: { fitClass: "Plus" },
  sizes: ["42", "44", "46", "48", "50", "52", "54"],
  aliases: {
    uk: ["14", "16", "18", "20", "22", "24", "26"],
    us: ["10", "12", "14", "16", "18", "20", "22"],
  },
  bounds: {
    chest: exact([102, 108, 113, 118, 124, 130, 136]),
    waist: exact([87, 93, 98, 103, 109, 115, 121]),
    hip: exact([111, 117, 122, 127, 133, 139, 145]),
  },
  points: true,
  scopes: [
    { group: "tops", variant: "Women Plus Tops", leaves: noBra(leafKeysFor("women", "top")) },
    { group: "dresses", variant: "Women Plus Full-body", leaves: leafKeysFor("women", "full-body") },
    { group: "outerwear", variant: "Women Plus Outerwear", leaves: leafKeysFor("women", "outerwear") },
    { group: "bottoms", variant: "Women Plus Bottoms", leaves: leafKeysFor("women", "bottom") },
  ],
  notes: [
    "Sizes are the EU column (42-54); UK and US are aliases.",
    "The 'SIZE' column gives each alpha size to two EU sizes (S = 42/44, M = 46/48, L = 50/52, XL = 54), so alpha is not stored.",
  ],
};

const MATERNITY: OfficialTable = {
  brandKey: BRAND,
  sourceTableId: "maternity",
  title: "ONLY Maternity Size Guide - Body Measurements",
  url: URL.maternity,
  audience: "womens",
  verification: V.maternity,
  applicability: { fitClass: "Maternity" },
  sizes: ["32", "34", "36", "38", "40", "42", "44", "46"],
  aliases: {
    uk: ["4", "6", "8", "10", "12", "14", "16", "18"],
    us: ["0", "2", "4", "6", "8", "10", "12", "14"],
    alpha: ["XXS", "XS", "S", "M", "L", "XL", "XXL", "XXXL"],
  },
  bounds: {
    chest: exact([83, 85, 89, 93, 99, 105, 112, 119]),
    waist: exact([67, 69, 73, 77, 83, 89, 96, 103]),
    hip: exact([89, 91, 95, 99, 105, 111, 118, 125]),
  },
  points: true,
  scopes: [
    { group: "tops", variant: "Women Maternity Tops", leaves: noBra(leafKeysFor("women", "top")) },
    { group: "dresses", variant: "Women Maternity Full-body", leaves: leafKeysFor("women", "full-body") },
    { group: "outerwear", variant: "Women Maternity Outerwear", leaves: leafKeysFor("women", "outerwear") },
    { group: "bottoms", variant: "Women Maternity Bottoms", leaves: leafKeysFor("women", "bottom") },
  ],
  notes: ["Sizes are the EU column; UK, US and 'SIZE' are aliases."],
};

// ---------------------------------------------------------------- kids
type KidRow = [height: string, age: string, chest: number, waist: number, hip: number, leg: number];
const SHARED: KidRow[] = [
  ["80", "1", 49.5, 48.75, 50, 31.25],
  ["86", "1.5", 50.75, 49.75, 51.5, 34.5],
  ["92", "2", 52.5, 50.5, 53, 38],
  ["98", "3", 54.25, 52.5, 56, 41],
  ["104", "4", 56, 54.5, 60, 45.5],
  ["110", "5", 58, 55, 62, 49],
  ["116", "6", 60.5, 56, 64, 52],
  ["122", "7", 63, 57, 66, 56],
];
const GIRLS: KidRow[] = [
  ...SHARED,
  ["128", "8", 65, 58, 70, 60],
  ["135", "9", 68, 59.75, 73.5, 63],
  ["140", "10", 72, 61.5, 77, 66],
  ["146", "11", 75, 63, 80.5, 69],
  ["152", "12", 78, 65.5, 84, 72],
  ["158", "13", 80.5, 66.25, 86, 75],
  ["164", "14", 82.5, 67, 88, 78],
];
const BOYS: KidRow[] = [
  ...SHARED,
  ["128", "8", 64, 59, 68, 59.25],
  ["135", "9", 67.5, 61.25, 71, 62.25],
  ["140", "10", 71, 63.5, 74.25, 65],
  ["146", "11", 74.5, 65.75, 77.5, 67.75],
  ["152", "12", 78, 68, 81, 70.5],
  ["158", "13", 82, 70.5, 85, 73.5],
  ["164", "14", 86, 73, 89, 76.25],
  ["170", "15", 88.75, 74.5, 91.5, 79],
  ["176", "16", 91.5, 76.25, 94, 82],
];

function kids(dept: "kids-girls" | "kids-boys"): OfficialTable {
  const girls = dept === "kids-girls";
  const rows = girls ? GIRLS : BOYS;
  const name = girls ? "Girls" : "Boys";
  return {
    brandKey: BRAND,
    sourceTableId: `kids-${girls ? "girls" : "boys"}`,
    title: `Kids ONLY Size Guide - Body Measurements ${girls ? "Girls" : "Boys"}`,
    url: URL.kids,
    audience: girls ? "girls" : "boys",
    verification: V.kids,
    sizes: rows.map((row) => row[0]),
    aliases: { age: rows.map((row) => `${row[1]}Y`) },
    bounds: {
      height: exact(rows.map((row) => Number(row[0]))),
      chest: exact(rows.map((row) => row[2])),
      waist: exact(rows.map((row) => row[3])),
      hip: exact(rows.map((row) => row[4])),
      inseam: exact(rows.map((row) => row[5])),
    },
    points: true,
    scopes: [
      { group: "tops", variant: `${name} Tops`, leaves: noBra(leafKeysFor(dept, "top")) },
      { group: "bottoms", variant: `${name} Bottoms`, leaves: leafKeysFor(dept, "bottom") },
      { group: "dresses", variant: `${name} Full-body`, leaves: leafKeysFor(dept, "full-body") },
      { group: "outerwear", variant: `${name} Outerwear`, leaves: leafKeysFor(dept, "outerwear") },
    ],
    notes: [
      "Sizes are the printed 'Height in CM' (stored as a height point); 'Age/Years' is the age alias (printed 1, 1,5, 2 ...; stored as 1Y, 1.5Y, 2Y ...).",
      "The 9-year row is printed with height 135 (not 134) and is stored as printed.",
      "'Leg in CM' (crotch to floor along the inside leg) is stored as inseam.",
    ],
  };
}

export const ONLY: BrandSeed = {
  brandKey: BRAND,
  brandName: "ONLY",
  charts: [WOMEN, WOMEN_BOTTOMS, PLUS, MATERNITY, kids("kids-girls"), kids("kids-boys")].flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [
      { departments: ["men", "unisex"], reason: "ONLY is womenswear and kidswear; its menswear line ONLY & SONS is a separate brand with its own guide." },
    ],
    gaps: [
      { leaves: ["women:top:bra", "kids-girls:top:bra"], reason: "Persona does not carry lingerie." },
      {
        leaves: [...leafKeysFor("women", "footwear"), ...leafKeysFor("kids-girls", "footwear"), ...leafKeysFor("kids-boys", "footwear")],
        reason: "The SHOE SIZE table is an EU/UK/US conversion (EU 35-43) with no foot length; kids have no shoe table.",
      },
      {
        leaves: [
          ...leafKeysFor("kids-unisex", "top"),
          ...leafKeysFor("kids-unisex", "bottom"),
          ...leafKeysFor("kids-unisex", "full-body"),
          ...leafKeysFor("kids-unisex", "outerwear"),
          ...leafKeysFor("kids-unisex", "footwear"),
        ],
        reason: "The kids guide prints separate Girls and Boys tables; there is no unisex kids table.",
      },
    ],
  },
  unmodelledTables: [
    {
      sourceTableId: "leg-length-guide",
      sourceTitle: "Leg Length Guide",
      sourceUrl: URL.women,
      audience: "womens",
      sizingCategory: "bottoms",
      applicability: {},
      decidingMeasurements: [],
      coversLeaves: [],
      expectedLabels: {},
      verification: V.women,
      state: "unsupported",
      reason: "Length 28\"-38\" against leg 69-94 cm and height 160-185 cm: a jeans length grading, not a size table (same on the Carmakoma and Maternity guides).",
    },
    {
      sourceTableId: "shoe-size",
      sourceTitle: "Shoe Size",
      sourceUrl: URL.women,
      audience: "womens",
      sizingCategory: "footwear",
      applicability: {},
      decidingMeasurements: [],
      coversLeaves: [],
      expectedLabels: {},
      verification: V.women,
      state: "unsupported",
      reason: "EU 35-43 to UK 2-10 / US 5-11.5 conversion only; no foot length.",
    },
  ],
  sourcesChecked: [
    { url: URL.women, result: "Women body measurements EU 32-46 (+XXXL) with UK/US/alpha/jeans size; leg length guide; shoe conversion." },
    { url: URL.plus, result: "Carmakoma EU 42-54 with UK/US/alpha; leg length guide; shoe conversion." },
    { url: URL.maternity, result: "Maternity EU 32-46 with UK/US/alpha; leg length guide; shoe conversion." },
    { url: URL.kids, result: "Kids ONLY girls (80-164) and boys (80-176) body measurements with age." },
  ],
};
