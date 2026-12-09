import { leafKeysFor, type PersonaDepartmentId } from "@/modules/store/mapping/persona-taxonomy";
import type { Audience } from "@/lib/sizing/keys";
import { tableCharts, type BrandSeed, type OfficialTable } from "../build";
import type { SeedBound } from "../types";

/**
 * Bella+Canvas (blank apparel), transcribed from the brand's own size chart index.
 *
 *   https://www.bellacanvas.com/pages/size-charts
 *
 * The page lists 82 styles under All / Unisex / Mens / Womens / Kids tabs; each opens a modal
 * (/products/<style>?section_id=size-chart-modal) with "Garment Measurements" (body length, chest
 * width) and "Garment Fit -> Body Sizing" (body chest / bust / waist, or baby length and weight), all
 * in inches. All 82 modals were fetched on 2026-12-05 and every "Body Sizing" table compared: the
 * styles share one body table per line (unisex tops, unisex bottoms, women's tops, women's bottoms,
 * youth, toddler, infant); a style with fewer sizes prints the same rows. The Mens tab lists the
 * unisex adult styles, so the unisex tables also serve men.
 */

const BRAND = "bella_canvas";
const SOURCE_URL = "https://www.bellacanvas.com/pages/size-charts";
const VERIFIED = {
  verifiedAt: "2026-12-05",
  status: "verified" as const,
  locale: "en-US",
  evidenceLocator: "82 size-chart-modal sections, 'Body Sizing' tables (concatenated capture sha256 prefix 3d168bcf52777740)",
};
/** Inches as printed ("33 1/2" written 33.5) -> cm (x 2.54, two decimals). */
const inch = (...cells: string[]): SeedBound[] =>
  cells.map((cell) => {
    const [lo, hi = lo] = cell.split("-").map((v) => Math.round(Number(v) * 254) / 100);
    return [lo, hi] as [number, number];
  });
/** Pounds as printed -> kg (one decimal). */
const lbs = (...cells: string[]): SeedBound[] =>
  cells.map((cell) => {
    const [lo, hi = lo] = cell.split("-").map((v) => Math.round(Number(v) * 4.5359237) / 10);
    return [lo, hi] as [number, number];
  });
const base = (sourceTableId: string, title: string, audience: Audience) => ({ brandKey: BRAND, sourceTableId, title, url: SOURCE_URL, audience, verification: VERIFIED });
const SWEATPANT_LEAVES = (dept: PersonaDepartmentId) =>
  leafKeysFor(dept, "bottom").filter((leaf) => [":bottom:trouser", ":bottom:activewear-bottom", ":bottom:sleep-bottom"].some((end) => leaf.endsWith(end)));
const WOMEN_SHORT_LEAVES = leafKeysFor("women", "bottom").filter((leaf) => [":bottom:short", ":bottom:activewear-bottom", ":bottom:sleep-bottom"].some((end) => leaf.endsWith(end)));
const INCHES = "Printed in inches only; converted at 2.54 cm per inch.";

const ADULT_UNISEX: [PersonaDepartmentId, Audience, string][] = [
  ["men", "mens", "Men"],
  ["unisex", "unisex", "Unisex"],
];
const KIDS: [PersonaDepartmentId, Audience, string][] = [
  ["kids-girls", "girls", "Girls"],
  ["kids-boys", "boys", "Boys"],
  ["kids-unisex", "kids", "Kids"],
];

const unisexTops = ([dept, audience, name]: [PersonaDepartmentId, Audience, string]): OfficialTable => ({
  ...base(`unisex-tops-${dept}`, "Unisex tees, tanks, long sleeves and fleece: Body Sizing (Chest)", audience),
  sizes: ["XS", "S", "M", "L", "XL", "2XL", "3XL", "4XL", "5XL"],
  bounds: { chest: inch("31-34", "34-37", "38-41", "42-45", "46-49", "50-53", "54-57", "58-61", "62-65") },
  scopes: [{ group: "tops", variant: `${name} Tops (Unisex line)`, leaves: leafKeysFor(dept, "top") }],
  notes: [
    INCHES,
    "Every unisex top and fleece style prints this chest table (3001 runs to 5XL; others stop at 2XL-4XL with the same rows). 3413 Triblend prints 3XL as 54-56 and 4XL as '—'; the 54-57 printed by the other styles is stored.",
    "The Mens tab lists the unisex styles, so this table also serves the men's department.",
  ],
});

const unisexBottoms = ([dept, audience, name]: [PersonaDepartmentId, Audience, string]): OfficialTable => ({
  ...base(`unisex-sweatpants-${dept}`, "Unisex sweatpants: Body Sizing (Waist)", audience),
  sizes: ["XS", "S", "M", "L", "XL", "2XL", "3XL", "4XL"],
  bounds: { waist: inch("26-28", "30-32", "32-34", "34-36", "36-38", "38-42", "40-42", "42-44") },
  scopes: [{ group: "bottoms", variant: `${name} Sweatpants (Unisex line)`, leaves: SWEATPANT_LEAVES(dept) }],
  notes: [
    INCHES,
    "3725, 3738 and 4737 print the same waist rows (3725 to 2XL, 3738 to 3XL, 4737 to 4XL). 2XL prints 38-42 and 3XL 40-42 on all three; stored as printed.",
  ],
});

const WOMEN_TOPS: OfficialTable = {
  ...base("womens-tops", "Women's tees, tanks and fleece: Body Sizing (Bust)", "womens"),
  sizes: ["XS", "S", "M", "L", "XL", "2XL", "3XL"],
  bounds: { chest: inch("28.5-30", "30-32", "32-33.5", "33.5-35.5", "35.5-37.5", "37.5-39.5", "39.5-41.5") },
  scopes: [{ group: "tops", variant: "Women Tops", leaves: leafKeysFor("women", "top").filter((leaf) => !leaf.endsWith(":bra")) }],
  notes: [
    INCHES,
    "Bust stored as chest (the Flowy 8800/8803/8804 modals label the same column 'Chest'). Every women's top prints these bust rows.",
    "The US numeric size printed beside each letter differs by style (S is '2-4' on most tees, '6-8' on 6003/6008/6682/7502/8803), so it is not stored as an alias.",
  ],
};

const WOMEN_BOTTOMS: OfficialTable = {
  ...base("womens-shorts", "Women's sweatshorts and shorts: Body Sizing (Waist)", "womens"),
  sizes: ["S", "M", "L", "XL", "2XL"],
  bounds: { waist: inch("27-29", "29-31", "31-33", "33-35", "35-37") },
  scopes: [{ group: "bottoms", variant: "Women Shorts", leaves: WOMEN_SHORT_LEAVES }],
  notes: [INCHES, "3787 and 6824GD print the same rows. The printed US sizes ('2-6', '6-8', ...) overlap, so they are not stored as aliases."],
};

const youth = ([dept, audience, name]: [PersonaDepartmentId, Audience, string]): OfficialTable => ({
  ...base(`youth-${dept}`, "Youth tees, tanks and fleece: Body Sizing (Chest)", audience),
  sizes: ["YS", "YM", "YL", "YXL"],
  aliases: { numeric: [["6", "8"], ["10", "12"], ["14", "16"], ["18", "20"]] },
  bounds: { chest: inch("28-30", "30-32", "32-34", "34-36") },
  scopes: [{ group: "tops", variant: `${name} Youth Tops`, leaves: leafKeysFor(dept, "top").filter((leaf) => !leaf.endsWith(":bra") && !leaf.endsWith(":bodysuit")) }],
  notes: [
    INCHES,
    "Every youth style prints these rows (tanks and fleece stop at YL). The fourth row prints as 'Youth Extra Large'; stored as YXL. The printed youth sizes (6-8 ... 18-20) are stored as numeric aliases.",
    "The youth tables have no boys/girls split, so they serve every kids department.",
  ],
});

const toddler = ([dept, audience, name]: [PersonaDepartmentId, Audience, string]): OfficialTable => ({
  ...base(`toddler-${dept}`, "Toddler tees and fleece: Body Sizing (Length, Weight)", audience),
  sizes: ["2T", "3T", "4T", "5T"],
  bounds: { height: inch("32-35", "35-38", "38-40", "40-43"), weight: lbs("30-33", "33-36", "36-40", "40-45") },
  scopes: [{ group: "tops", variant: `${name} Toddler Tops`, leaves: leafKeysFor(dept, "top").filter((leaf) => !leaf.endsWith(":bra") && !leaf.endsWith(":bodysuit")) }],
  notes: [`${INCHES} Weight converted at 0.4536 kg per pound.`, "'Length (inches)' is the child's body length, stored as height. 3001T, 3413T, 3501T and 3719T print the same rows."],
});

const infant = ([dept, audience, name]: [PersonaDepartmentId, Audience, string]): OfficialTable => ({
  ...base(`infant-${dept}`, "Infant one-piece and tee: Body Sizing (Length, Weight)", audience),
  sizes: ["0-3M", "3-6M", "6-12M", "12-18M", "18-24M"],
  bounds: { height: inch("18-21", "20-25", "25-28", "28-30", "30-32"), weight: lbs("6-12", "12-16", "16-22", "22-27", "27-30") },
  scopes: [
    { group: "tops", variant: `${name} Infant Tops`, leaves: [`${dept}:top:t-shirt`, `${dept}:top:bodysuit`] },
    { group: "dresses", variant: `${name} Infant One-Pieces`, leaves: [`${dept}:full-body:romper`, `${dept}:full-body:sleepsuit`] },
  ],
  notes: [
    `${INCHES} Weight converted at 0.4536 kg per pound.`,
    "100B (one piece) prints 0-3M to 12-18M and 3001B (tee) prints 3-6M to 18-24M; the shared rows are identical, so the two are stored as one table.",
  ],
});

export const BELLA_CANVAS: BrandSeed = {
  brandKey: BRAND,
  brandName: "Bella+Canvas",
  charts: [
    ...ADULT_UNISEX.map(unisexTops),
    ...ADULT_UNISEX.map(unisexBottoms),
    WOMEN_TOPS,
    WOMEN_BOTTOMS,
    ...KIDS.map(youth),
    ...KIDS.map(toddler),
    ...KIDS.map(infant),
  ].flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [],
    gaps: [
      { leaves: ["women:top:bra", "kids-girls:top:bra"], reason: "Persona does not carry lingerie." },
      ...ADULT_UNISEX.map(([dept]) => ({
        leaves: [
          ...leafKeysFor(dept, "bottom").filter((leaf) => !SWEATPANT_LEAVES(dept).includes(leaf)),
          ...leafKeysFor(dept, "full-body"),
          ...leafKeysFor(dept, "outerwear"),
          ...leafKeysFor(dept, "footwear"),
        ],
        reason: "Bella+Canvas makes tees, tanks, fleece and sweatpants only; no jeans, shorts, full-body, outerwear or footwear table.",
      })),
      {
        leaves: [
          ...leafKeysFor("women", "bottom").filter((leaf) => !WOMEN_SHORT_LEAVES.includes(leaf)),
          ...leafKeysFor("women", "full-body"),
          ...leafKeysFor("women", "outerwear"),
          ...leafKeysFor("women", "footwear"),
        ],
        reason: "The women's line has tops, fleece and shorts only; no trousers, dresses, outerwear or footwear table.",
      },
      ...KIDS.map(([dept]) => ({
        leaves: [
          ...leafKeysFor(dept, "bottom"),
          ...leafKeysFor(dept, "full-body").filter((leaf) => ![`${dept}:full-body:romper`, `${dept}:full-body:sleepsuit`].includes(leaf)),
          ...leafKeysFor(dept, "outerwear"),
          ...leafKeysFor(dept, "footwear"),
        ],
        reason: "The kids' styles are tees, tanks, fleece and infant one-pieces; the youth sweatpant prints labels only, and there is no outerwear or footwear table.",
      })),
    ],
  },
  unmodelledTables: [
    {
      sourceTableId: "youth-sweatpant-3738y",
      sourceTitle: "3738Y Youth Sponge Fleece Sweatpant: Body Sizing",
      sourceUrl: SOURCE_URL,
      audience: "kids",
      sizingCategory: "bottoms",
      applicability: {},
      decidingMeasurements: [],
      coversLeaves: [],
      expectedLabels: { primary: ["YS", "YM", "YL"] },
      verification: VERIFIED,
      state: "unsupported",
      reason: "Body Sizing prints only the youth size (6-8, 10-12, 14-16) per label; no measurement.",
    },
  ],
  sourcesChecked: [
    { url: SOURCE_URL, result: "Index of 82 styles (Unisex 56, Mens 47, Womens 32, Kids 22 by tab), each opening a size-chart modal." },
    {
      url: "https://www.bellacanvas.com/products/3001?section_id=size-chart-modal",
      result: "Example modal: garment body length / chest width, plus Body Sizing chest XS-5XL. All 82 modals fetched the same way; garment tables not stored.",
    },
  ],
};
