import { leafKeysFor } from "@/modules/store/mapping/persona-taxonomy";
import { tableCharts, type BrandSeed, type OfficialTable } from "../build";
import { exact, type SeedBound } from "../types";

/**
 * AWDis (Just Hoods, Just Cool, AWDis Cool ...), transcribed from the brand's own size guide.
 *
 *   https://awdis.com/international-size-guide/
 *
 * Captured in a real browser on 2026-12-04. The page prints three tables. The men's and women's
 * tables are international conversions only (XXS-6XL to UK/FR/DE/NL/ES/IT/USA) with no body values,
 * so adult garments have no measured chart. The kids' table prints chest (inches) and height (cm)
 * per size and is stored. Product pages list available sizes only.
 */

const BRAND = "awdis";
const SOURCE_URL = "https://awdis.com/international-size-guide/";
const VERIFIED = {
  verifiedAt: "2026-12-04",
  status: "verified" as const,
  locale: "en-GB",
  evidenceLocator: "AWDis International Size Guide, 'KIDS' INTERNATIONAL CLOTHING CONVERSION CHART' (capture sha256 prefix 48efb627b0f98288)",
};
const INCH = 2.54;
const ranges = (...values: [number, number][]): SeedBound[] => values;

type Dept = "kids-girls" | "kids-boys" | "kids-unisex";

function kids(dept: Dept): OfficialTable {
  const name = dept === "kids-girls" ? "Girls" : dept === "kids-boys" ? "Boys" : "Kids";
  return {
    brandKey: BRAND,
    sourceTableId: `kids-${dept}`,
    title: "Kids' International Clothing Conversion Chart",
    url: SOURCE_URL,
    audience: dept === "kids-girls" ? "girls" : dept === "kids-boys" ? "boys" : "kids",
    verification: VERIFIED,
    sizes: ["XXS", "XS", "S", "M", "L", "XL", "2XL"],
    aliases: { age: ["1-2 years", "3-4 years", "5-6 years", "7-8 years", "9-11 years", "12-13 years", "14-15 years"] },
    bounds: {
      chest: exact([24, 26, 28, 30, 32, 34, 36].map((inches) => Math.round(inches * INCH * 10) / 10)),
      height: ranges([80, 92], [98, 104], [110, 116], [122, 128], [134, 146], [152, 158], [164, 170]),
    },
    points: true,
    scopes: [
      { group: "tops", variant: `${name} Tops`, leaves: leafKeysFor(dept, "top").filter((leaf) => !leaf.endsWith(":bra")) },
      { group: "bottoms", variant: `${name} Bottoms`, leaves: leafKeysFor(dept, "bottom") },
      { group: "outerwear", variant: `${name} Outerwear`, leaves: leafKeysFor(dept, "outerwear") },
    ],
    notes: [
      "One unisex kids table, stored once per kids department. Chest is printed in whole inches (24\" ... 36\") and stored in cm (x 2.54, one decimal); height is printed in cm.",
    ],
  };
}

export const AWDIS: BrandSeed = {
  brandKey: BRAND,
  brandName: "AWDis",
  charts: (["kids-girls", "kids-boys", "kids-unisex"] as Dept[]).map(kids).flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [
      {
        departments: ["men", "women", "unisex"],
        reason: "The men's and women's tables are international size conversions (XXS-6XL to UK/FR/DE/NL/ES/IT/USA) with no body measurements, and product pages list sizes only.",
      },
    ],
    gaps: [
      { leaves: ["kids-girls:top:bra"], reason: "Persona does not carry lingerie." },
      {
        leaves: [...leafKeysFor("kids-girls", "full-body"), ...leafKeysFor("kids-boys", "full-body"), ...leafKeysFor("kids-unisex", "full-body")],
        reason: "AWDis makes tops, bottoms and outerwear blanks; the kids table names no dresses, sets or rompers.",
      },
      {
        leaves: [...leafKeysFor("kids-girls", "footwear"), ...leafKeysFor("kids-boys", "footwear"), ...leafKeysFor("kids-unisex", "footwear")],
        reason: "No footwear table is published.",
      },
    ],
  },
  unmodelledTables: [
    {
      sourceTableId: "men-international-conversion",
      sourceTitle: "Men's International Clothing Conversion Chart",
      sourceUrl: SOURCE_URL,
      audience: "mens",
      sizingCategory: "tops",
      applicability: {},
      decidingMeasurements: [],
      coversLeaves: [],
      expectedLabels: {},
      verification: VERIFIED,
      state: "unsupported",
      reason: "XXS-6XL to France/Germany/Netherlands/Spain/Italy/USA conversion only; no body measurements.",
    },
    {
      sourceTableId: "women-international-conversion",
      sourceTitle: "Women's International Clothing Conversion Chart",
      sourceUrl: SOURCE_URL,
      audience: "womens",
      sizingCategory: "tops",
      applicability: {},
      decidingMeasurements: [],
      coversLeaves: [],
      expectedLabels: {},
      verification: VERIFIED,
      state: "unsupported",
      reason: "XXS-4XL to UK 6-22 / France / Germany / Netherlands / Spain / Italy / USA conversion only; no body measurements.",
    },
  ],
  sourcesChecked: [
    { url: SOURCE_URL, result: "Men's and women's conversions (no measurements); kids' table with age, chest and height." },
    { url: "https://awdis.com/products/college-hoodie-jh501/", result: "Product page lists available sizes only; no measurements." },
  ],
};
