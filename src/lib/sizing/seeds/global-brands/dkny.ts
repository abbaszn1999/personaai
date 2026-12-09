import { leafKeysFor } from "@/modules/store/mapping/persona-taxonomy";
import { tableCharts, type BrandSeed, type OfficialTable } from "../build";
import { exact } from "../types";

/**
 * DKNY (US, women), transcribed from the brand's own size chart pages.
 *
 *   https://www.dkny.com/pages/size-chart-{dresses-and-jumpsuits, outerwear, sweaters-and-tops, tees-and-tanks,
 *   pants-and-denim, joggers, skirts, swim, womens-shoes}
 *
 * Captured in a real browser on 2026-12-05. One body value per size in inches (converted at 2.54 cm per
 * inch). Each row prints the numeric size and, on every other row, an alpha size (XXS | 00, XS | 0, 2,
 * S | 4 ...); numeric sizes are the labels and alpha is not stored because it is not on every row.
 */

const BRAND = "dkny";
const page = (slug: string) => `https://www.dkny.com/pages/size-chart-${slug}`;
const VERIFIED = {
  verifiedAt: "2026-12-05",
  status: "verified" as const,
  locale: "en-US",
  evidenceLocator: "size chart pages, one table each (capture sha256 prefix 299099a31147c35a)",
};
const inch = (...v: number[]) => exact(v.map((x) => Math.round(x * 254) / 100));
const base = (sourceTableId: string, title: string, slug: string) => ({ brandKey: BRAND, sourceTableId, title, url: page(slug), audience: "womens" as const, verification: VERIFIED });
const NUM = ["00", "0", "2", "4", "6", "8", "10", "12", "14", "16", "18", "20"];
const NOTE = "Printed in inches, one value per size; converted at 2.54 cm per inch. Alpha sizes print on alternate rows only and are not stored.";

const TOPS: OfficialTable = {
  ...base("sweaters-and-tops", "Sweaters and Tops", "sweaters-and-tops"),
  sizes: NUM,
  bounds: {
    chest: inch(32.5, 33.5, 34.5, 35.5, 36.5, 37.5, 38.5, 40, 41.5, 43, 44.5, 46.5),
    waist: inch(25, 26, 27, 28, 29, 30, 31, 32.5, 34, 35.5, 37, 39),
    hip: inch(35, 36, 37, 38, 39, 40, 41, 42.5, 44, 45.5, 47, 49),
  },
  points: true,
  scopes: [{ group: "tops", variant: "Women Tops", leaves: leafKeysFor("women", "top").filter((l) => !/:(bra|swim-top)$/.test(l)) }],
  notes: [NOTE, "The Tees and Tanks page prints the identical table."],
};

const OUTERWEAR: OfficialTable = {
  ...base("outerwear", "Outerwear", "outerwear"),
  sizes: NUM,
  bounds: {
    chest: inch(32, 33.5, 34.5, 35.5, 36.5, 37.5, 38.5, 40, 41.5, 43, 44.5, 46.5),
    waist: inch(25, 26, 27, 28, 29, 30, 31, 32.5, 34, 35.5, 37, 39),
    hip: inch(35, 36, 37, 38, 39, 40, 41, 42.5, 44, 45.5, 47, 49),
  },
  points: true,
  scopes: [{ group: "outerwear", variant: "Women Outerwear", leaves: leafKeysFor("women", "outerwear") }],
  notes: [NOTE],
};

const DRESSES: OfficialTable = {
  ...base("dresses-and-jumpsuits", "Dresses and Jumpsuits", "dresses-and-jumpsuits"),
  sizes: NUM.slice(0, 11),
  bounds: {
    chest: inch(31, 32, 33.5, 35, 36, 37, 38, 40, 42, 44, 46),
    waist: inch(23.5, 24.5, 26, 27.5, 28.5, 29.5, 30.5, 32.5, 34.5, 36.5, 38.5),
    hip: inch(34.5, 35.5, 36, 37.5, 38.5, 39.5, 40.5, 42.5, 44.5, 46.5, 48.5),
  },
  points: true,
  scopes: [{ group: "dresses", variant: "Women Full-body", leaves: leafKeysFor("women", "full-body").filter((l) => !l.endsWith(":swimsuit")) }],
  notes: [NOTE, "Columns print Chest, Waist and Low hip; low hip stored as hip."],
};

const BOTTOMS: OfficialTable = {
  ...base("pants-and-denim", "Pants and Denim", "pants-and-denim"),
  sizes: NUM,
  bounds: {
    waist: inch(25, 26, 27, 28, 29, 30, 31, 32.5, 34, 35.5, 37, 39),
    hip: inch(35, 36, 37, 38, 39, 40, 41, 42.5, 44, 45.5, 47, 49),
  },
  points: true,
  scopes: [{ group: "bottoms", variant: "Women Bottoms", leaves: leafKeysFor("women", "bottom").filter((l) => !l.endsWith(":swim-bottom")) }],
  notes: [NOTE, "Joggers and Skirts print the identical table. An unheaded denim waist-size column (-, 24 ... 34, -) and the bust column are not stored for bottoms."],
};

const SWIM: OfficialTable = {
  ...base("swim", "Swim", "swim"),
  sizes: NUM,
  bounds: {
    chest: inch(32, 33, 34, 35, 36, 37, 38, 40, 41, 43, 45, 47),
    waist: inch(24.5, 25.5, 26.5, 27.5, 28.5, 29.5, 30.5, 32, 33.5, 35, 38, 39.5),
    hip: inch(34.5, 35.5, 36.5, 37.5, 38.5, 39.5, 40.5, 42, 43.5, 45, 48, 49.5),
  },
  points: true,
  scopes: [
    { group: "tops", variant: "Women Swim Tops", leaves: ["women:top:swim-top"] },
    { group: "bottoms", variant: "Women Swim Bottoms", leaves: ["women:bottom:swim-bottom"] },
    { group: "dresses", variant: "Women Swimsuits", leaves: ["women:full-body:swimsuit"] },
  ],
  notes: [NOTE, "An unheaded denim-size column is not stored."],
};

const SHOES: OfficialTable = {
  ...base("womens-shoes", "Women's Shoes", "womens-shoes"),
  sizes: ["5", "5.5", "6", "6.5", "7", "7.5", "8", "8.5", "9", "9.5", "10", "10.5", "11"],
  aliases: { eu: ["35", "35.5", "36", "36.5", "37", "37.5", "38", "38.5", "39", "39.5", "40", "40.5", "41"], uk: ["3", "3.5", "4", "4.5", "5", "5.5", "6", "6.5", "7", "7.5", "8", "8.5", "9"] },
  bounds: { foot_length: exact([22.2, 22.6, 23, 23.5, 23.9, 24.4, 24.8, 25.2, 25.6, 26, 26.5, 26.9, 27.3]) },
  points: true,
  scopes: [{ group: "footwear", variant: "Women Shoes", leaves: leafKeysFor("women", "footwear").filter((l) => !l.endsWith(":sock")) }],
  notes: ["Labels are US; the CM column is stored as foot length."],
};

export const DKNY: BrandSeed = {
  brandKey: BRAND,
  brandName: "DKNY",
  charts: [TOPS, OUTERWEAR, DRESSES, BOTTOMS, SWIM, SHOES].flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [{ departments: ["men", "unisex", "kids-girls", "kids-boys", "kids-unisex"], reason: "dkny.com publishes women's size charts only; no men's or kids' table was found." }],
    gaps: [
      { leaves: ["women:top:bra"], reason: "Persona does not carry lingerie." },
      { leaves: ["women:footwear:sock"], reason: "The size charts have no sock table." },
    ],
  },
  unmodelledTables: [],
  sourcesChecked: [
    { url: page("dresses-and-jumpsuits"), result: "Chest, waist, low hip 00-18 (inches)." },
    { url: page("sweaters-and-tops"), result: "Bust, waist, hips 00-20; tees-and-tanks identical." },
    { url: page("outerwear"), result: "Bust, waist, hips 00-20." },
    { url: page("pants-and-denim"), result: "Bust, waist, hips 00-20 with denim size; joggers and skirts identical." },
    { url: page("swim"), result: "Bust, waist, hips 00-20." },
    { url: page("womens-shoes"), result: "US 5-11 with EU, UK, inches and cm." },
  ],
};
