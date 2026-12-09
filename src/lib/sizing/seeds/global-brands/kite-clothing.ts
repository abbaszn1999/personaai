import { leafKeysFor } from "@/modules/store/mapping/persona-taxonomy";
import type { SizingGroup } from "@/lib/sizing/measurements";
import { tableCharts, type BrandSeed, type OfficialTable } from "../build";
import { exact, type SeedBound } from "../types";

/**
 * Kite (organic childrenswear and womenswear), transcribed from the brand's own size page.
 *
 *   https://kite-clothing.co.uk/pages/size-charts
 *
 * Captured in a real browser on 2026-12-04. The children's measurements are one age scale: a shared
 * table from Newborn to 7y, then separate "Older Girls" and "Older Boys" tables from 8y. Each
 * department's chart joins the shared rows with its own older rows, so a garment sold 5y-10/11y is
 * one chart. Womenswear prints UK 6-20 with EU/US and body ranges.
 */

const BRAND = "kite_clothing";
const SOURCE_URL = "https://kite-clothing.co.uk/pages/size-charts";
const VERIFIED = {
  verifiedAt: "2026-12-04",
  status: "verified" as const,
  locale: "en-GB",
  evidenceLocator: "Kite 'Sizing' page tables (capture sha256 prefix 7351c0e870243952)",
};

const ranges = (...values: [number, number][]): SeedBound[] => values;

interface KidRow {
  age: string | string[];
  height: number;
  chest: number;
  waist: number;
  hip: number;
}

const SHARED: KidRow[] = [
  { age: "Newborn", height: 50, chest: 36, waist: 36, hip: 34 },
  { age: "1m", height: 56, chest: 38.5, waist: 39, hip: 37 },
  { age: "0-3m", height: 62, chest: 43, waist: 43, hip: 42 },
  { age: "3-6m", height: 68, chest: 45.5, waist: 45, hip: 45 },
  { age: "6-9m", height: 74, chest: 47, waist: 46.5, hip: 47.5 },
  { age: "9-12m", height: 80, chest: 49.5, waist: 49, hip: 50 },
  { age: "12-18m", height: 86, chest: 51, waist: 50, hip: 51.5 },
  { age: ["18-24m", "2y"], height: 92, chest: 52.5, waist: 50.5, hip: 53 },
  { age: "3y", height: 98, chest: 54, waist: 52.5, hip: 56 },
  { age: "4y", height: 104, chest: 56, waist: 54.5, hip: 60 },
  { age: "5y", height: 110, chest: 58, waist: 55, hip: 62 },
  { age: "6y", height: 116, chest: 60.5, waist: 56, hip: 64 },
  { age: "7y", height: 122, chest: 63, waist: 57, hip: 66 },
];

const OLDER_GIRLS: KidRow[] = [
  { age: "8y", height: 128, chest: 65, waist: 58, hip: 70 },
  { age: "9y", height: 134, chest: 68, waist: 60, hip: 73.5 },
  { age: "10-11y", height: 146, chest: 75, waist: 63.5, hip: 80.5 },
  { age: "12-13y", height: 158, chest: 80, waist: 66, hip: 86 },
];

const OLDER_BOYS: KidRow[] = [
  { age: "8y", height: 128, chest: 64, waist: 59, hip: 68 },
  { age: "9y", height: 134, chest: 67.5, waist: 61, hip: 71 },
  { age: "10-11y", height: 146, chest: 74.5, waist: 66, hip: 77.5 },
  { age: "12-13y", height: 158, chest: 82, waist: 70.5, hip: 85 },
];

type Dept = "kids-girls" | "kids-boys" | "kids-unisex";

function kids(dept: Dept): OfficialTable {
  const rows = dept === "kids-girls" ? [...SHARED, ...OLDER_GIRLS] : dept === "kids-boys" ? [...SHARED, ...OLDER_BOYS] : SHARED;
  const name = dept === "kids-girls" ? "Girls" : dept === "kids-boys" ? "Boys" : "Baby";
  return {
    brandKey: BRAND,
    sourceTableId: `sizing-${dept}`,
    title: dept === "kids-unisex" ? "Sizing (Newborn-7y)" : `Sizing (Newborn-7y) + Older ${name}`,
    url: SOURCE_URL,
    audience: dept === "kids-girls" ? "girls" : dept === "kids-boys" ? "boys" : "kids",
    verification: VERIFIED,
    sizes: rows.map((row) => String(row.height)),
    aliases: { age: rows.map((row) => row.age) },
    bounds: {
      height: exact(rows.map((row) => row.height)),
      chest: exact(rows.map((row) => row.chest)),
      waist: exact(rows.map((row) => row.waist)),
      hip: exact(rows.map((row) => row.hip)),
    },
    points: true,
    scopes: [
      { group: "tops", variant: `${name} Tops`, leaves: leafKeysFor(dept, "top").filter((leaf) => !leaf.endsWith(":bra")) },
      { group: "bottoms", variant: `${name} Bottoms`, leaves: leafKeysFor(dept, "bottom") },
      { group: "dresses", variant: `${name} Full-body`, leaves: leafKeysFor(dept, "full-body") },
      { group: "outerwear", variant: `${name} Outerwear`, leaves: leafKeysFor(dept, "outerwear") },
    ],
    notes: [
      "Sizes are keyed on height in cm (one point per size); the printed age is the age alias ('18-24m / 2y' carries both).",
      ...(dept === "kids-unisex"
        ? ["Stops at 7y: from 8y the page prints separate Older Girls and Older Boys tables."]
        : [`Rows Newborn-7y come from the shared table; 8y-12-13y from the 'Older ${name}' table.`]),
      "The Neonatal and Premature range rows print weight only (1.5-3.4 kg) and are not stored. Weight is not a chart measurement.",
    ],
  };
}

const WOMEN: OfficialTable = {
  brandKey: BRAND,
  sourceTableId: "womenswear",
  title: "Womenswear",
  url: SOURCE_URL,
  audience: "womens",
  verification: VERIFIED,
  sizes: ["6", "8", "10", "12", "14", "16", "18", "20"],
  aliases: {
    eu: ["34", "36", "38", "40", "42", "44", "46", "48"],
    us: ["2", "4", "6", "8", "10", "12", "14", "16"],
  },
  bounds: {
    chest: ranges([75, 79], [80, 84], [85, 89], [90, 94], [95, 99], [100, 104], [105, 110], [111, 115]),
    waist: ranges([57, 61], [62, 66], [67, 71], [72, 76], [77, 81], [82, 86], [87, 92], [93, 97]),
    hip: ranges([83, 87], [88, 92], [93, 97], [98, 102], [103, 107], [108, 113], [114, 119], [120, 123]),
  },
  scopes: [
    { group: "tops", variant: "Women Tops", leaves: leafKeysFor("women", "top").filter((leaf) => leaf !== "women:top:bra") },
    { group: "bottoms", variant: "Women Bottoms", leaves: leafKeysFor("women", "bottom") },
    { group: "dresses", variant: "Women Full-body", leaves: leafKeysFor("women", "full-body") },
    { group: "outerwear", variant: "Women Outerwear", leaves: leafKeysFor("women", "outerwear") },
  ],
  notes: [
    "The XS-XL column is a separate overlay beside the rows with no row structure (its cells do not line up with UK sizes), so no alpha alias is stored.",
  ],
};

const unmodelled = (sourceTableId: string, sourceTitle: string, audience: "kids" | "womens", sizingCategory: SizingGroup, reason: string) => ({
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

export const KITE_CLOTHING: BrandSeed = {
  brandKey: BRAND,
  brandName: "Kite",
  charts: [kids("kids-girls"), kids("kids-boys"), kids("kids-unisex"), WOMEN].flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [{ departments: ["men", "unisex"], reason: "Kite sells baby, girls, boys and women only; no men's or unisex adult table." }],
    gaps: [
      { leaves: ["women:top:bra", "kids-girls:top:bra"], reason: "No bra table is published, and Persona does not carry lingerie." },
      {
        leaves: [...leafKeysFor("women", "footwear"), ...leafKeysFor("kids-girls", "footwear"), ...leafKeysFor("kids-boys", "footwear"), ...leafKeysFor("kids-unisex", "footwear")],
        reason: "No shoe table is published; the socks table gives sock lengths by age, not foot length.",
      },
    ],
  },
  unmodelledTables: [
    unmodelled("baby-sleeping-bags", "Baby Sleeping Bags", "kids", "dresses", "0-6m / 6-18m / 18-36m by height and minimum weight; sleeping bags are not a Persona leaf."),
    unmodelled("socks", "Socks 0-13 years", "kids", "footwear", "Age to UK/EU/US shoe range and sock foot length (8-19.5 cm); a sock-length table, not a foot measurement."),
    unmodelled("tights", "Tights", "womens", "bottoms", "S/M/L by height and UK size; hosiery is not a Persona leaf."),
  ],
  sourcesChecked: [{ url: SOURCE_URL, result: "Children (Newborn-7y), Older Girls, Older Boys, Baby Sleeping Bags, Socks, Womenswear, Tights." }],
};
