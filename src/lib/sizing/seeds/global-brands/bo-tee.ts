import { leafKeysFor } from "@/modules/store/mapping/persona-taxonomy";
import { tableCharts, type BrandSeed, type OfficialTable } from "../build";
import type { SeedBound } from "../types";

/**
 * Bo+Tee (womenswear and activewear), transcribed from the brand's own size guide page.
 *
 *   https://boandtee.com/pages/size-guide
 *
 * Captured in a real browser on 2026-12-04. One table (Cm / Inches toggle; the cm table is stored).
 */

const BRAND = "bo_tee";
const SOURCE_URL = "https://boandtee.com/pages/size-guide";
const VERIFIED = {
  verifiedAt: "2026-12-04",
  status: "verified" as const,
  locale: "en-GB",
  evidenceLocator: "size guide page table (capture sha256 prefix d2d85e3fa799bbce)",
};
const cm = (...cells: string[]): SeedBound[] =>
  cells.map((cell) => {
    const [lo, hi = lo] = cell.split("-").map(Number);
    return [lo, hi] as [number, number];
  });
const split = (...cells: string[]) => cells.map((cell) => (cell.includes("-") ? cell.split("-") : cell));
const UK = split("2-4", "4-6", "8", "10-12", "14", "16-18", "20");

const WOMEN: OfficialTable = {
  brandKey: BRAND,
  sourceTableId: "size-guide",
  title: "size guide",
  url: SOURCE_URL,
  audience: "womens",
  verification: VERIFIED,
  sizes: ["XXS", "XS", "S", "M", "L", "XL", "XXL"],
  aliases: {
    uk: UK,
    au: UK,
    us: split("00-0", "0-2", "4", "6-8", "10", "12-14", "16"),
    eu: split("30-32", "32-34", "36", "38-40", "42", "44-46", "48"),
  },
  bounds: {
    chest: cm("76-80", "80-84", "88", "92-96", "100", "104-110", "116"),
    waist: cm("56-60", "60-64", "68", "72-76", "80", "84-92", "98"),
    hip: cm("84-88", "88-92", "96", "100-104", "108", "112-117", "123"),
  },
  points: true,
  scopes: [
    { group: "tops", variant: "Women Tops", leaves: leafKeysFor("women", "top").filter((leaf) => !leaf.endsWith(":bra")) },
    { group: "bottoms", variant: "Women Bottoms", leaves: leafKeysFor("women", "bottom") },
    { group: "dresses", variant: "Women Full-body", leaves: leafKeysFor("women", "full-body") },
    { group: "outerwear", variant: "Women Outerwear", leaves: leafKeysFor("women", "outerwear") },
  ],
  notes: [
    "Bust stored as chest. S, L and XXL print one number per measurement while the other sizes print ranges; stored as printed (single values are reference points).",
    "The size column is printed 'UK/AU', so the UK labels are also stored as AU. Two-size labels (e.g. UK 2-4, US 00-0) are stored as both labels.",
  ],
};

export const BO_TEE: BrandSeed = {
  brandKey: BRAND,
  brandName: "Bo+Tee",
  charts: [WOMEN].flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [
      { departments: ["men", "unisex", "kids-boys", "kids-girls", "kids-unisex"], reason: "Bo+Tee sells womenswear only; the size guide has one women's table." },
    ],
    gaps: [
      { leaves: ["women:top:bra"], reason: "Persona does not carry lingerie." },
      { leaves: leafKeysFor("women", "footwear"), reason: "The size guide has no footwear table." },
    ],
  },
  unmodelledTables: [],
  sourcesChecked: [{ url: SOURCE_URL, result: "One table: XXS-XXL with UK/AU, US, EU and bust/waist/hips (cm and inches)." }],
};
