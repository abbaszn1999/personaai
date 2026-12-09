import { leafKeysFor, type PersonaDepartmentId } from "@/modules/store/mapping/persona-taxonomy";
import type { Audience } from "@/lib/sizing/keys";
import { tableCharts, type BrandSeed, type OfficialTable } from "../build";
import type { SeedBound } from "../types";

/**
 * Lyle & Scott (menswear, big & tall, kidswear), transcribed from the brand's own size guide page.
 *
 *   https://www.lyleandscott.com/pages/size-guides
 *
 * Captured in a real browser on 2026-12-04 by selecting every Category / Subcategory (Menswear, Big &
 * Tall, Kidswear, Footwear). Body measurements ("HOW TO MEASURE": chest, natural waist, inseam).
 */

const BRAND = "lyle_scott";
const SOURCE_URL = "https://www.lyleandscott.com/pages/size-guides";
const VERIFIED = {
  verifiedAt: "2026-12-04",
  status: "verified" as const,
  locale: "en-GB",
  evidenceLocator: "Size Guides page, every Category/Subcategory selection (capture sha256 prefix 6dcc08602e5aa695; all-guides.json)",
};
const cm = (...cells: string[]): SeedBound[] =>
  cells.map((cell) => {
    const [lo, hi = lo] = cell.split("-").map(Number);
    return [lo, hi] as [number, number];
  });
/** Inches as printed -> cm (x 2.54, two decimals). */
const inch = (...cells: string[]): SeedBound[] =>
  cells.map((cell) => {
    const [lo, hi = lo] = cell.split("-").map((v) => Math.round(Number(v) * 254) / 100);
    return [lo, hi] as [number, number];
  });
const apparel = (dept: PersonaDepartmentId, name: string) => [
  { group: "tops" as const, variant: `${name} Tops`, leaves: leafKeysFor(dept, "top").filter((leaf) => !leaf.endsWith(":bra")) },
  { group: "bottoms" as const, variant: `${name} Bottoms`, leaves: leafKeysFor(dept, "bottom") },
  { group: "dresses" as const, variant: `${name} Full-body`, leaves: leafKeysFor(dept, "full-body") },
  { group: "outerwear" as const, variant: `${name} Outerwear`, leaves: leafKeysFor(dept, "outerwear") },
];
const base = (sourceTableId: string, title: string, audience: Audience) => ({ brandKey: BRAND, sourceTableId, title, url: SOURCE_URL, audience, verification: VERIFIED });
const LEG_NOTE = "'INSIDE LEG' prints 81 cm (32 in) for every size, a single standard leg length rather than a per-size body value, so no inseam is stored.";

const MEN: OfficialTable = {
  ...base("mens-clothing", "Men's Clothing", "mens"),
  sizes: ["XS", "S", "M", "L", "XL", "XXL"],
  bounds: {
    chest: cm("84-89", "92-97", "99-104", "107-112", "114-119", "122-127"),
    waist: cm("71-75", "76-81", "84-89", "91-97", "99-104", "107-112"),
  },
  scopes: apparel("men", "Men"),
  notes: ["CM tab stored. The ranges leave gaps between sizes (e.g. chest 89 to 92); stored as printed.", LEG_NOTE],
};

const BIG_TALL: OfficialTable = {
  ...base("big-tall-clothing", "Big & Tall Clothing", "mens"),
  sizes: ["1XL", "2XL", "3XL", "4XL", "5XL"],
  bounds: {
    chest: cm("114-119", "125-130", "135-140", "145-150", "150-155"),
    waist: cm("99-104", "107-112", "114-119", "122-127", "130-135"),
  },
  applicability: { fitClass: "Big & Tall" },
  scopes: apparel("men", "Men Big & Tall"),
  notes: ["CM tab stored. 1XL repeats the regular XL chest and waist.", LEG_NOTE],
};

function kids(dept: "kids-boys" | "kids-girls" | "kids-unisex"): OfficialTable {
  const name = dept === "kids-boys" ? "Boys" : dept === "kids-girls" ? "Girls" : "Kids";
  return {
    ...base(`kidswear-${dept}`, "Kidswear", dept === "kids-boys" ? "boys" : dept === "kids-girls" ? "girls" : "kids"),
    sizes: ["3-4YR", "5-6YR", "7-8YR", "8-9YR", "9-10YR", "10-11YR", "12-13YR", "14-15YR", "15-16YR"],
    bounds: {
      height: inch("41-44", "45-46", "49-51", "52-53", "54-56", "56-58", "59-60", "65-67", "68-70"),
      chest: inch("23-24", "25", "26", "26-28", "29-31", "31-32", "33-34", "34-36", "36-38"),
      waist: inch("22-23", "23", "24", "25", "25-26", "26-28", "28-30", "31-32", "32-33"),
    },
    points: true,
    scopes: apparel(dept, name),
    notes: [
      "The Kidswear table is printed in inches only (its CM tab shows no table); values are converted at 2.54 cm per inch.",
      "Labels are printed with en dashes ('3–4YR'); stored with hyphens. 5-6YR, 7-8YR and 8-9YR print single chest or waist values; stored as printed.",
      "The guide prints one Kidswear table with no boys/girls split, so it serves every kids department.",
    ],
  };
}

export const LYLE_SCOTT: BrandSeed = {
  brandKey: BRAND,
  brandName: "Lyle & Scott",
  charts: [MEN, BIG_TALL, kids("kids-boys"), kids("kids-girls"), kids("kids-unisex")].flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [
      { departments: ["women"], reason: "Lyle & Scott sells menswear and kidswear only; the guide has no women's table." },
      { departments: ["unisex"], reason: "The guide is split into menswear, big & tall and kidswear; no unisex adult table." },
    ],
    gaps: [
      { leaves: ["kids-girls:top:bra"], reason: "Persona does not carry lingerie." },
      {
        leaves: [...leafKeysFor("men", "footwear"), ...leafKeysFor("kids-boys", "footwear"), ...leafKeysFor("kids-girls", "footwear"), ...leafKeysFor("kids-unisex", "footwear")],
        reason: "'FOOTWEAR' is a UK 6-12 / EU 40-46 / US 7-13 conversion with no foot length.",
      },
    ],
  },
  unmodelledTables: [
    {
      sourceTableId: "footwear",
      sourceTitle: "FOOTWEAR",
      sourceUrl: SOURCE_URL,
      audience: "mens",
      sizingCategory: "footwear",
      applicability: {},
      decidingMeasurements: [],
      coversLeaves: [],
      expectedLabels: { primary: ["6", "7", "8", "9", "10", "11", "12"] },
      verification: VERIFIED,
      state: "unsupported",
      reason: "UK/EU/US conversion only; no foot length.",
    },
  ],
  sourcesChecked: [{ url: SOURCE_URL, result: "Menswear (CM/IN), Big & Tall (CM/IN), Kidswear (inches), Footwear (conversion)." }],
};
