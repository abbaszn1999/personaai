import { leafKeysFor } from "@/modules/store/mapping/persona-taxonomy";
import type { SeedBound } from "../types";
import { tableCharts, type BrandSeed, type OfficialTable } from "../build";

/**
 * Angel & Rocket (childrenswear), transcribed from the brand's own size guide.
 *
 *   https://www.angelandrocket.com/pages/size-guide
 *
 * Captured in a real browser on 2026-12-04. The guide is one table keyed on height (62-168 cm) with
 * two label columns, "Dual Size" (0-3 mths ... 15-16 yrs) and "Single Size" (2 yrs ... 16 yrs), and
 * prints "—" where a row has no label in one of them. Because an alias system must cover every row,
 * each label column becomes its own chart over the rows it labels; the body values are shared.
 *
 * From 12 yrs the waist is printed separately for girls and boys, so the girls' and boys' charts
 * each take their own value; the baby & toddler (kids-unisex) charts leave those waists empty.
 */

const BRAND = "angel_rocket";
const SOURCE_URL = "https://www.angelandrocket.com/pages/size-guide";
const VERIFIED = {
  verifiedAt: "2026-12-04",
  status: "verified" as const,
  locale: "en-GB",
  evidenceLocator: "Size guide table (Dual Size / Single Size / Height / Chest / Waist / Weight), cm view (capture sha256 prefix bd77fef276f751ff)",
};

interface SourceRow {
  dual: string | null;
  single: string | null;
  height: number;
  chest: number | null;
  /** One waist, or [girls, boys] where the guide splits it. */
  waist: number | [number, number] | null;
}

const ROWS: SourceRow[] = [
  { dual: "0-3 mths", single: null, height: 62, chest: null, waist: null },
  { dual: "3-6 mths", single: null, height: 68, chest: null, waist: null },
  { dual: "6-9 mths", single: null, height: 74, chest: null, waist: null },
  { dual: "9-12 mths", single: null, height: 80, chest: null, waist: null },
  { dual: "12-18 mths", single: null, height: 86, chest: 51, waist: 51 },
  { dual: "18-24 mths", single: "2 yrs", height: 92, chest: 53, waist: 52 },
  { dual: "2-3 yrs", single: "3 yrs", height: 98, chest: 55, waist: 53 },
  { dual: "3-4 yrs", single: "4 yrs", height: 104, chest: 57, waist: 54 },
  { dual: "4-5 yrs", single: "5 yrs", height: 110, chest: 59, waist: 55 },
  { dual: "5-6 yrs", single: "6 yrs", height: 116, chest: 61, waist: 57 },
  { dual: null, single: "7 yrs", height: 122, chest: 63, waist: 58 },
  { dual: "7-8 yrs", single: "8 yrs", height: 128, chest: 66, waist: 59 },
  { dual: null, single: "9 yrs", height: 134, chest: 69, waist: 61 },
  { dual: "9-10 yrs", single: "10 yrs", height: 140, chest: 72, waist: 62 },
  { dual: null, single: "11 yrs", height: 146, chest: 75, waist: 63 },
  { dual: "11-12 yrs", single: "12 yrs", height: 152, chest: 79, waist: [64, 68] },
  { dual: null, single: "13 yrs", height: 158, chest: 83, waist: [66, 70] },
  { dual: "13-14 yrs", single: "14 yrs", height: 164, chest: 87, waist: [69, 73] },
  { dual: null, single: "15 yrs", height: 166, chest: 89, waist: [71, 77] },
  { dual: "15-16 yrs", single: "16 yrs", height: 168, chest: 93, waist: [73, 81] },
];

type Dept = "kids-girls" | "kids-boys" | "kids-unisex";
type Column = "dual" | "single";

const point = (value: number | null): SeedBound => (value === null ? null : [value, value]);
const waistFor = (row: SourceRow, dept: Dept): SeedBound => {
  if (!Array.isArray(row.waist)) return point(row.waist);
  if (dept === "kids-unisex") return null;
  return point(dept === "kids-girls" ? row.waist[0] : row.waist[1]);
};

function chart(dept: Dept, column: Column): OfficialTable {
  const rows = ROWS.filter((row) => row[column] !== null);
  const name = dept === "kids-girls" ? "Girls" : dept === "kids-boys" ? "Boys" : "Baby & Toddler";
  const variant = `${name}${column === "dual" ? " Dual Size" : ""}`;
  return {
    brandKey: BRAND,
    sourceTableId: `size-guide-${column}-${dept}`,
    title: "Size guide",
    url: SOURCE_URL,
    audience: dept === "kids-girls" ? "girls" : dept === "kids-boys" ? "boys" : "kids",
    verification: VERIFIED,
    sizes: rows.map((row) => String(row.height)),
    aliases: { age: rows.map((row) => row[column]!) },
    bounds: {
      height: rows.map((row) => point(row.height)),
      chest: rows.map((row) => point(row.chest)),
      waist: rows.map((row) => waistFor(row, dept)),
    },
    points: true,
    scopes: [
      { group: "tops", variant: `${variant} Tops`, leaves: leafKeysFor(dept, "top").filter((leaf) => !leaf.endsWith(":bra")) },
      { group: "bottoms", variant: `${variant} Bottoms`, leaves: leafKeysFor(dept, "bottom") },
      { group: "dresses", variant: `${variant} Full-body`, leaves: leafKeysFor(dept, "full-body") },
      { group: "outerwear", variant: `${variant} Outerwear`, leaves: leafKeysFor(dept, "outerwear") },
    ],
    notes: [
      `Rows are the guide's rows that carry a '${column === "dual" ? "Dual Size" : "Single Size"}' label; sizes are keyed on height (one point per size) and the label is the age alias.`,
      "Chest and waist are printed '—' for 0-3 to 9-12 mths; those rows are sized on height alone. Weight (lbs, baby rows only) is not a chart measurement.",
      dept === "kids-unisex"
        ? "From 12 yrs the guide prints a girls' and a boys' waist; this baby & toddler chart leaves those waists empty rather than choose one."
        : `From 12 yrs the guide prints separate girls' and boys' waists; this chart stores the ${dept === "kids-girls" ? "girls'" : "boys'"} value.`,
    ],
  };
}

const DEPTS: Dept[] = ["kids-girls", "kids-boys", "kids-unisex"];
const TABLES = DEPTS.flatMap((dept) => [chart(dept, "dual"), chart(dept, "single")]);

export const ANGEL_ROCKET: BrandSeed = {
  brandKey: BRAND,
  brandName: "Angel & Rocket",
  charts: TABLES.flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [
      {
        departments: ["women", "men", "unisex"],
        reason: "Angel & Rocket is a childrenswear brand (Girls, Boys, Baby & Toddler); the guide has no adult table.",
      },
    ],
    gaps: [
      { leaves: ["kids-girls:top:bra"], reason: "No bra table is published, and Persona does not carry lingerie." },
      {
        leaves: [...leafKeysFor("kids-girls", "footwear"), ...leafKeysFor("kids-boys", "footwear"), ...leafKeysFor("kids-unisex", "footwear")],
        reason: "The size guide has no footwear or sock table.",
      },
    ],
  },
  unmodelledTables: [],
  sourcesChecked: [
    { url: SOURCE_URL, result: "One clothing table (Dual Size, Single Size, Height, Chest, Waist, Weight; cm and inch views) and measuring notes; no footwear table." },
    { url: "https://www.angelandrocket.co.uk/pages/size-guide", result: "404 (the brand's store is angelandrocket.com)." },
  ],
};
