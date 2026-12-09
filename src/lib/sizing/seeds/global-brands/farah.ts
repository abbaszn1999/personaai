import { leafKeysFor } from "@/modules/store/mapping/persona-taxonomy";
import { tableCharts, type BrandSeed, type OfficialTable } from "../build";
import { exact, type SeedBound } from "../types";

/**
 * Farah (menswear), transcribed from the brand's own size guide page.
 *
 *   https://www.farah.co.uk/pages/size-guide
 *
 * Captured in a real browser on 2026-12-05. Tabs: How to Measure, Tops (CM / IN), Trousers (waist
 * sizes), Bottoms ("Elasticated waistband bottoms", CM / IN) and Footwear. The "How to Measure" text
 * says chest, waist and inseam are body measurements. A "Jackets & Coats" panel (garment length and
 * sleeve only) is in the page source but commented out of the tab list.
 */

const BRAND = "farah";
const SOURCE_URL = "https://www.farah.co.uk/pages/size-guide";
const VERIFIED = {
  verifiedAt: "2026-12-05",
  status: "verified" as const,
  locale: "en-GB",
  evidenceLocator: "size guide page tab tables (capture sha256 prefix eeba5cf1d629d6f6)",
};
const cm = (...cells: string[]): SeedBound[] =>
  cells.map((cell) => {
    const [lo, hi = lo] = cell.split("-").map(Number);
    return [lo, hi] as [number, number];
  });
const base = (sourceTableId: string, title: string) => ({ brandKey: BRAND, sourceTableId, title, url: SOURCE_URL, audience: "mens" as const, verification: VERIFIED });
const INSEAM_NOTE = "'Inseam (Garment)' is a garment length, so it is not stored.";

const TOPS: OfficialTable = {
  ...base("tops", "Tops (CM)"),
  sizes: ["XS", "S", "M", "L", "XL", "XXL", "XXXL"],
  aliases: { eu: ["44", "46", "48", "50", "52", "54", "56"] },
  bounds: { chest: cm("84-89", "90-96", "97-103", "104-109", "110-115", "116-121", "121-127") },
  scopes: [
    { group: "tops", variant: "Men Tops", leaves: leafKeysFor("men", "top") },
    { group: "outerwear", variant: "Men Outerwear", leaves: leafKeysFor("men", "outerwear") },
    { group: "dresses", variant: "Men Full-body", leaves: leafKeysFor("men", "full-body") },
  ],
  notes: [
    "'Chest (Body) CM' stored. The Jackets & Coats panel is not shown on the page (commented out) and prints garment length/sleeve only, so outerwear uses the Tops table.",
  ],
};

const TROUSERS: OfficialTable = {
  ...base("trousers", "Trousers"),
  sizes: ["28", "29", "30", "31", "32", "33", "34", "36", "38", "40"],
  aliases: { eu: ["44", "45", "46", "47", "48", "49", "50", "52", "54", "56"] },
  bounds: { waist: exact([71, 73, 76, 79, 81, 84, 86, 91, 96, 101]) },
  points: true,
  scopes: [{ group: "bottoms", variant: "Men Trousers (waist sizes)", leaves: leafKeysFor("men", "bottom") }],
  notes: ["'Waist (Body)' prints one cm value per waist size.", `${INSEAM_NOTE} It prints 76 / 81 / 86 cm for 30(S) / 32(R) / 34(L) leg lengths.`],
};

const ELASTICATED: OfficialTable = {
  ...base("elasticated-bottoms", "Elasticated waistband bottoms (CM)"),
  sizes: ["XS", "S", "M", "L", "XL", "XXL"],
  aliases: { eu: [["44", "45"], ["46", "47"], ["48", "49"], ["50", "51"], ["52", "53"], ["54", "55", "56"]] },
  bounds: { waist: cm("70-74", "75-80", "81-86", "87-91", "92-96", "97-101") },
  scopes: [{ group: "bottoms", variant: "Men Elasticated Bottoms", leaves: leafKeysFor("men", "bottom") }],
  notes: [`${INSEAM_NOTE} It prints 81 cm for every size.`, "EU prints as ranges (44-45 ... 54-56); every EU size in a range is stored as an alias."],
};

export const FARAH: BrandSeed = {
  brandKey: BRAND,
  brandName: "Farah",
  charts: [TOPS, TROUSERS, ELASTICATED].flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [
      { departments: ["women", "unisex", "kids-boys", "kids-girls", "kids-unisex"], reason: "Farah's size guide is a men's size chart only." },
    ],
    gaps: [{ leaves: leafKeysFor("men", "footwear"), reason: "Footwear tab is a UK 6-12 / US / EU conversion with no foot length." }],
  },
  unmodelledTables: [
    {
      sourceTableId: "footwear",
      sourceTitle: "Footwear",
      sourceUrl: SOURCE_URL,
      audience: "mens",
      sizingCategory: "footwear",
      applicability: {},
      decidingMeasurements: [],
      coversLeaves: [],
      expectedLabels: { primary: ["6", "7", "8", "9", "10", "11", "12"] },
      verification: VERIFIED,
      state: "unsupported",
      reason: "UK/US/EU conversion only; no foot length.",
    },
  ],
  sourcesChecked: [{ url: SOURCE_URL, result: "Tops chest, Trousers waist (28-40), elasticated bottoms waist, footwear conversion; Jackets panel hidden (garment only)." }],
};
