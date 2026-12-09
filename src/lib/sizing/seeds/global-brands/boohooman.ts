import { leafKeysFor } from "@/modules/store/mapping/persona-taxonomy";
import { tableCharts, type BrandSeed, type OfficialTable } from "../build";
import { exact } from "../types";

/**
 * BoohooMAN, transcribed from the brand's own size guide.
 *
 *   https://www.boohooman.com/pages/informational/size-guide   ("Mens Size Guides")
 *
 * The page is rendered client-side; it was captured in a real browser on 2026-12-04 and every table
 * below is read from that capture. All body measurements are printed as one reference number per
 * size, so every chart is flagged as point values rather than given invented widths. Only the CM
 * rows are used; the INCH rows are the same values in inches and are not stored.
 *
 * Plus and Tall are separate official ranges with their own tables. They are published as fit-class
 * charts (`applicability.fitClass`), so they are used only for products flagged Plus or Tall and never
 * displace the main-range tables.
 */

const BRAND = "boohooman";
const URL = "https://www.boohooman.com/pages/informational/size-guide";
const VERIFIED = {
  verifiedAt: "2026-12-04",
  status: "verified" as const,
  locale: "en-IE",
  evidenceLocator: "Mens Size Guides page, rendered capture (sha256 prefix 9f0e8befd94a45c6)",
};

const MEN_TOPS = leafKeysFor("men", "top");
const MEN_OUTERWEAR_CASUAL = ["men:outerwear:jacket", "men:outerwear:cardigan", "men:outerwear:activewear-jacket"];
const MEN_TAILORED = ["men:outerwear:blazer"];
const MEN_ELASTIC_BOTTOMS = ["men:bottom:trouser", "men:bottom:activewear-bottom"];
const MEN_DENIM = ["men:bottom:jean"];

type Range = "Main" | "Plus" | "Tall";

function fit(range: Range): Pick<OfficialTable, "applicability"> {
  return range === "Main" ? {} : { applicability: { fitClass: range, market: "UK" } };
}

/** Variant names carry the range word, which is also what keeps a fit chart off un-flagged products. */
function variant(range: Range, name: string): string {
  return range === "Main" ? `Men ${name}` : `Men ${range} ${name}`;
}

function topsAndOuterwear(range: Range, input: {
  heading: string;
  sizes: string[];
  ukUsAu: string[];
  eu: string[];
  chest: number[];
  notes?: string[];
}): OfficialTable {
  return {
    brandKey: BRAND,
    sourceTableId: `${range.toLowerCase()}-tops-and-outerwear`,
    title: input.heading,
    url: URL,
    audience: "mens",
    verification: VERIFIED,
    sizes: input.sizes,
    aliases: { uk: input.ukUsAu, us: input.ukUsAu, au: input.ukUsAu, eu: input.eu },
    bounds: { chest: exact(input.chest) },
    points: true,
    ...fit(range),
    scopes: [
      { group: "tops", variant: variant(range, "Tops"), leaves: MEN_TOPS },
      { group: "outerwear", variant: variant(range, "Outerwear"), leaves: MEN_OUTERWEAR_CASUAL },
    ],
    notes: input.notes,
  };
}

function tailored(range: Range, input: {
  heading: string;
  sizes: string[];
  eu: string[];
  chest: number[];
  notes?: string[];
}): OfficialTable {
  return {
    brandKey: BRAND,
    sourceTableId: `${range.toLowerCase()}-tailored-jackets`,
    title: input.heading,
    url: URL,
    audience: "mens",
    verification: VERIFIED,
    sizes: input.sizes,
    aliases: { uk: input.sizes, us: input.sizes, au: input.sizes, eu: input.eu },
    bounds: { chest: exact(input.chest) },
    points: true,
    ...fit(range),
    scopes: [{ group: "outerwear", variant: variant(range, "Tailored Jackets"), leaves: MEN_TAILORED }],
    notes: input.notes,
  };
}

function bottoms(range: Range, kind: "elastic" | "denim", input: {
  heading: string;
  sizes: string[];
  ukUsAu: string[];
  eu: string[];
  waist: number[];
  hip: number[];
  inseam: number[];
  notes?: string[];
}): OfficialTable {
  return {
    brandKey: BRAND,
    sourceTableId: `${range.toLowerCase()}-${kind === "elastic" ? "joggers-casual-trousers" : "denim-fixed-waist-trousers"}`,
    title: input.heading,
    url: URL,
    audience: "mens",
    verification: VERIFIED,
    sizes: input.sizes,
    aliases: { uk: input.ukUsAu, us: input.ukUsAu, au: input.ukUsAu, eu: input.eu },
    bounds: { waist: exact(input.waist), hip: exact(input.hip), inseam: exact(input.inseam) },
    points: true,
    ...fit(range),
    scopes: [
      kind === "elastic"
        ? { group: "bottoms", variant: variant(range, "Joggers & Casual Trousers"), leaves: MEN_ELASTIC_BOTTOMS }
        : { group: "bottoms", variant: variant(range, "Denim & Fixed Waist Trousers"), leaves: MEN_DENIM },
    ],
    notes: input.notes,
  };
}

const ELASTIC_NOTE =
  "Claims trousers as well as joggers: the fixed-waist table prints identical waist/hip/inseam values under waist-inch labels, which this table already carries as its UK/US/AUS alias, so both label styles resolve to the same rows.";

const TABLES: OfficialTable[] = [
  // ── Main range ───────────────────────────────────────────────────────────────────────────────
  topsAndOuterwear("Main", {
    heading: "Main Range - Tops & Outerwear",
    sizes: ["XS", "S", "M", "L", "XL"],
    ukUsAu: ["34", "36", "38", "40", "42"],
    eu: ["44", "46", "48", "50", "52"],
    chest: [86.5, 91.5, 96.5, 102.5, 108.5],
  }),
  tailored("Main", {
    heading: "Main Range - Tailored Jackets",
    sizes: ["34", "36", "38", "40", "42"],
    eu: ["44", "46", "48", "50", "52"],
    chest: [86.5, 91.5, 96.5, 102.5, 108.5],
  }),
  bottoms("Main", "elastic", {
    heading: "MAIN RANGE - Joggers & Casual Trousers (elastic waist)",
    sizes: ["XS", "S", "M", "L", "XL"],
    ukUsAu: ["28", "30", "32", "34", "36"],
    eu: ["44", "46", "48", "50", "52"],
    waist: [73, 78, 83, 88, 93],
    hip: [86, 91, 96, 101, 106],
    inseam: [81, 81, 81, 81, 81],
    notes: [ELASTIC_NOTE],
  }),
  bottoms("Main", "denim", {
    heading: "MAIN RANGE - Denim bottoms & Trousers (fixed waist)",
    sizes: ["28", "30", "32", "34", "36"],
    ukUsAu: ["28", "30", "32", "34", "36"],
    eu: ["44", "46", "48", "50", "52"],
    waist: [73, 78, 83, 88, 93],
    hip: [86, 91, 96, 101, 106],
    inseam: [81, 81, 81, 81, 81],
  }),

  // ── Plus range ("designed to fit someone whos hight is 180cm (6ft 3") and above") ──────────────
  topsAndOuterwear("Plus", {
    heading: "PLUS - Tops & Outerwear",
    sizes: ["2XL", "3XL", "4XL", "5XL"],
    ukUsAu: ["44", "46", "48", "50"],
    eu: ["54", "56", "58", "60"],
    chest: [116.5, 124, 132.5, 140.5],
    notes: [
      "3XL chest prints 124 cm here and 124.5 cm in the Plus Tailored Jackets table; each table keeps its own printed value.",
      "The page's height note reads '180cm (6ft 3\")', which disagree with each other; height is not an adult chart field, so nothing depends on it.",
    ],
  }),
  tailored("Plus", {
    heading: "PLUS - Tailored Jackets",
    sizes: ["44", "46", "48", "50"],
    eu: ["54", "56", "58", "60"],
    chest: [116.5, 124.5, 132.5, 140.5],
  }),
  bottoms("Plus", "elastic", {
    heading: "PLUS - Joggers & Casual Trousers (elastic waist)",
    sizes: ["2XL", "3XL", "4XL", "5XL"],
    ukUsAu: ["38", "40", "42", "44"],
    eu: ["54", "56", "58", "60"],
    waist: [98, 103, 108, 113],
    hip: [111, 116, 121, 126],
    inseam: [81, 81, 81, 81],
    notes: [
      ELASTIC_NOTE,
      "The source's inside-leg row prints five 81 cm cells for four sizes; the extra trailing cell is dropped.",
    ],
  }),
  bottoms("Plus", "denim", {
    heading: "PLUS - Denim bottoms & Trousers (fixed waist)",
    sizes: ["38", "40", "42", "44", "46"],
    ukUsAu: ["38", "40", "42", "44", "46"],
    eu: ["54", "56", "58", "60", "62"],
    waist: [98, 103, 108, 113, 118],
    hip: [111, 116, 121, 126, 131],
    inseam: [81, 81, 81, 81, 81],
    notes: ["The source's inside-leg row prints six 81 cm cells for five sizes; the extra trailing cell is dropped."],
  }),

  // ── Tall range ("designed for someone whos hight is 193cm (6ft 4") and above") ─────────────────
  topsAndOuterwear("Tall", {
    heading: "TALL - Tops & Outerwear",
    sizes: ["S", "M", "L", "XL", "XXL"],
    ukUsAu: ["36", "38", "40", "42", "44"],
    eu: ["46", "48", "50", "52", "54"],
    chest: [91.5, 96.5, 102.5, 108.5, 116.5],
  }),
  tailored("Tall", {
    heading: "TALL - Tailored Jackets",
    sizes: ["36", "38", "40", "42", "44"],
    eu: ["46", "48", "50", "52", "54"],
    chest: [91.5, 96.5, 102.5, 108.5, 116.5],
  }),
  bottoms("Tall", "elastic", {
    heading: "TALL - Joggers & Casual Trousers (elastic waist)",
    sizes: ["S", "M", "L", "X", "2XL"],
    ukUsAu: ["30", "32", "34", "36", "38"],
    eu: ["46", "48", "50", "52", "54"],
    waist: [78, 83, 88, 93, 98],
    hip: [91, 96, 101, 106, 111],
    inseam: [92, 92, 92, 92, 92],
    notes: [
      ELASTIC_NOTE,
      "The fourth label is printed as 'X' (between L and 2XL, UK 36 / EU 52). Kept as printed rather than corrected to XL; the row still resolves by its UK/US/AUS and EU labels.",
    ],
  }),
  bottoms("Tall", "denim", {
    heading: "TALL - Denim bottoms & Trousers (fixed waist)",
    sizes: ["30", "32", "34", "36", "38"],
    ukUsAu: ["30", "32", "34", "36", "38"],
    eu: ["46", "48", "50", "52", "54"],
    waist: [78, 83, 88, 93, 98],
    hip: [91, 96, 101, 106, 111],
    inseam: [92, 92, 92, 92, 92],
  }),
];

export const BOOHOOMAN: BrandSeed = {
  brandKey: BRAND,
  brandName: "BoohooMAN",
  charts: TABLES.flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [
      {
        departments: ["women", "unisex", "kids-boys", "kids-girls", "kids-unisex"],
        reason: "BoohooMAN is a menswear brand; its only size guide is 'Mens Size Guides'.",
      },
    ],
    gaps: [
      {
        leaves: ["men:bottom:short", "men:bottom:swim-short", "men:bottom:sleep-bottom"],
        reason:
          "The guide's bottoms tables are headed joggers/casual trousers and denim/fixed-waist trousers only; no shorts, swim or sleepwear table is published.",
      },
      {
        leaves: leafKeysFor("men", "full-body"),
        reason:
          "No full-body table is published. The Tailored Jackets table governs the jacket only, so it cannot size a two-piece suit, and co-ord sets have no table of their own.",
      },
      {
        leaves: leafKeysFor("men", "footwear"),
        reason: "'Mens Shoes' is a UK/EU/US/AUS conversion table with no foot length.",
      },
    ],
  },
  unmodelledTables: [
    {
      sourceTableId: "mens-shoes",
      sourceTitle: "Mens Shoes",
      sourceUrl: URL,
      audience: "mens",
      sizingCategory: "footwear",
      applicability: {},
      decidingMeasurements: [],
      coversLeaves: [],
      expectedLabels: { primary: ["5", "6", "7", "8", "9", "10", "11", "12"] },
      verification: VERIFIED,
      state: "unsupported",
      reason:
        "Conversion only: UK 5-12 / EU 39-47 / USA-CAN 6-13 / AUS-NZ 4-11 (AUS prints 4 for both UK 5 and UK 6). No foot length, the footwear group's deciding measurement.",
    },
  ],
  sourcesChecked: [
    {
      url: URL,
      result:
        "Mens Size Guides: Main, Plus and Tall tables for tops & outerwear, tailored jackets, joggers/casual trousers and denim/fixed-waist trousers; Mens Shoes conversion table. Captured 2026-12-04.",
    },
    { url: "https://www.boohooman.com/page/size-guide.html", result: "Redirects to the guide above." },
  ],
};
