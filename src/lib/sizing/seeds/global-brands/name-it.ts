import { leafKeysFor } from "@/modules/store/mapping/persona-taxonomy";
import { tableCharts, type BrandSeed, type OfficialTable } from "../build";
import { exact } from "../types";

/**
 * Name It (Bestseller kidswear), transcribed from the brand's own size guide.
 *
 *   https://www.nameit.com/en-gb/size-guide.html
 *
 * Captured in a real browser on 2026-12-04. The page prints body-measurement tables for NAME IT Baby
 * (50-80), NAME IT Mini (80-110), NAME IT Kids Girl and Kids Boy (116-164), the Lil' Atelier and LMTD
 * sub-lines, per-style footwear insole lengths, and gloves/hats. The size number is the child's height
 * in cm ("Size / Height"); each size carries an age label.
 */

const BRAND = "name_it";
const SOURCE_URL = "https://www.nameit.com/en-gb/size-guide.html";
const VERIFIED = {
  verifiedAt: "2026-12-04",
  status: "verified" as const,
  locale: "en-GB",
  evidenceLocator: "NAME IT size guide, 'NAME IT Baby', 'NAME IT Mini', 'NAME IT Kids Girl' and 'NAME IT Kids Boy' tables (capture sha256 prefix 3eda7fb990bcbff7)",
};

type Row = { size: number; age: string; chest: number; waist: number; sleeve: number; hip: number; inseam: number };
const r = (size: number, age: string, chest: number, waist: number, sleeve: number, hip: number, inseam: number): Row => ({ size, age, chest, waist, sleeve, hip, inseam });

// NAME IT Baby (50-74) + NAME IT Mini (80-110); the 80 / 1Y row is printed identically in both tables.
const BABY_MINI: Row[] = [
  r(50, "0M", 37, 37, 25.5, 34, 17),
  r(56, "2M", 39.5, 39, 28, 37, 20),
  r(62, "4M", 42, 41, 30.5, 40, 23),
  r(68, "6M", 44.5, 43, 33.5, 43, 26),
  r(74, "9M", 47, 45, 36.5, 46, 29),
  r(80, "1Y", 49, 47, 39, 49, 32),
  r(86, "1.5Y", 51, 49, 41.5, 52, 35),
  r(92, "2Y", 53, 50.5, 44, 55, 38.5),
  r(98, "3Y", 55, 52, 46.5, 57.5, 42),
  r(104, "4Y", 57, 53.5, 49, 60, 45.5),
  r(110, "5Y", 59, 55, 51.5, 62, 49),
];

const KIDS_GIRL: Row[] = [
  r(116, "6Y", 61, 56.5, 54, 64, 52.5),
  r(122, "7Y", 63, 58, 57, 66, 56),
  r(128, "8Y", 66, 59.5, 60, 70, 59),
  r(134, "9Y", 69, 61, 63, 73.5, 62),
  r(140, "10Y", 72, 62.5, 66, 77, 65),
  r(146, "11Y", 75, 64, 69, 80.5, 68),
  r(152, "12Y", 78, 65, 72, 84, 71),
  r(158, "13Y", 81, 66, 75, 86, 73),
  r(164, "14Y", 83, 67, 78, 88, 75),
];

const KIDS_BOY: Row[] = [
  r(116, "6Y", 61, 56.5, 54, 64, 52.5),
  r(122, "7Y", 63, 58, 57, 66, 56),
  r(128, "8Y", 66, 60, 60, 69, 59),
  r(134, "9Y", 69, 62, 63, 72, 62),
  r(140, "10Y", 72, 64, 66, 75, 65),
  r(146, "11Y", 75, 66, 69, 78, 68),
  r(152, "12Y", 78, 68, 72, 81, 71),
  r(158, "13Y", 81, 70, 75, 84, 73.25),
  r(164, "14Y", 84, 72, 78, 87, 76.5),
];

type Dept = "kids-girls" | "kids-boys" | "kids-unisex";

function table(dept: Dept): OfficialTable {
  const rows = dept === "kids-girls" ? [...BABY_MINI, ...KIDS_GIRL] : dept === "kids-boys" ? [...BABY_MINI, ...KIDS_BOY] : BABY_MINI;
  const name = dept === "kids-girls" ? "Girls" : dept === "kids-boys" ? "Boys" : "Kids";
  const col = (key: keyof Omit<Row, "age">) => exact(rows.map((row) => row[key]));
  return {
    brandKey: BRAND,
    sourceTableId: `body-${dept}`,
    title:
      dept === "kids-unisex"
        ? "NAME IT Baby + NAME IT Mini"
        : `NAME IT Baby + NAME IT Mini + NAME IT Kids ${dept === "kids-girls" ? "Girl" : "Boy"}`,
    url: SOURCE_URL,
    audience: dept === "kids-girls" ? "girls" : dept === "kids-boys" ? "boys" : "kids",
    verification: VERIFIED,
    sizes: rows.map((row) => String(row.size)),
    aliases: { age: rows.map((row) => row.age) },
    bounds: {
      height: col("size"),
      chest: col("chest"),
      waist: col("waist"),
      sleeve: col("sleeve"),
      hip: col("hip"),
      inseam: col("inseam"),
    },
    points: true,
    scopes: [
      { group: "tops", variant: `${name} Tops`, leaves: leafKeysFor(dept, "top").filter((leaf) => !leaf.endsWith(":bra")) },
      { group: "bottoms", variant: `${name} Bottoms`, leaves: leafKeysFor(dept, "bottom") },
      { group: "dresses", variant: `${name} Full-body`, leaves: leafKeysFor(dept, "full-body") },
      { group: "outerwear", variant: `${name} Outerwear`, leaves: leafKeysFor(dept, "outerwear") },
    ],
    notes: [
      "Sizes are the printed 'Size / Height' (cm), stored as a height point; the age row is the alias. The Baby and Mini tables share the 80 / 1Y row with identical values and are joined on it.",
      dept === "kids-unisex"
        ? "Only the ungendered Baby and Mini tables (to 110) are stored for unisex kids; from 116 the guide splits into Kids Girl and Kids Boy."
        : `Kids ${dept === "kids-girls" ? "Girl" : "Boy"} (116-164) continues the scale. 'Sleeve' is printed as one figure per size and stored as sleeve; 'Inside leg' as inseam.`,
    ],
  };
}

const unmodelled = (sourceTableId: string, sourceTitle: string, sizingCategory: "tops" | "footwear", reason: string) => ({
  sourceTableId,
  sourceTitle,
  sourceUrl: SOURCE_URL,
  audience: "kids" as const,
  sizingCategory,
  applicability: {},
  decidingMeasurements: [],
  coversLeaves: [],
  expectedLabels: {},
  verification: VERIFIED,
  state: "unsupported" as const,
  reason,
});

const DEPTS: Dept[] = ["kids-girls", "kids-boys", "kids-unisex"];

export const NAME_IT: BrandSeed = {
  brandKey: BRAND,
  brandName: "Name It",
  charts: DEPTS.map(table).flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [
      { departments: ["men", "women", "unisex"], reason: "Name It is a kidswear brand; the size guide has no adult tables." },
    ],
    gaps: [
      { leaves: ["kids-girls:top:bra"], reason: "Persona does not carry lingerie." },
      {
        leaves: DEPTS.flatMap((dept) => leafKeysFor(dept, "footwear")),
        reason: "Footwear is printed per style (thermo boots, ballerinas, sandals, sneakers, slippers, barefoot, gymnastic) as insole or sole length, a shoe measurement rather than a foot chart; only clogs give foot length. No sock table.",
      },
    ],
  },
  unmodelledTables: [
    unmodelled("lil-atelier", "Lil' Atelier Baby / Lil' Atelier Mini", "tops", "Sub-line tables (56-86, 92-128) repeating the NAME IT Baby/Mini values for the sizes they share; not stored separately."),
    unmodelled("lmtd", "LMTD Girl / LMTD Boy", "tops", "Teen sub-line (9-16Y) with separate top and bottom size labels (bottoms 134/140 ...); the LMTD Girl waist row is non-monotonic (10Y printed 67.75 between 61.5 and 64), so it is not stored."),
    unmodelled("footwear", "Footwear (Thermo rubber boots, Ballerinas, Shiny ballerinas, Sandals & mules, Sneakers, Gymnastic shoes, Barefoot shoes, Slippers, Clogs)", "footwear", "Per-style insole or sole length, a shoe measurement; only Clogs (EU 27-35) print foot length."),
  ],
  sourcesChecked: [
    { url: SOURCE_URL, result: "Baby, Mini, Kids Girl, Kids Boy, Lil' Atelier, LMTD body tables; footwear insole lengths; gloves and hats." },
  ],
};
