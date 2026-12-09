import { leafKeysFor } from "@/modules/store/mapping/persona-taxonomy";
import { tableCharts, type BrandSeed, type OfficialTable, type TableScope } from "../build";
import { exact } from "../types";

/**
 * PrettyLittleThing, transcribed from the brand's own size guide.
 *
 *   https://www.prettylittlething.com/pages/informational/size-guide
 *
 * Captured in a real browser on 2026-12-04. The page prints six body tables, one per range (Main,
 * Petite, Tall, Shape, Plus, Maternity), each as one number per size, and states: "All measurements
 * are body measurements, not garment measurements. Centimetre values are converted from the inch
 * measurements." Footwear is a conversion table only.
 *
 * Main is the unconstrained chart. The other ranges are their own fit-class charts
 * (`applicability.fitClass`), used only for products flagged with that range.
 */

const BRAND = "prettylittlething";
const URL = "https://www.prettylittlething.com/pages/informational/size-guide";
const VERIFIED = {
  verifiedAt: "2026-12-04",
  status: "verified" as const,
  locale: "en-GB",
  evidenceLocator: "UK size guide, range tables Main/Petite/Tall/Shape/Plus/Maternity (capture sha256 prefix 0838a143a848544c)",
};

type Range = "Main" | "Petite" | "Tall" | "Shape" | "Plus" | "Maternity";

const TOPS = leafKeysFor("women", "top").filter((leaf) => leaf !== "women:top:bra");
const BOTTOMS = leafKeysFor("women", "bottom");
const FULL_BODY = leafKeysFor("women", "full-body");
const OUTERWEAR = leafKeysFor("women", "outerwear");

const COMMON_NOTES = [
  "Body values are printed as one number per size (point values); no widths are invented.",
  "The source's 'Low hip' column is stored as hip.",
  "The source's 'EU' column repeats the UK number (EU 4, 6, 8 ...) and is not stored as an EU size; the French column (FR 32, 34 ...) is stored as fr.",
  "Centimetres are the source's own conversion of its inch values; the cm figures are transcribed as printed.",
];

function variant(range: Range, group: string): string {
  return range === "Main" ? `Women ${group}` : `Women ${range} ${group}`;
}

function rangeTable(range: Range, rows: [uk: number, us: string, fr: number, bust: number, waist: number | null, hip: number][], extraNotes: string[] = []): OfficialTable {
  const uk = rows.map(([size]) => String(size));
  const hasWaist = rows.every(([, , , , waist]) => waist !== null);
  const scopes: TableScope[] = [
    { group: "tops", variant: variant(range, "Tops"), leaves: TOPS },
    ...(hasWaist ? [{ group: "bottoms" as const, variant: variant(range, "Bottoms"), leaves: BOTTOMS }] : []),
    { group: "dresses", variant: variant(range, "Dresses"), leaves: FULL_BODY },
    { group: "outerwear", variant: variant(range, "Outerwear"), leaves: OUTERWEAR },
  ];
  return {
    brandKey: BRAND,
    sourceTableId: `${range.toLowerCase()}-range`,
    title: range === "Main" ? "Main range" : range,
    url: URL,
    audience: "womens",
    verification: VERIFIED,
    sizes: uk,
    aliases: { uk, us: rows.map(([, us]) => us), au: uk, fr: rows.map(([, , fr]) => String(fr)) },
    bounds: {
      chest: exact(rows.map(([, , , bust]) => bust)),
      ...(hasWaist ? { waist: exact(rows.map(([, , , , waist]) => waist as number)) } : {}),
      hip: exact(rows.map(([, , , , , hip]) => hip)),
    },
    points: true,
    ...(range === "Main" ? {} : { applicability: { fitClass: range, market: "UK" } }),
    scopes,
    notes: [...COMMON_NOTES, ...extraNotes],
  };
}

/**
 * The product-page size modal ("Size Guide", INCH/CM switch) prints a second, alpha-labelled table
 * per range: "Main Range - Clothing" (XS-XL), "Petite Range - Clothing" (XS-L) and "Plus Range -
 * Clothing" (L-4XL). Its cm figures are the page's own conversion of its inch values and differ from
 * the informational guide by up to ~1.5 cm (e.g. XS / UK 4 bust 78.5 here, 80 on the guide page), so
 * they are kept as their own charts for alpha-labelled products, transcribed in the CM view.
 *
 * These charts carry only the alpha label. The modal also prints which UK/EU/US/AUS/FR sizes each
 * letter spans (S = UK 6-8 ...); those are recorded in the notes rather than as aliases, because UK-
 * numbered products are sized by the guide tables above and an alias here would make both charts
 * answer the same labels.
 */
function alphaTable(range: "Main" | "Petite" | "Plus", input: {
  sizes: string[];
  bust: [number, number][];
  waist: [number, number][];
  hip: [number, number][];
  spans: string;
  extraNotes?: string[];
}): OfficialTable {
  return {
    brandKey: BRAND,
    sourceTableId: `${range.toLowerCase()}-range-clothing-alpha`,
    title: `${range} Range - Clothing`,
    url: PDP_URL,
    audience: "womens",
    verification: {
      ...VERIFIED,
      evidenceLocator: `Product-page size modal, '${range} Range - Clothing' tab, CM view (evidence/prettylittlething/pdp-${range === "Main" ? "main" : range.toLowerCase()}-alpha.json)`,
    },
    sizes: input.sizes,
    bounds: { chest: input.bust, waist: input.waist, hip: input.hip },
    // The end sizes are printed as one number each; the spanning sizes as ranges.
    points: true,
    ...(range === "Main" ? {} : { applicability: { fitClass: range, market: "UK" } }),
    scopes: [
      { group: "tops", variant: variant(range, "Alpha Tops"), leaves: TOPS },
      { group: "bottoms", variant: variant(range, "Alpha Bottoms"), leaves: BOTTOMS },
      { group: "dresses", variant: variant(range, "Alpha Dresses"), leaves: FULL_BODY },
      { group: "outerwear", variant: variant(range, "Alpha Outerwear"), leaves: OUTERWEAR },
    ],
    notes: [
      "The source prints the end sizes as one number (stored as points, no widths invented) and each spanning size as a range.",
      "The source's 'Low hip' row is stored as hip.",
      `Printed size spans: ${input.spans}.`,
      ...(input.extraNotes ?? []),
    ],
  };
}

const PDP_URL = "https://www.prettylittlething.com/product/plt-logo-oversized-hoodie_plt03933";

const ALPHA_TABLES: OfficialTable[] = [
  alphaTable("Main", {
    sizes: ["XS", "S", "M", "L", "XL"],
    bust: [[78.5, 78.5], [80.8, 85.9], [90.9, 95.8], [100.8, 105.9], [111.8, 111.8]],
    waist: [[60.5, 60.5], [63, 67.8], [72.9, 78], [82.8, 87.9], [94, 94]],
    hip: [[86.4, 86.4], [88.9, 94], [98.8, 103.9], [109, 113.8], [119.9, 119.9]],
    spans: "XS = UK/EU/AUS 4, US 0, FR 32; S = 6-8, US 2-4, FR 34-36; M = 10-12, US 6-8, FR 38-40; L = 14-16, US 10-12, FR 42-44; XL = 18, US 14, FR 46",
  }),
  alphaTable("Petite", {
    sizes: ["XS", "S", "M", "L"],
    bust: [[75.9, 78.5], [80.8, 85.9], [90.9, 95.8], [100.8, 105.9]],
    waist: [[57.9, 60.5], [63, 67.8], [72.9, 78], [82.8, 87.9]],
    hip: [[84.1, 86.4], [88.9, 94], [98.8, 103.9], [109, 113.8]],
    spans: "XS = UK/EU/AUS 2-4, US 00-0, FR 30-32; S = 6-8; M = 10-12; L = 14-16 (US 2-4 / 6-8 / 10-12, FR 34-36 / 38-40 / 42-44)",
  }),
  alphaTable("Plus", {
    sizes: ["L", "XL", "2XL", "3XL", "4XL"],
    bust: [[105.9, 105.9], [112, 118.1], [124, 130], [135.9, 142], [148.1, 148.1]],
    waist: [[87.9, 87.9], [94, 100.1], [105.9, 112], [118.1, 124], [130, 130]],
    hip: [[114, 114], [119.9, 126], [132.1, 137.9], [144, 150.1], [156, 156]],
    spans: "L = UK/EU/AUS 16, FR 44; XL = 18-20, FR 46-48; 2XL = 22-24, FR 50-52; 3XL = 26-28, FR 54-56; 4XL = 30, FR 58",
    extraNotes: [
      "The US/CA row prints 3XL as '22 - 26' and 4XL as '26', overlapping at US 26 (the UK spans imply 22-24 for 3XL); recorded here as printed.",
    ],
  }),
];

const TABLES: OfficialTable[] = [
  ...ALPHA_TABLES,
  rangeTable("Main", [
    [4, "0", 32, 80, 62, 87.5],
    [6, "2", 34, 82.5, 65, 90],
    [8, "4", 36, 85, 67.5, 92.5],
    [10, "6", 38, 90, 72.5, 98],
    [12, "8", 40, 95, 77.5, 103],
    [14, "10", 42, 100.5, 82.5, 108],
    [16, "12", 44, 105.5, 87.5, 113],
    [18, "14", 46, 110.5, 92.5, 118],
  ]),
  rangeTable("Petite", [
    [2, "00", 30, 77.5, 59.5, 85],
    [4, "0", 32, 80, 62, 87.5],
    [6, "2", 34, 82.5, 65, 90],
    [8, "4", 36, 85, 67.5, 92.5],
    [10, "6", 38, 90, 72.5, 98],
    [12, "8", 40, 95, 77.5, 103],
    [14, "10", 42, 100.5, 82.5, 108],
    [16, "12", 44, 105.5, 87.5, 113],
  ]),
  rangeTable("Tall", [
    [4, "0", 32, 80, 62, 87.5],
    [6, "2", 34, 82.5, 65, 90],
    [8, "4", 36, 85, 67.5, 92.5],
    [10, "6", 38, 90, 72.5, 98],
    [12, "8", 40, 95, 77.5, 103],
    [14, "10", 42, 100.5, 82.5, 108],
    [16, "12", 44, 105.5, 87.5, 113],
    [18, "14", 46, 110.5, 92.5, 118],
  ]),
  rangeTable("Shape", [
    [4, "0", 32, 86.5, 62, 98],
    [6, "2", 34, 89, 65, 100.5],
    [8, "4", 36, 91.5, 67.5, 103],
    [10, "6", 38, 96.5, 72.5, 108],
    [12, "8", 40, 101.5, 77.5, 113],
    [14, "10", 42, 105.5, 82.5, 118],
    [16, "12", 44, 110.5, 87.5, 123],
    [18, "14", 46, 117, 92.5, 129.5],
    [20, "16", 48, 123, 99, 134.5],
  ]),
  rangeTable("Plus", [
    [16, "12", 44, 105.5, 87.5, 113],
    [18, "14", 46, 110.5, 92.5, 118],
    [20, "16", 48, 115.5, 98, 123],
    [22, "18", 50, 120.5, 103, 128.5],
    [24, "20", 52, 124.5, 106.5, 132],
    [26, "22", 54, 129.5, 112, 137],
    [28, "24", 56, 134.5, 117, 142],
  ]),
  rangeTable(
    "Maternity",
    [
      [6, "2", 34, 85, null, 92.5],
      [8, "4", 36, 87.5, null, 95],
      [10, "6", 38, 92.5, null, 100.5],
      [12, "8", 40, 98, null, 105.5],
      [14, "10", 42, 103, null, 110.5],
      [16, "12", 44, 108, null, 115.5],
    ],
    [
      "Maternity prints Bust, Bump and Low hip; there is no waist column. Bump (84-105.5 cm) has no Persona measurement and is not stored.",
      "Without a waist the table cannot size bottoms (waist is the bottoms group's required measurement), so Maternity has no bottoms chart.",
    ],
  ),
];

export const PRETTYLITTLETHING: BrandSeed = {
  brandKey: BRAND,
  brandName: "PrettyLittleThing",
  charts: TABLES.flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [
      {
        departments: ["men", "unisex"],
        reason: "The size guide covers womenswear only, and the site navigation has no menswear or unisex department.",
      },
      {
        departments: ["kids-boys", "kids-girls", "kids-unisex"],
        reason: "PrettyLittleThing sells no kidswear; the size guide has no kids table.",
      },
    ],
    gaps: [
      {
        leaves: ["women:top:bra"],
        reason: "No bra (band/cup) table is published, and Persona does not carry lingerie.",
      },
      {
        leaves: leafKeysFor("women", "footwear"),
        reason: "'Footwear' is a UK/EU/US/AUS conversion table (UK 3-10) with no foot length.",
      },
    ],
  },
  unmodelledTables: [
    {
      sourceTableId: "footwear",
      sourceTitle: "Footwear",
      sourceUrl: URL,
      audience: "womens",
      sizingCategory: "footwear",
      applicability: {},
      decidingMeasurements: [],
      coversLeaves: [],
      expectedLabels: { primary: ["3", "4", "5", "6", "7", "8", "9", "10"] },
      verification: VERIFIED,
      state: "unsupported",
      reason:
        "UK 3-10 / EU 36-43 / USA-CAN 5-12 / AUS-NZL 5-12 conversion, plus S/M/L = UK 3-4 / 5-6 / 7-8; no foot length.",
    },
    {
      sourceTableId: "jean-inside-leg-by-range",
      sourceTitle: "Jeans size modal: inside leg by range",
      sourceUrl: "https://www.prettylittlething.com/product/mid-blue-high-rise-straight-leg-jeans_plt100513",
      audience: "womens",
      sizingCategory: "bottoms",
      applicability: {},
      decidingMeasurements: [],
      coversLeaves: [],
      expectedLabels: {},
      verification: VERIFIED,
      state: "unsupported",
      reason:
        "One body inside-leg per range ('To Fit Measurement - Inside Leg On The Body To The Floor': Main 79, Plus 76, Petite 73, Tall 85, Maternity 79 cm) plus garment inside-leg per jean style; not per size, so it cannot pick a size.",
    },
  ],
  sourcesChecked: [
    { url: URL, result: "Six women's body tables (Main, Petite, Tall, Shape, Plus, Maternity) and a footwear conversion." },
    {
      url: PDP_URL,
      result:
        "Product size modal with INCH/CM switch: alpha tables 'Main/Petite/Plus Range - Clothing'. A Shape product showed the same three tabs (no Shape or Tall alpha table).",
    },
    {
      url: "https://www.prettylittlething.com/product/mid-blue-high-rise-straight-leg-jeans_plt100513",
      result: "Jeans modal: inside-leg-by-range table only (inventoried, not a size chart).",
    },
    { url: "https://www.prettylittlething.com/size-guide", result: "Redirects to the informational size guide." },
  ],
};
