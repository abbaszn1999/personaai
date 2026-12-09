import { leafKeysFor, type PersonaDepartmentId } from "@/modules/store/mapping/persona-taxonomy";
import type { SizingGroup } from "@/lib/sizing/measurements";
import type { Audience } from "@/lib/sizing/keys";
import { tableCharts, type BrandSeed, type OfficialTable } from "../build";
import { exact, type SeedBound } from "../types";

/**
 * Geox (shoes and apparel for women, men and kids), transcribed from the brand's own size guide.
 *
 *   https://www.geox.com/en-GB/faq/help_center/size_guide/g1.html
 *
 * Captured in a real browser on 2026-12-04. Tabs Woman / Man / Girl-Boy / Baby, each with Shoes,
 * Apparel and Accessories. Shoe tables print foot length in cm per EU size ("stand on a sheet of
 * paper ... measure the distance in cm"); apparel tables print body chest/waist/hip ranges.
 */

const BRAND = "geox";
const SOURCE_URL = "https://www.geox.com/en-GB/faq/help_center/size_guide/g1.html";
const VERIFIED = {
  verifiedAt: "2026-12-04",
  status: "verified" as const,
  locale: "en-GB",
  evidenceLocator: "Size Guide tabs (capture sha256 prefix f64da811bf4b4d9d)",
};

const r = (...cells: string[]): SeedBound[] =>
  cells.map((cell) => {
    const [lo, hi = lo] = cell.split("-").map(Number);
    return [lo, hi] as [number, number];
  });
const apparelLeaves = (dept: PersonaDepartmentId) => [
  { group: "tops" as const, leaves: leafKeysFor(dept, "top").filter((leaf) => !leaf.endsWith(":bra")) },
  { group: "bottoms" as const, leaves: leafKeysFor(dept, "bottom") },
  { group: "dresses" as const, leaves: leafKeysFor(dept, "full-body") },
  { group: "outerwear" as const, leaves: leafKeysFor(dept, "outerwear") },
];
const shoeLeaves = (dept: PersonaDepartmentId) => leafKeysFor(dept, "footwear").filter((leaf) => !leaf.endsWith(":sock"));

const base = (sourceTableId: string, title: string, audience: Audience) => ({
  brandKey: BRAND,
  sourceTableId,
  title,
  url: SOURCE_URL,
  audience,
  verification: VERIFIED,
});

// ---------------------------------------------------------------- women

const W_SHOES: OfficialTable = {
  ...base("woman-shoes", "Woman - Shoes", "womens"),
  sizes: ["34", "34.5", "35", "35.5", "36", "36.5", "37", "37.5", "38", "38.5", "39", "39.5", "40", "40.5", "41", "42", "43"],
  aliases: {
    us: ["4", "4.5", "5", "5.5", "6", "6.5", "7", "7.5", "8", "8.5", "9", "9.5", "10", "10.3", "10.5", "11", "12.5"],
    uk: ["1.5", "2", "2.5", "2.75", "3", "3.5", "4", "4.5", "5", "5.5", "6", "6.5", "7", "7.3", "7.5", "8", "10"],
  },
  bounds: { foot_length: exact([22, 22.4, 22.7, 23, 23.4, 23.7, 24, 24.4, 24.7, 25, 25.4, 25.7, 26, 26.4, 26.7, 27.3, 28]) },
  points: true,
  scopes: [{ group: "footwear", variant: "Women Shoes", leaves: shoeLeaves("women") }],
  notes: ["Sizes are EU; half sizes are printed '34 ½' and stored as '34.5'. US and UK are stored as printed (including US 10.3 / UK 7.3 and UK 2.75)."],
};

const W_ALPHA: OfficialTable = {
  ...base("woman-apparel-alpha", "Woman - Apparel (XXS-3XL)", "womens"),
  sizes: ["XXS", "XS", "S", "M", "L", "XL", "XXL", "3XL"],
  bounds: {
    chest: r("82-86", "87-91", "92-96", "97-101", "102-106", "107-111", "111-115", "115-118"),
    waist: r("61-65", "66-70", "71-75", "76-80", "81-85", "86-90", "91-95", "96-100"),
    hip: r("86-90", "91-95", "96-100", "101-105", "106-110", "111-115", "116-120", "121-125"),
  },
  scopes: apparelLeaves("women").map((scope) => ({ ...scope, variant: "Women Apparel (Alpha)" })),
};

const W_ITALIAN: OfficialTable = {
  ...base("woman-apparel-italian", "Woman - Apparel (Italian sizes)", "womens"),
  sizes: ["36", "38", "40", "42", "44", "46", "48", "50", "52", "54"],
  aliases: { us: ["0", "2", "4", "6", "8", "10", "12", "14", "16", "18"] },
  bounds: {
    chest: r("79-83", "84-87", "88-91", "92-95", "96-99", "100-103", "104-107", "108-111", "112-115", "116-118"),
    waist: r("57-61", "62-66", "67-70", "71-74", "75-78", "79-82", "83-86", "87-91", "92-96", "97-101"),
    hip: r("83-87", "88-91", "92-95", "96-99", "100-103", "104-107", "108-111", "112-116", "117-121", "122-126"),
  },
  scopes: apparelLeaves("women").map((scope) => ({ ...scope, variant: "Women Apparel (Italian)" })),
  notes: ["Sizes are Italian; USA is stored as the us alias."],
};

// ---------------------------------------------------------------- men

const M_SHOES: OfficialTable = {
  ...base("man-shoes", "Man - Shoes", "mens"),
  sizes: ["39", "40", "41", "41.5", "42", "42.5", "43", "43.5", "44", "45", "46", "47", "48"],
  aliases: {
    us: ["6", "7", "8", "8.5", "9", "9.5", "10", "10.5", "11", "12", "12.5", "13", "14"],
    uk: ["6", "6.5", "7", "7.5", "8", "8.5", "9", "9.5", "10", "10.5", "11", "12", "13"],
  },
  bounds: { foot_length: exact([25.1, 25.7, 26.3, 26.6, 27, 27.3, 27.7, 28, 28.4, 29.1, 29.8, 30.4, 31]) },
  points: true,
  scopes: [{ group: "footwear", variant: "Men Shoes", leaves: shoeLeaves("men") }],
  notes: ["Sizes are EU; half sizes stored as '41.5'. The separate table for the Medos, Capitale and Bexford lines is not stored (line-specific)."],
};

const M_ALPHA: OfficialTable = {
  ...base("man-apparel-alpha", "Man - Apparel (S-4XL)", "mens"),
  sizes: ["S", "M", "L", "XL", "XXL", "3XL", "4XL"],
  bounds: {
    chest: r("92-95", "96-99", "100-104", "105-111", "112-118", "119-125", "126-131"),
    waist: r("80-83", "84-87", "88-92", "93-99", "100-106", "107-113", "114-120"),
    hip: r("86-99", "100-103", "104-108", "109-115", "116-122", "123-129", "130-136"),
  },
  scopes: apparelLeaves("men").map((scope) => ({ ...scope, variant: "Men Apparel (Alpha)" })),
  notes: ["S hip is printed 86-99 (a wider span than the other sizes); stored as printed."],
};

const M_ITALIAN: OfficialTable = {
  ...base("man-apparel-italian", "Man - Apparel (Italian sizes)", "mens"),
  sizes: ["46", "48", "50", "52", "54", "56", "58", "60", "62", "64"],
  aliases: { us: ["36", "38", "40", "42", "44", "46", "48", "50", "52", "54"] },
  bounds: {
    chest: r("92-95", "96-99", "100-103", "104-107", "108-111", "112-115", "116-119", "120-123", "124-127", "127-130"),
    waist: r("80-83", "84-87", "88-91", "92-95", "96-100", "101-106", "107-111", "112-116", "117-121", "122-126"),
    hip: r("96-99", "100-103", "104-107", "108-111", "112-115", "116-119", "120-123", "124-127", "128-131", "132-135"),
  },
  scopes: apparelLeaves("men").map((scope) => ({ ...scope, variant: "Men Apparel (Italian)" })),
  notes: ["Sizes are Italian; USA is stored as the us alias."],
};

// ---------------------------------------------------------------- kids

function kidsApparel(dept: "kids-girls" | "kids-boys"): OfficialTable {
  const girls = dept === "kids-girls";
  return {
    ...base(girls ? "girl-apparel" : "boy-apparel", girls ? "Girl - Apparel" : "Boy - Apparel", girls ? "girls" : "boys"),
    sizes: ["4 Y", "6 Y", "8 Y", "10 Y", "12 Y", "14 Y"],
    aliases: { age: ["4 Years", "6 Years", "8 Years", "10 Years", "12 Years", "14 Years"] },
    bounds: {
      height: exact([108, 118, 130, 142, 152, 164]),
      chest: girls ? r("58-63", "64-69", "70-73", "74-79", "80-85", "86-90") : r("58-63", "64-69", "70-73", "74-77", "78-83", "84-88"),
      waist: girls ? r("54-56", "57-61", "62-65", "66-69", "70-73", "74-78") : r("54-56", "57-60", "61-63", "64-66", "67-69", "70-74"),
      hip: girls ? r("62-67", "68-71", "72-77", "78-83", "84-89", "90-94") : r("62-67", "68-71", "72-77", "78-81", "82-87", "88-92"),
      inseam: exact([47.5, 53, 60, 67, 72, 76]),
    },
    scopes: apparelLeaves(dept).map((scope) => ({ ...scope, variant: girls ? "Girls Apparel" : "Boys Apparel" })),
    notes: ["Sizes are the Italian kids sizes as printed ('4 Y' ...); 'Leg length' is stored as inseam."],
  };
}

const KID_SIZES = ["15", "16", "17", "18", "19", "20", "21", "22", "23", "24", "25", "26", "27", "28", "29", "30", "31", "32", "33", "34", "35", "36", "37", "38", "39", "40", "41", "42", "43", "44"];
const KID_FOOT = [9, 9.7, 10.4, 11, 11.7, 12.4, 13, 13.7, 14.4, 15, 15.7, 16.4, 17, 17.7, 18.4, 19, 19.7, 20.4, 21, 21.7, 22.4, 23, 23.7, 24.4, 25, 25.7, 26.4, 27, 27.7, 28.4];

function kidsShoes(dept: "kids-girls" | "kids-boys" | "kids-unisex"): OfficialTable {
  return {
    ...base(`kids-shoes-${dept}`, "Baby (EU 15-28) and Girl-Boy (EU 24-44) - Shoes", dept === "kids-girls" ? "girls" : dept === "kids-boys" ? "boys" : "kids"),
    sizes: KID_SIZES,
    bounds: { foot_length: exact(KID_FOOT) },
    points: true,
    scopes: [{ group: "footwear", variant: dept === "kids-girls" ? "Girls Shoes" : dept === "kids-boys" ? "Boys Shoes" : "Kids Shoes", leaves: shoeLeaves(dept) }],
    notes: [
      "Joins the Baby (EU 15-28) and Girl-Boy (EU 24-44) shoe tables on the EU size; the five shared sizes (EU 24-28) print the same foot length in both.",
      "US and UK are not stored: both tables restart their US/UK numbering (US 13 then 1, 2 ...), so the same number means different feet.",
    ],
  };
}

const TABLES: OfficialTable[] = [
  W_SHOES, W_ALPHA, W_ITALIAN,
  M_SHOES, M_ALPHA, M_ITALIAN,
  kidsApparel("kids-girls"), kidsApparel("kids-boys"),
  kidsShoes("kids-girls"), kidsShoes("kids-boys"), kidsShoes("kids-unisex"),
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

export const GEOX: BrandSeed = {
  brandKey: BRAND,
  brandName: "Geox",
  charts: TABLES.flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [{ departments: ["unisex"], reason: "The guide is split into Woman, Man, Girl-Boy and Baby; no unisex adult table." }],
    gaps: [
      { leaves: ["women:top:bra", "kids-girls:top:bra"], reason: "No bra table is published, and Persona does not carry lingerie." },
      {
        leaves: ["women:footwear:sock", "men:footwear:sock", "kids-girls:footwear:sock", "kids-boys:footwear:sock", "kids-unisex:footwear:sock"],
        reason: "Sock tables map S/M/L or ranges to shoe sizes and sock lengths, not a single foot length per label.",
      },
      {
        leaves: [...leafKeysFor("kids-unisex", "top"), ...leafKeysFor("kids-unisex", "bottom"), ...leafKeysFor("kids-unisex", "full-body"), ...leafKeysFor("kids-unisex", "outerwear")],
        reason: "The Baby tab prints shoes and accessories only; kids apparel is the Girl and Boy tables from 4 years.",
      },
    ],
  },
  unmodelledTables: [
    unmodelled("man-shoes-medos-capitale-bexford", "Man - Shoes (only for Medos, Capitale and Bexford lines)", "mens", "footwear", "EU 39-46 with its own foot lengths for three named lines; Persona has no line-level leaf, so the general men's table serves the footwear leaves."),
    unmodelled("woman-socks", "Woman - Socks", "womens", "footwear", "Three sock sizes as EU/UK/US ranges and cm spans; not one foot length per label."),
    unmodelled("man-socks", "Man - Socks", "mens", "footwear", "Three sock sizes as EU/UK/US ranges and cm spans; not one foot length per label."),
    unmodelled("baby-accessories", "Baby - Accessories (S/M/L)", "kids", "footwear", "S/M/L mapped to EU 18-23 shoe ranges; no measurement."),
    unmodelled("belts", "Woman / Man - Belts", "mens", "bottoms", "Belt lengths 80-110 cm; accessories are not Persona leaves."),
  ],
  sourcesChecked: [
    { url: SOURCE_URL, result: "Woman, Man, Girl-Boy and Baby tabs: shoes (foot length), apparel (alpha and Italian), socks, belts." },
    { url: "https://www.geox.com/en-GB/size-guide", result: "404; the guide lives under /faq/help_center/size_guide/." },
  ],
};
