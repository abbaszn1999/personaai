import { leafKeysFor } from "@/modules/store/mapping/persona-taxonomy";
import { tableCharts, type BrandSeed, type OfficialTable } from "../build";
import type { SeedBound } from "../types";

/**
 * Karen Millen (womenswear), transcribed from the brand's own size guide.
 *
 *   https://www.karenmillen.com/pages/informational/size-guide
 *
 * Captured in a real browser on 2026-12-04. The guide prints two body tables, "Main Range" (XS-L)
 * and "Plus" (XL and up), each column an alpha size spanning two UK sizes (XS = UK 4-6 ...), with
 * every body measurement given as a range across that span. Both are stored as printed: alpha
 * primary, the two-size conversions as paired aliases, the girths as ranges.
 *
 * The guide states that Petite and Tall "key measurements do not differ from standard body sizes",
 * so the Main Range chart is left unconstrained and serves those styles too. Plus is its own table
 * and carries `fitClass: "Plus"`.
 */

const BRAND = "karen_millen";
const SOURCE_URL = "https://www.karenmillen.com/pages/informational/size-guide";
const VERIFIED = {
  verifiedAt: "2026-12-04",
  status: "verified" as const,
  locale: "en-GB",
  evidenceLocator: "Size guide tables 'Main Range (CM)' and 'Plus (CM)' (capture sha256 prefix d64d8fffc675e30c)",
};

const pairs = (...values: [string, string][]) => values;
const ranges = (...values: [number, number][]): SeedBound[] => values;

const WOMEN_TOPS = leafKeysFor("women", "top").filter((leaf) => leaf !== "women:top:bra");

const scopes = (variant: string) => [
  { group: "tops" as const, variant, leaves: WOMEN_TOPS },
  { group: "bottoms" as const, variant, leaves: leafKeysFor("women", "bottom") },
  { group: "dresses" as const, variant, leaves: leafKeysFor("women", "full-body") },
  { group: "outerwear" as const, variant, leaves: leafKeysFor("women", "outerwear") },
];

const COMMON_NOTES = [
  "Each alpha column spans two UK sizes; the UK, AUS/NZ, USA/CAN, EU FR, EU DE and EU ITALY conversions are stored as the two sizes the column prints.",
  "Bust, waist and hip are printed as ranges across the column's two UK sizes and are stored as those ranges.",
  "The guide's inside-leg figures are garment leg lengths by style ('Leg Lengths'), not body measurements, so bottoms carry waist and hip only.",
];

const MAIN: OfficialTable = {
  brandKey: BRAND,
  sourceTableId: "main-range",
  title: "Main Range",
  url: SOURCE_URL,
  audience: "womens",
  verification: VERIFIED,
  sizes: ["XS", "S", "M", "L"],
  aliases: {
    uk: pairs(["4", "6"], ["8", "10"], ["12", "14"], ["16", "18"]),
    au: pairs(["4", "6"], ["8", "10"], ["12", "14"], ["16", "18"]),
    us: pairs(["0", "2"], ["4", "6"], ["8", "10"], ["12", "14"]),
    eu: pairs(["32", "34"], ["36", "38"], ["40", "42"], ["44", "46"]),
    fr: pairs(["32", "34"], ["36", "38"], ["40", "42"], ["44", "46"]),
    de: pairs(["30", "32"], ["34", "36"], ["38", "40"], ["42", "44"]),
    it: pairs(["36", "38"], ["40", "42"], ["44", "46"], ["48", "50"]),
  },
  bounds: {
    chest: ranges([80, 82.5], [85, 90], [95, 100], [105, 110]),
    waist: ranges([62, 64.5], [67, 72], [77, 82], [87, 93]),
    hip: ranges([88, 90.5], [93, 98], [103, 108], [113, 119]),
  },
  scopes: scopes("Women"),
  notes: [
    ...COMMON_NOTES,
    "Petite (5'3\" and under) and Tall (5'9\" / 175 cm and over) styles use these body sizes; the guide says their key measurements do not differ.",
  ],
};

const PLUS: OfficialTable = {
  brandKey: BRAND,
  sourceTableId: "plus",
  title: "Plus",
  url: SOURCE_URL,
  audience: "womens",
  verification: VERIFIED,
  sizes: ["XL", "XXL", "XXXL"],
  aliases: {
    uk: pairs(["20", "22"], ["24", "26"], ["28", "30"]),
    au: pairs(["20", "22"], ["24", "26"], ["28", "30"]),
    us: pairs(["16", "18"], ["20", "22"], ["24", "26"]),
    eu: pairs(["48", "50"], ["52", "54"], ["56", "58"]),
    fr: pairs(["48", "50"], ["52", "54"], ["56", "58"]),
    de: pairs(["46", "48"], ["50", "52"], ["54", "56"]),
    it: pairs(["52", "54"], ["56", "58"], ["60", "62"]),
  },
  bounds: {
    chest: ranges([117, 123], [129, 135], [141, 147]),
    waist: ranges([99, 105], [111, 117], [123, 129]),
    hip: ranges([125, 131], [137, 143], [149, 155]),
  },
  applicability: { fitClass: "Plus" },
  scopes: scopes("Women Plus"),
  notes: [
    ...COMMON_NOTES,
    "The source heads both the UK 24-26 and the UK 28-30 columns 'XXL' (CM and INCH tables alike). The second is stored as XXXL, the next size in the sequence, so the two rows stay distinct; its UK/US/EU conversions identify it unambiguously.",
  ],
};

const TABLES: OfficialTable[] = [MAIN, PLUS];

const LENGTH_ONLY = (id: string, title: string) => ({
  sourceTableId: id,
  sourceTitle: title,
  sourceUrl: SOURCE_URL,
  audience: "womens" as const,
  sizingCategory: id.startsWith("dress") ? ("dresses" as const) : ("bottoms" as const),
  applicability: {},
  decidingMeasurements: [],
  coversLeaves: [],
  expectedLabels: {},
  verification: VERIFIED,
  state: "unsupported" as const,
  reason:
    "Garment length by style for Regular/Plus, Petite and Tall; garment measurements, not body measurements, so not a size chart.",
});

export const KAREN_MILLEN: BrandSeed = {
  brandKey: BRAND,
  brandName: "Karen Millen",
  charts: TABLES.flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [
      {
        departments: ["men", "unisex"],
        reason: "The guide covers Karen Millen womenswear only; the site has no men's or unisex department.",
      },
      {
        departments: ["kids-boys", "kids-girls", "kids-unisex"],
        reason: "No kids table is published and the site has no kids department.",
      },
    ],
    gaps: [
      {
        leaves: ["women:top:bra"],
        reason: "No bra table is published, and Persona does not carry lingerie.",
      },
      {
        leaves: leafKeysFor("women", "footwear"),
        reason: "'Footwear' is a UK/EU/USA/AUS conversion table with no foot length.",
      },
    ],
  },
  unmodelledTables: [
    LENGTH_ONLY("leg-lengths", "Leg Lengths"),
    LENGTH_ONLY("skirt-lengths", "Skirt Lengths"),
    LENGTH_ONLY("dress-lengths", "Dress Lengths"),
    {
      sourceTableId: "footwear",
      sourceTitle: "Footwear",
      sourceUrl: SOURCE_URL,
      audience: "womens",
      sizingCategory: "footwear",
      applicability: {},
      decidingMeasurements: [],
      coversLeaves: [],
      expectedLabels: { primary: ["3", "4", "5", "6", "7", "8", "9"] },
      verification: VERIFIED,
      state: "unsupported",
      reason: "UK 3-9 / EU 36-42 / USA-CAN 5-11 / AUS-NZL 5-11 conversion only; no foot length.",
    },
  ],
  sourcesChecked: [
    { url: SOURCE_URL, result: "Main Range and Plus body tables (CM and INCH), leg/skirt/dress length tables, footwear conversion." },
    { url: "https://www.karenmillen.com/page/size-guide.html", result: "Serves the same guide." },
  ],
};
