import { leafKeysFor } from "@/modules/store/mapping/persona-taxonomy";
import { tableCharts, type BrandSeed, type OfficialTable } from "../build";
import { exact } from "../types";

/**
 * Blue Vanilla (womenswear), transcribed from the brand's own size page.
 *
 *   https://bluevanilla.com/pages/size-fit
 *
 * Captured in a real browser on 2026-12-04. Separate Dresses, Tops and Knitwear tables (UK 6-20, one
 * CM and IN value per size); Knitwear prints exactly the Tops values. The Trousers section gives leg
 * lengths only and the two legging tables print values that are not body measurements.
 */

const BRAND = "blue_vanilla";
const SOURCE_URL = "https://bluevanilla.com/pages/size-fit";
const VERIFIED = {
  verifiedAt: "2026-12-04",
  status: "verified" as const,
  locale: "en-GB",
  evidenceLocator: "SIZE & FIT page tables, CM columns (capture sha256 prefix dfdd919e5f958825)",
};
const UK = ["6", "8", "10", "12", "14", "16", "18", "20"];
const US = ["2", "4", "6", "8", "10", "12", "14", "16"];
const NOTES = [
  "Sizes are UK ('Size 6' ... 'Size 20'); the 'One Size' column prints n/a and is not stored.",
  "The letter rows are partial (Small, Medium, Large, Extra Large sit over UK 10-16 only; S/M and M/L over UK 10 and 14) and the EU row leaves UK 6 and 12 blank, so neither is stored as an alias. USA is complete and stored.",
];

const base = (sourceTableId: string, title: string) => ({
  brandKey: BRAND,
  sourceTableId,
  title,
  url: SOURCE_URL,
  audience: "womens" as const,
  verification: VERIFIED,
  sizes: UK,
  aliases: { us: US },
  points: true,
});

const DRESSES: OfficialTable = {
  ...base("dresses", "Dresses"),
  bounds: {
    chest: exact([78, 82, 86, 92, 98, 104, 110, 116]),
    waist: exact([61, 65, 69, 75, 81, 87, 93, 99]),
    hip: exact([83, 87, 91, 97, 103, 109, 115, 121]),
  },
  scopes: [{ group: "dresses", variant: "Women Dresses", leaves: leafKeysFor("women", "full-body") }],
  notes: NOTES,
};

const TOPS: OfficialTable = {
  ...base("tops", "Tops"),
  bounds: {
    chest: exact([80, 84, 88, 94, 100, 106, 112, 118]),
    waist: exact([62, 66, 70, 76, 82, 88, 94, 100]),
    hip: exact([85, 88, 93, 99, 105, 111, 117, 123]),
  },
  scopes: [{ group: "tops", variant: "Women Tops", leaves: leafKeysFor("women", "top").filter((leaf) => leaf !== "women:top:bra") }],
  notes: [...NOTES, "The 'Knitwear' table prints exactly these values, so knitwear is served by this chart."],
};

const unmodelled = (sourceTableId: string, sourceTitle: string, reason: string) => ({
  sourceTableId,
  sourceTitle,
  sourceUrl: SOURCE_URL,
  audience: "womens" as const,
  sizingCategory: "bottoms" as const,
  applicability: {},
  decidingMeasurements: [],
  coversLeaves: [],
  expectedLabels: {},
  verification: VERIFIED,
  state: "unsupported" as const,
  reason,
});

export const BLUE_VANILLA: BrandSeed = {
  brandKey: BRAND,
  brandName: "Blue Vanilla",
  charts: [DRESSES, TOPS].flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [
      { departments: ["men", "unisex"], reason: "Blue Vanilla is a womenswear brand; the size page covers women only." },
      { departments: ["kids-girls", "kids-boys", "kids-unisex"], reason: "Blue Vanilla sells no kidswear; no kids table is published." },
    ],
    gaps: [
      { leaves: ["women:top:bra"], reason: "No bra table is published, and Persona does not carry lingerie." },
      {
        leaves: leafKeysFor("women", "bottom"),
        reason: "No measured bottoms table: 'Trousers' gives leg lengths only (Short 76 / Regular 81 / Long 86 cm), and the legging tables print bust and a 70-77 cm hip, which are not body measurements.",
      },
      { leaves: leafKeysFor("women", "outerwear"), reason: "No outerwear table is published." },
      { leaves: leafKeysFor("women", "footwear"), reason: "No footwear table is published." },
    ],
  },
  unmodelledTables: [
    unmodelled("trousers", "Trousers", "Leg length only: Short 76 / Regular 81 / Long 86 cm (30/32/34 in); no waist or hip."),
    unmodelled("cut-and-sew-legging", "Cut and sew legging", "Prints 'Bust' 46-88 and 'Hips' 70-77 cm for UK 6-20, which are garment or mislabelled values, not body measurements."),
    unmodelled("seam-free-legging", "Seam free legging", "Same values as the cut and sew legging table; not body measurements."),
  ],
  sourcesChecked: [{ url: SOURCE_URL, result: "Dresses, Tops, Knitwear (= Tops), Cut and sew legging, Seam free legging, Trousers (lengths)." }],
};
