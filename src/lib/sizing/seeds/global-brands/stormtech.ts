import { leafKeysFor, type PersonaDepartmentId } from "@/modules/store/mapping/persona-taxonomy";
import type { Audience } from "@/lib/sizing/keys";
import { tableCharts, type BrandSeed, type OfficialTable } from "../build";
import { exact, type SeedBound } from "../types";

/**
 * Stormtech (men's, women's and youth outerwear and layers), transcribed from the brand's own size chart.
 *
 *   https://www.stormtech.ca/pages/size-chart
 *
 * The page is one chart image (Sizechart_English.gif, 1878 x 1811): MEN'S, WOMEN'S and YOUTH BODY
 * MEASUREMENTS, each printed in imperial and metric. The page text says the charts are body
 * measurements. Downloaded and read at full resolution on 2026-12-05; the metric rows are stored.
 */

const BRAND = "stormtech";
const SOURCE_URL = "https://www.stormtech.ca/pages/size-chart";
const VERIFIED = {
  verifiedAt: "2026-12-05",
  status: "verified" as const,
  locale: "en-CA",
  evidenceLocator: "Sizechart_English.gif chart image (sha256 prefix d4421c3f2477d30e)",
};
const cm = (...cells: string[]): SeedBound[] =>
  cells.map((cell) => {
    const [lo, hi = lo] = cell.split("-").map(Number);
    return [lo, hi] as [number, number];
  });
const apparel = (dept: PersonaDepartmentId, name: string) => [
  { group: "tops" as const, variant: `${name} Tops`, leaves: leafKeysFor(dept, "top").filter((leaf) => !leaf.endsWith(":bra")) },
  { group: "bottoms" as const, variant: `${name} Bottoms`, leaves: leafKeysFor(dept, "bottom") },
  { group: "dresses" as const, variant: `${name} Full-body`, leaves: leafKeysFor(dept, "full-body") },
  { group: "outerwear" as const, variant: `${name} Outerwear`, leaves: leafKeysFor(dept, "outerwear") },
];
const base = (sourceTableId: string, title: string, audience: Audience) => ({ brandKey: BRAND, sourceTableId, title, url: SOURCE_URL, audience, verification: VERIFIED });

const MEN: OfficialTable = {
  ...base("mens-body", "MEN'S BODY MEASUREMENTS", "mens"),
  sizes: ["XS", "S", "M", "L", "XL", "2XL", "3XL", "4XL", "5XL", "6XL"],
  bounds: {
    chest: cm("81-89", "89-96.5", "96.5-104", "104-112", "112-119.5", "119.5-127", "127-134.5", "134.5-142", "142-150", "150-163"),
    waist: cm("66-73.5", "73.5-81", "81-87.5", "87.5-98", "98-108", "108-118", "118-128", "128-138.5", "138.5-148.5", "148.5-159"),
    hip: cm("79-86", "86-94", "94-101.5", "101.5-109", "109-114", "114-120.5", "120.5-127", "127-133", "133-140", "140-146"),
    sleeve: cm("81.5-84", "84-90", "85-90", "87.5-93", "90-95.5", "91.5-96.5", "93-98", "93.5-98.5", "94-99", "94-99"),
    inseam: exact([77.5, 80, 80, 82.5, 82.5, 84, 84, 84, 84, 84]),
  },
  scopes: apparel("men", "Men"),
  notes: ["Metric rows stored. Sleeve length is measured from the base of the neck to the wrist. Inseam prints one value per size."],
};

const WOMEN: OfficialTable = {
  ...base("womens-body", "WOMEN'S BODY MEASUREMENTS", "womens"),
  sizes: ["XS", "S", "M", "L", "XL", "2XL", "3XL"],
  bounds: {
    chest: cm("80-85", "85-90", "90-96.5", "96.5-104", "104-113", "113-123", "123-133.5"),
    waist: cm("62.5-67.5", "67.5-72.5", "72.5-79", "79-86.5", "86.5-95.5", "95.5-105.5", "105.5-115.5"),
    hip: cm("86.5-91.5", "91.5-96.5", "96.5-103", "103-110.5", "110.5-119.5", "119.5-129.5", "129.5-140"),
    sleeve: cm("76.5-77.5", "79-80", "81.5-82.5", "84-85", "85-86.5", "86.5-87.5", "86.5-87.5"),
    inseam: exact([76, 79, 81, 81, 81, 81, 81]),
  },
  scopes: apparel("women", "Women"),
  notes: ["Metric rows stored; the CHEST row is the bust. Inseam prints one value per size."],
};

const KIDS: [PersonaDepartmentId, Audience, string][] = [
  ["kids-girls", "girls", "Girls"],
  ["kids-boys", "boys", "Boys"],
  ["kids-unisex", "kids", "Kids"],
];
const youth = ([dept, audience, name]: [PersonaDepartmentId, Audience, string]): OfficialTable => ({
  ...base(`youth-body-${dept}`, "YOUTH BODY MEASUREMENTS", audience),
  sizes: ["XS", "S", "M", "L", "XL"],
  aliases: { age: [["5", "6"], ["7", "8"], "10", "12", "14"] },
  bounds: {
    chest: exact([61, 65, 68.5, 72, 77.5]),
    waist: exact([57.5, 60, 62.5, 65, 67.5]),
    hip: exact([66, 70, 74, 77.5, 82.5]),
    sleeve: exact([56, 61, 66, 71, 76]),
    inseam: exact([51, 57, 63.5, 70, 74]),
  },
  points: true,
  scopes: apparel(dept, `${name} Youth`),
  notes: [
    "The youth table has no boys/girls split, so it serves every kids department. One value per size; AGE row (5/6, 7/8, 10, 12, 14) stored as age aliases.",
    "XL waist prints 26.5\" beside '71.5' cm; 26.5 in is 67.3 cm and every other metric cell matches its inch value, so XL waist is stored as 67.5.",
  ],
});

export const STORMTECH: BrandSeed = {
  brandKey: BRAND,
  brandName: "Stormtech",
  charts: [MEN, WOMEN, ...KIDS.map(youth)].flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [{ departments: ["unisex"], reason: "The chart is split into men's, women's and youth; no unisex table." }],
    gaps: [
      { leaves: ["women:top:bra", "kids-girls:top:bra"], reason: "Persona does not carry lingerie." },
      {
        leaves: [...leafKeysFor("men", "footwear"), ...leafKeysFor("women", "footwear"), ...leafKeysFor("kids-girls", "footwear"), ...leafKeysFor("kids-boys", "footwear"), ...leafKeysFor("kids-unisex", "footwear")],
        reason: "The size chart has no footwear table.",
      },
    ],
  },
  unmodelledTables: [],
  sourcesChecked: [{ url: SOURCE_URL, result: "One chart image: men's XS-6XL, women's XS-3XL, youth XS-XL body measurements (imperial and metric)." }],
};
