import { leafKeysFor, type PersonaDepartmentId } from "@/modules/store/mapping/persona-taxonomy";
import { tableCharts, type BrandSeed, type OfficialTable } from "../build";
import type { SeedBound } from "../types";

/**
 * Schott N.Y.C., transcribed from the brand's own sizing page:
 *
 *   https://www.schottnyc.com/pages/sizing   ("JACKET SIZING"; the footer's 'Size Guides' link)
 *
 * Captured in a real browser on 2026-12-05. The page says jackets come either in S-M-L or "in chest
 * measurement sizes (in inches, measured just below the armpit area with your chest expanded)", and
 * the men's table gives each alpha size its U.S. chest size(s) and European size(s). The BIG table
 * prints chest (inches) for 1X-8X. Inches are stored in cm (x 2.54, one decimal).
 */

const BRAND = "schott";
const URL = "https://www.schottnyc.com/pages/sizing";
const VERIFIED = {
  verifiedAt: "2026-12-05",
  status: "verified" as const,
  locale: "en-US",
  evidenceLocator: "JACKET SIZING, MEN'S SIZES and BIG tables (capture sha256 prefix 7bf2896b19f59447)",
};
const cm = (inch: number) => Math.round(inch * 2.54 * 10) / 10;
const inches = (...cells: (number | [number, number])[]): SeedBound[] =>
  cells.map((cell) => (Array.isArray(cell) ? [cm(cell[0]), cm(cell[1])] : [cm(cell), cm(cell)]));
const outerwear = leafKeysFor("men", "outerwear");

const MEN: OfficialTable = {
  brandKey: BRAND,
  sourceTableId: "men-jackets",
  title: "Jacket Sizing - Men's Sizes",
  url: URL,
  audience: "mens",
  verification: VERIFIED,
  sizes: ["XS", "S", "M", "L", "XL", "2XL", "3XL", "4XL", "5XL", "6XL"],
  aliases: {
    us: ["34", ["36", "38"], "40", ["42", "44"], "46", ["48", "50"], "52", ["54", "56"], "58", ["60", "62"]],
    eu: [["42", "44"], ["46", "48"], ["50", "52"], ["54", "56"], ["58", "60"], ["62", "64"], "66", ["68", "70"], ["72", "74"], ["76", "78"]],
  },
  bounds: { chest: inches(34, [36, 38], 40, [42, 44], 46, [48, 50], 52, [54, 56], 58, [60, 62]) },
  points: true,
  scopes: [{ group: "outerwear", variant: "Men Jackets", leaves: outerwear }],
  notes: [
    "Chest is the 'Standard Sizing U.S.' chest size in inches (the page: chest measured just below the armpit), stored in cm; single-number sizes are points, paired ones ranges.",
    "The U.S. chest sizes and the European sizes are aliases; a pair such as '36-38' gives that alpha size both labels.",
  ],
};

const BIG: OfficialTable = {
  brandKey: BRAND,
  sourceTableId: "men-big",
  title: "Jacket Sizing - Big",
  url: URL,
  audience: "mens",
  verification: VERIFIED,
  sizes: ["1X", "2X", "3X", "4X", "5X", "6X", "7X", "8X"],
  bounds: { chest: inches([46, 48], [50, 52], [54, 56], [58, 60], [62, 64], [66, 68], [70, 72], [74, 76]) },
  scopes: [{ group: "outerwear", variant: "Men Big Jackets", leaves: outerwear }],
  notes: [
    "Chest is printed in inches and stored in cm.",
    "'SLEEVE LENGTH (from center back neck)' 32.5-33.5 ... 37-38 in is a centre-back-neck-to-wrist length, not arm length, and is not stored.",
  ],
};

const OTHER: PersonaDepartmentId[] = ["kids-girls", "kids-boys", "kids-unisex", "unisex"];

export const SCHOTT: BrandSeed = {
  brandKey: BRAND,
  brandName: "Schott N.Y.C.",
  charts: [MEN, BIG].flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [
      { departments: ["women"], reason: "The women's row maps XS-2XL to U.S. dress sizes 4-20 only; no measurement." },
      { departments: OTHER, reason: "Schott's sizing page covers men's and women's jackets only." },
    ],
    gaps: [
      {
        leaves: [...leafKeysFor("men", "top"), ...leafKeysFor("men", "bottom"), ...leafKeysFor("men", "full-body"), ...leafKeysFor("men", "footwear")],
        reason: "The sizing page is for jackets only; no tops, bottoms, full-body or footwear table.",
      },
    ],
  },
  unmodelledTables: [
    {
      sourceTableId: "women-sizes",
      sourceTitle: "Women's Sizes",
      sourceUrl: URL,
      audience: "womens",
      sizingCategory: "outerwear",
      applicability: {},
      decidingMeasurements: [],
      coversLeaves: [],
      expectedLabels: {},
      verification: VERIFIED,
      state: "unsupported",
      reason: "XS 4, S 6, M 8-10, L 12-14, XL 16, 2XL 18-20 (U.S. dress sizes); conversion only.",
    },
  ],
  sourcesChecked: [
    { url: URL, result: "Jacket sizing: men alpha -> US chest / European sizes, women alpha -> US dress size, BIG 1X-8X chest and sleeve." },
    { url: "https://www.schottnyc.com/pages/size-guide", result: "404; the footer 'Size Guides' link points to /pages/sizing." },
  ],
};
