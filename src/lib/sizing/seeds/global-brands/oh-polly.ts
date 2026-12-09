import { leafKeysFor } from "@/modules/store/mapping/persona-taxonomy";
import { tableCharts, type BrandSeed, type OfficialTable } from "../build";
import { exact, type SeedBound } from "../types";

/**
 * Oh Polly (womenswear), transcribed from the brand's own size guide page.
 *
 *   https://www.ohpolly.com/pages/size-guide
 *
 * Captured in a real browser on 2026-12-04. A selector switches between "Oh Polly Alpha Dual Sizing",
 * "Bo+Tee Alpha Dual Sizing" (the same values, XS-XXL), "Intimates Alpha Dual Sizing" (lingerie),
 * "Oh Polly Footwear Sizing", "Oh Polly Numerical Single Sizing" and "Swim Alpha Dual Sizing" (a
 * conversion with no measurements). All six tables are in the page markup.
 */

const BRAND = "oh_polly";
const SOURCE_URL = "https://www.ohpolly.com/pages/size-guide";
const VERIFIED = {
  verifiedAt: "2026-12-04",
  status: "verified" as const,
  locale: "en-GB",
  evidenceLocator: "Size Guide page tables (capture sha256 prefix e5b5a5b13a9781fa)",
};
const r = (...cells: string[]): SeedBound[] =>
  cells.map((cell) => {
    const [lo, hi = lo] = cell.split("-").map(Number);
    return [lo, hi] as [number, number];
  });

const APPAREL = (suffix: string) => [
  { group: "tops" as const, variant: `Women Tops${suffix}`, leaves: leafKeysFor("women", "top").filter((leaf) => !/:(bra|swim-top)$/.test(leaf)) },
  { group: "bottoms" as const, variant: `Women Bottoms${suffix}`, leaves: leafKeysFor("women", "bottom").filter((leaf) => !leaf.endsWith(":swim-bottom")) },
  { group: "dresses" as const, variant: `Women Full-body${suffix}`, leaves: leafKeysFor("women", "full-body").filter((leaf) => !leaf.endsWith(":swimsuit")) },
  { group: "outerwear" as const, variant: `Women Outerwear${suffix}`, leaves: leafKeysFor("women", "outerwear") },
];

const base = (sourceTableId: string, title: string) => ({
  brandKey: BRAND,
  sourceTableId,
  title,
  url: SOURCE_URL,
  audience: "womens" as const,
  verification: VERIFIED,
});

const ALPHA: OfficialTable = {
  ...base("alpha-dual-sizing", "Oh Polly Alpha Dual Sizing"),
  sizes: ["XXS", "XS", "S", "M", "L", "XL", "XXL"],
  bounds: {
    chest: r("76-80", "80-84", "88", "92-96", "100", "104-110", "116"),
    waist: r("56-60", "60-64", "68", "72-76", "80", "84-92", "98"),
    hip: r("84-88", "88-92", "96", "100-104", "108", "112-117", "123"),
  },
  points: true,
  scopes: APPAREL(" (Alpha)"),
  notes: [
    "S, L and XXL print one value per measurement; the dual sizes print ranges. Stored as printed.",
    "The UK/AU, US/CA and EU columns (S = UK 8, M = UK 10-12 ...) are not stored as aliases: the numerical chart below carries those labels with the same values, and two charts answering 'UK 8' would be ambiguous.",
    "'Bo+Tee Alpha Dual Sizing' prints the same XS-XXL values and is served by this chart.",
  ],
};

const NUMERIC: OfficialTable = {
  ...base("numerical-single-sizing", "Oh Polly Numerical Single Sizing"),
  sizes: ["4", "6", "8", "10", "12", "14", "16", "18"],
  aliases: {
    us: ["0", "2", "4", "6", "8", "10", "12", "14"],
    eu: ["32", "34", "36", "38", "40", "42", "44", "46"],
  },
  bounds: {
    chest: exact([80, 84, 88, 92, 96, 100, 104, 110]),
    waist: exact([60, 64, 68, 72, 76, 80, 84, 92]),
    hip: exact([88, 92, 96, 100, 104, 108, 112, 117]),
  },
  points: true,
  scopes: APPAREL(" (UK sizes)"),
  notes: ["Sizes are UK; cm values stored."],
};

const SHOES: OfficialTable = {
  ...base("footwear-sizing", "Oh Polly Footwear Sizing"),
  sizes: ["34", "36", "37", "38", "39", "40"],
  aliases: {
    us: ["4", "5", "6", "7", "7.5", "8.5"],
    uk: ["2", "3", "4", "5", "6", "7"],
  },
  bounds: { foot_length: exact([21.7, 22.64, 23.5, 24.37, 24.8, 25.67]) },
  points: true,
  scopes: [{ group: "footwear", variant: "Women Shoes", leaves: leafKeysFor("women", "footwear").filter((leaf) => !leaf.endsWith(":sock")) }],
  notes: ["Sizes are EU; foot length (cm) as printed."],
};

const unmodelled = (sourceTableId: string, sourceTitle: string, sizingCategory: "tops" | "bottoms", reason: string) => ({
  sourceTableId,
  sourceTitle,
  sourceUrl: SOURCE_URL,
  audience: "womens" as const,
  sizingCategory,
  applicability: {},
  decidingMeasurements: [],
  coversLeaves: [],
  expectedLabels: {},
  verification: VERIFIED,
  state: "unsupported" as const,
  reason,
});

export const OH_POLLY: BrandSeed = {
  brandKey: BRAND,
  brandName: "Oh Polly",
  charts: [ALPHA, NUMERIC, SHOES].flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [
      { departments: ["men", "unisex"], reason: "Oh Polly is a womenswear brand; the guide covers women only." },
      { departments: ["kids-girls", "kids-boys", "kids-unisex"], reason: "Oh Polly sells no kidswear; no kids table is published." },
    ],
    gaps: [
      { leaves: ["women:top:bra"], reason: "Persona does not carry lingerie ('Intimates Alpha Dual Sizing' is not stored)." },
      {
        leaves: ["women:top:swim-top", "women:bottom:swim-bottom", "women:full-body:swimsuit"],
        reason: "'Swim Alpha Dual Sizing' is a UK/EU/US conversion with no body measurements.",
      },
      { leaves: ["women:footwear:sock"], reason: "No sock table is published." },
    ],
  },
  unmodelledTables: [
    unmodelled("intimates-alpha-dual-sizing", "Intimates Alpha Dual Sizing", "tops", "Lingerie; Persona does not carry lingerie."),
    unmodelled("swim-alpha-dual-sizing", "Swim Alpha Dual Sizing", "tops", "XXS-XXL (with S+) to UK/EU/US conversion only; no body measurements."),
  ],
  sourcesChecked: [{ url: SOURCE_URL, result: "Alpha dual, Bo+Tee alpha dual, intimates, footwear, numerical single and swim tables." }],
};
