import { leafKeysFor } from "@/modules/store/mapping/persona-taxonomy";
import { tableCharts, type BrandSeed, type OfficialTable } from "../build";
import type { SeedBound } from "../types";

/**
 * Mew Mews (womenswear: dresses, clothing, swimwear), transcribed from the brand's own size guide.
 *
 *   https://mewmews.com/pages/size-guide
 *
 * Captured in a real browser on 2026-12-04 (page capture sha256 prefix fdc38a2e495a9cdc). The page
 * says most styles come in S, M or L and shows one image, "Mew_Mews_Size_Guide_2.png" (sha256 prefix
 * 7ff6bd5f0144e862), with bust, waist and hip ranges in inches and CM for XS-XL. The CM rows are stored.
 */

const BRAND = "mew_mews";
const SOURCE_URL = "https://mewmews.com/pages/size-guide";
const s = (a: number, b: number): SeedBound => [a, b];

const CHART: OfficialTable = {
  brandKey: BRAND,
  sourceTableId: "size-guide",
  title: "Size Guide",
  url: SOURCE_URL,
  audience: "womens",
  verification: {
    verifiedAt: "2026-12-04",
    status: "verified",
    locale: "en",
    evidenceLocator: "Size Guide page image Mew_Mews_Size_Guide_2.png (sha256 prefix 7ff6bd5f0144e862); page capture fdc38a2e495a9cdc",
  },
  sizes: ["XS", "S", "M", "L", "XL"],
  bounds: {
    chest: [s(78, 81), s(82, 85), s(86, 89), s(90, 93), s(94, 97)],
    waist: [s(61, 64), s(65, 68), s(69, 72), s(73, 76), s(77, 80)],
    hip: [s(85, 88), s(89, 92), s(93, 96), s(97, 100), s(101, 104)],
  },
  scopes: [
    { group: "dresses", variant: "Women Full-body", leaves: leafKeysFor("women", "full-body") },
    { group: "tops", variant: "Women Tops", leaves: leafKeysFor("women", "top").filter((leaf) => leaf !== "women:top:bra") },
    { group: "bottoms", variant: "Women Bottoms", leaves: leafKeysFor("women", "bottom") },
    { group: "outerwear", variant: "Women Outerwear", leaves: leafKeysFor("women", "outerwear") },
  ],
  notes: [
    "CM ranges as printed. The brand's fit note says its fabrics allow being 1\" / 2.5 cm smaller or larger than these measurements.",
    "The page says most product pages carry their own size table; this is the brand-wide guide.",
  ],
};

export const MEW_MEWS: BrandSeed = {
  brandKey: BRAND,
  brandName: "Mew Mews",
  charts: tableCharts(CHART),
  audit: {
    unsupportedDepartments: [
      { departments: ["men", "unisex"], reason: "Mew Mews is a womenswear brand; the size guide covers women only." },
      { departments: ["kids-girls", "kids-boys", "kids-unisex"], reason: "No kids table is published." },
    ],
    gaps: [
      { leaves: ["women:top:bra"], reason: "No bra table is published, and Persona does not carry lingerie." },
      { leaves: leafKeysFor("women", "footwear"), reason: "No footwear table is published." },
    ],
  },
  unmodelledTables: [],
  sourcesChecked: [
    { url: SOURCE_URL, result: "One size-guide image (XS-XL, bust/waist/hip in inches and CM) plus a fit-advice image without measurements." },
  ],
};
