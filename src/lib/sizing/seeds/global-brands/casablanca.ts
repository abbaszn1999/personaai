import { leafKeysFor } from "@/modules/store/mapping/persona-taxonomy";
import { tableCharts, type BrandSeed, type OfficialTable } from "../build";
import { exact } from "../types";

/**
 * Casablanca (Paris), transcribed from the brand's own size guide page.
 *
 *   https://casablancaparis.com/pages/size-guide
 *
 * Captured in a real browser on 2026-12-05. The page has: International Mens Conversion with Chest,
 * Inseam, Waist and Hip tables (inches and cm, one value per size); International Womens Conversion
 * (labels only); and a Sneakers table (UK / EU / US / cm).
 */

const BRAND = "casablanca";
const SOURCE_URL = "https://casablancaparis.com/pages/size-guide";
const VERIFIED = {
  verifiedAt: "2026-12-05",
  status: "verified" as const,
  locale: "en-GB",
  evidenceLocator: "size guide page tables (capture sha256 prefix 2d4a55479fd6669b)",
};

const MEN: OfficialTable = {
  brandKey: BRAND,
  sourceTableId: "mens",
  title: "International Mens Conversion / Chest / Inseam / Waist / Hip",
  url: SOURCE_URL,
  audience: "mens",
  verification: VERIFIED,
  sizes: ["XS", "S", "M", "L", "XL", "XXL", "XXXL"],
  aliases: {
    uk: ["34", "36", "38", "40", "42", "44", "46"],
    us: ["34", "36", "38", "40", "42", "44", "46"],
    fr: ["44", "46", "48", "50", "52", "54", "56"],
    it: ["44", "46", "48", "50", "52", "54", "56"],
    eu: ["44", "46", "48", "50", "52", "54", "56"],
    de: ["44", "46", "48", "50", "52", "54", "56"],
    jp: ["36", "37", "38", "39", "41", "42", "44"],
    kr: ["90", "95", "100", "105", "110", "115", "120"],
  },
  bounds: {
    chest: exact([88, 92, 96, 100, 104, 108, 112]),
    waist: exact([76, 80, 84, 88, 92, 96, 100]),
    hip: exact([88, 92, 96, 100, 104, 108, 112]),
    inseam: exact([80, 81, 82, 83, 84, 85, 86]),
  },
  points: true,
  scopes: [
    { group: "tops", variant: "Men Tops", leaves: leafKeysFor("men", "top") },
    { group: "bottoms", variant: "Men Bottoms", leaves: leafKeysFor("men", "bottom") },
    { group: "dresses", variant: "Men Full-body", leaves: leafKeysFor("men", "full-body") },
    { group: "outerwear", variant: "Men Outerwear", leaves: leafKeysFor("men", "outerwear") },
  ],
  notes: [
    "cm rows stored; each size prints one value. XXXL hip prints '108cm' beside 44\" (112 cm), repeating XXL; stored as 112 from the inch column, matching XXXL chest.",
    "The conversion's 'Denim' (28-40) and China Top/Bottom rows are not stored as aliases.",
  ],
};

export const CASABLANCA: BrandSeed = {
  brandKey: BRAND,
  brandName: "Casablanca",
  charts: [MEN].flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [
      { departments: ["women"], reason: "'International Womens Conversion' maps XXS-XL to Denim/UK/US/FR/IT/EU/JP/KR/China labels only; no body measurements." },
      { departments: ["unisex", "kids-boys", "kids-girls", "kids-unisex"], reason: "The size guide covers men's and women's sizing only." },
    ],
    gaps: [{ leaves: leafKeysFor("men", "footwear"), reason: "The Sneakers table is not usable as printed (see unmodelled table)." }],
  },
  unmodelledTables: [
    {
      sourceTableId: "sneakers",
      sourceTitle: "Sneakers",
      sourceUrl: SOURCE_URL,
      audience: "mens",
      sizingCategory: "footwear",
      applicability: {},
      decidingMeasurements: [],
      coversLeaves: [],
      expectedLabels: { primary: ["3.5", "4", "4.5", "5", "5.5", "6", "6.5", "7", "7.5", "8", "8.5", "9", "9.5", "10", "10.5", "11", "11.5", "12", "12.5", "13", "13.5", "14.5"] },
      verification: VERIFIED,
      state: "unsupported",
      reason:
        "UK/EU/US with a 'cm' column that is not monotonic (UK 8 = 27.2, UK 8.5 = 27); the column is unlabelled (foot or insole length) and changes step from 0.4 to 0.5 at that point, so it cannot be stored without guessing.",
    },
  ],
  sourcesChecked: [{ url: SOURCE_URL, result: "Men's conversion + chest/inseam/waist/hip; women's conversion only; sneakers UK/EU/US/cm." }],
};
