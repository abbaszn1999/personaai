import { leafKeysFor } from "@/modules/store/mapping/persona-taxonomy";
import { tableCharts, type BrandSeed, type OfficialTable } from "../build";
import { exact, type SeedBound } from "../types";

/**
 * Maya Deluxe (UK womenswear and bridesmaid, with a girls' range), transcribed from the brand's own
 * size guide.
 *
 *   https://www.mayadeluxe.com/pages/size-guide
 *
 * Captured in a real browser on 2026-12-04. The guide's tabs (CM, INCHES, INTERNATIONAL, KIDS) are
 * images; they were downloaded from the brand's own CDN and read:
 *   CM tab "Size_Guide_Page_-_CM_1_1.png" (sha256 prefix 481123a55c7c2347),
 *   INTERNATIONAL tab (0830b32171bb9f95), KIDS tab (37eb3ffb4d127ffe).
 */

const BRAND = "maya_deluxe";
const SOURCE_URL = "https://www.mayadeluxe.com/pages/size-guide";
const verified = (tab: string, sha: string) => ({
  verifiedAt: "2026-12-04",
  status: "verified" as const,
  locale: "en-GB",
  evidenceLocator: `Size Guide page, ${tab} tab image (sha256 prefix ${sha}); page capture 3185c30aefe41266`,
});

const UK = ["6", "8", "10", "12", "14", "16", "18", "20", "22", "24", "26", "28", "30"];

const WOMEN: OfficialTable = {
  brandKey: BRAND,
  sourceTableId: "body-measurements",
  title: "Body Measurements",
  url: SOURCE_URL,
  audience: "womens",
  verification: verified("CM + INTERNATIONAL", "481123a55c7c2347 / 0830b32171bb9f95"),
  sizes: UK,
  aliases: {
    us: ["2", "4", "6", "8", "10", "12", "14", "16", "18", "20", "22", "24", "26"],
    eu: ["34", "36", "38", "40", "42", "44", "46", "48", "50", "52", "54", "56", "58"],
    au: UK,
    it: ["38", "40", "42", "44", "46", "48", "50", "52", "54", "56", "58", "60", "62"],
  },
  bounds: {
    chest: exact([79, 84, 89, 94, 99, 105, 111, 117, 123, 129, 135, 141, 147]),
    waist: exact([61, 66, 71, 76, 81, 87, 93, 99, 105, 111, 117, 123, 129]),
    hip: exact([85, 90, 95, 100, 105, 111, 117, 123, 129, 135, 141, 147, 153]),
  },
  points: true,
  scopes: [
    { group: "dresses", variant: "Women Full-body", leaves: leafKeysFor("women", "full-body") },
    { group: "tops", variant: "Women Tops", leaves: leafKeysFor("women", "top").filter((leaf) => leaf !== "women:top:bra") },
    { group: "bottoms", variant: "Women Bottoms", leaves: leafKeysFor("women", "bottom") },
    { group: "outerwear", variant: "Women Outerwear", leaves: leafKeysFor("women", "outerwear") },
  ],
  notes: [
    "Sizes are UK. US, EU, AU and IT come from the INTERNATIONAL tab, which covers the same UK 6-30 rows.",
    "The CM tab also prints a DRESS LENGTH table (mini/midi/midaxi/maxi garment lengths); garment lengths are not stored.",
  ],
};

const span = (a: number, b: number): SeedBound => [a, b];
const pt = (a: number): SeedBound => [a, a];

const KIDS: OfficialTable = {
  brandKey: BRAND,
  sourceTableId: "kids",
  title: "Kids",
  url: SOURCE_URL,
  audience: "girls",
  verification: verified("KIDS", "37eb3ffb4d127ffe"),
  sizes: ["3-4Y", "7-8Y", "9-10Y", "11Y", "12Y", "13Y", "14Y", "15Y"],
  aliases: { age: ["3-4 years", "7-8 years", "9-10 years", "11 years", "12 years", "13 years", "14 years", "15 years"] },
  bounds: {
    height: [span(98, 104), span(122, 128), span(134, 140), pt(144), pt(150), pt(156), pt(160), pt(164)],
    chest: [span(54, 56), span(63, 66), span(69, 72), pt(73), pt(76), pt(79), pt(82), pt(85)],
    waist: [span(53, 54), span(57, 58), span(60, 62), pt(64), pt(66), pt(68), pt(70), pt(72)],
    hip: [span(56, 60), span(66, 70), span(73, 77), span(80, 82), span(83, 85), span(86, 88), span(89, 91), span(92, 94)],
  },
  points: true,
  scopes: [
    { group: "dresses", variant: "Girls Full-body", leaves: leafKeysFor("kids-girls", "full-body") },
    { group: "tops", variant: "Girls Tops", leaves: leafKeysFor("kids-girls", "top").filter((leaf) => leaf !== "kids-girls:top:bra") },
    { group: "bottoms", variant: "Girls Bottoms", leaves: leafKeysFor("kids-girls", "bottom") },
    { group: "outerwear", variant: "Girls Outerwear", leaves: leafKeysFor("kids-girls", "outerwear") },
  ],
  notes: [
    "Values in CM as printed. The second column is printed '5-4 Y' (height 110-116, chest 58-61, waist 55-56, hip 62-64); the label is a misprint, so the column is withheld rather than guessed.",
    "The LENGTH row is a garment length and is not stored.",
  ],
};

export const MAYA_DELUXE: BrandSeed = {
  brandKey: BRAND,
  brandName: "Maya Deluxe",
  charts: [WOMEN, KIDS].flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [
      { departments: ["men", "unisex"], reason: "Maya Deluxe sells womenswear and girls' dresses; no men's chart is published." },
      { departments: ["kids-boys", "kids-unisex"], reason: "The KIDS tab serves the girls' range; no boys' chart is published." },
    ],
    gaps: [
      { leaves: ["women:top:bra", "kids-girls:top:bra"], reason: "No bra table is published, and Persona does not carry lingerie." },
      { leaves: [...leafKeysFor("women", "footwear"), ...leafKeysFor("kids-girls", "footwear")], reason: "No footwear table is published in the size guide." },
    ],
  },
  unmodelledTables: [
    {
      sourceTableId: "dress-length",
      sourceTitle: "Dress Length",
      sourceUrl: SOURCE_URL,
      audience: "womens",
      sizingCategory: "dresses",
      applicability: {},
      decidingMeasurements: [],
      coversLeaves: [],
      expectedLabels: {},
      verification: verified("CM", "481123a55c7c2347"),
      state: "unsupported",
      reason: "Garment lengths (mini/midi/midaxi/maxi) per size, not body measurements.",
    },
  ],
  sourcesChecked: [
    { url: SOURCE_URL, result: "Image tabs: CM body (UK 6-30) + dress length, INCHES (same), INTERNATIONAL (UK/US/EU/AU/IT), KIDS (3-4Y to 15Y, CM)." },
  ],
};
