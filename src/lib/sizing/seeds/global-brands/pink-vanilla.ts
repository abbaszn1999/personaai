import { leafKeysFor } from "@/modules/store/mapping/persona-taxonomy";
import { tableCharts, type BrandSeed, type OfficialTable } from "../build";
import type { SeedBound } from "../types";

/**
 * Pink Vanilla (womenswear, Blue Vanilla's sister label), transcribed from the brand's own size page.
 *
 *   https://pinkvanilla.com/pages/sizeguide
 *
 * Captured in a real browser on 2026-12-04. One block per size, XXS-XL with UK/EU/US and
 * bust/waist/seat, then the combined sizes S/M, M/L and ONE SIZE with their own spans.
 */

const BRAND = "pink_vanilla";
const SOURCE_URL = "https://pinkvanilla.com/pages/sizeguide";
const VERIFIED = {
  verifiedAt: "2026-12-04",
  status: "verified" as const,
  locale: "en-GB",
  evidenceLocator: "Size Guide page size blocks (capture sha256 prefix 42a90375baae56ac)",
};
const r = (...values: (number | [number, number])[]): SeedBound[] =>
  values.map((value) => (Array.isArray(value) ? value : [value, value]));

const SCOPES = (suffix: string) => [
  { group: "tops" as const, variant: `Women Tops${suffix}`, leaves: leafKeysFor("women", "top").filter((leaf) => leaf !== "women:top:bra") },
  { group: "bottoms" as const, variant: `Women Bottoms${suffix}`, leaves: leafKeysFor("women", "bottom") },
  { group: "dresses" as const, variant: `Women Full-body${suffix}`, leaves: leafKeysFor("women", "full-body") },
  { group: "outerwear" as const, variant: `Women Outerwear${suffix}`, leaves: leafKeysFor("women", "outerwear") },
];

const MAIN: OfficialTable = {
  brandKey: BRAND,
  sourceTableId: "sizes-xxs-xl",
  title: "Size Guide (XXS-XL)",
  url: SOURCE_URL,
  audience: "womens",
  verification: VERIFIED,
  sizes: ["XXS", "XS", "S", "M", "L", "XL"],
  aliases: {
    uk: ["4", "6", "8", "10", "12", "14"],
    eu: ["32", "34", "36", "38", "40", "42"],
    us: ["0", "2", "4", "6", "8", "10"],
  },
  bounds: {
    chest: r(76, 80, [84, 88], [92, 96], [100, 104], 108),
    waist: r(60, 64, [68, 72], [76, 80], [84, 88], 92),
    hip: r(84, 88, [92, 96], [100, 104], [108, 112], 116),
  },
  points: true,
  scopes: SCOPES(""),
  notes: [
    "XXS, XS and XL print one value per measurement; S, M and L print ranges. Stored as printed. 'Seat' is stored as hip.",
    "The page intro says 'UK 4-14, EUR 32-48'; the size blocks print EU 32-42, which is what is stored.",
  ],
};

const COMBINED: OfficialTable = {
  brandKey: BRAND,
  sourceTableId: "combined-sizes",
  title: "Size Guide (S/M, M/L)",
  url: SOURCE_URL,
  audience: "womens",
  verification: VERIFIED,
  sizes: ["S/M", "M/L"],
  bounds: {
    chest: r([84, 90], [90, 104]),
    waist: r([68, 80], [80, 90]),
    hip: r([92, 100], [100, 110]),
  },
  scopes: SCOPES(" (Combined Sizes)"),
  notes: [
    "Combined sizes print their own spans: S/M = UK 8-12 / EU 36-40 / US 4-8, M/L = UK 12-16 / EU 42-46 / US 8-12, ONE SIZE = UK 6-14 / EU 32-42 / US 2-10. These conversions overlap the single sizes, so they are not stored as aliases.",
  ],
};

const ONE_SIZE: OfficialTable = {
  ...COMBINED,
  sourceTableId: "one-size",
  title: "Size Guide (One Size)",
  sizes: ["ONE SIZE"],
  bounds: { chest: r([84, 104]), waist: r([68, 90]), hip: r([90, 116]) },
  scopes: SCOPES(" (One Size)"),
  notes: ["ONE SIZE prints UK 6-14 / EU 32-42 / US 2-10 and spans the whole range, so it is kept apart from the S/M and M/L chart."],
};

export const PINK_VANILLA: BrandSeed = {
  brandKey: BRAND,
  brandName: "Pink Vanilla",
  charts: [MAIN, COMBINED, ONE_SIZE].flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [
      { departments: ["men", "unisex"], reason: "Pink Vanilla is a womenswear brand; the size guide covers women only." },
      { departments: ["kids-girls", "kids-boys", "kids-unisex"], reason: "Pink Vanilla sells no kidswear; no kids table is published." },
    ],
    gaps: [
      { leaves: ["women:top:bra"], reason: "No bra table is published, and Persona does not carry lingerie." },
      { leaves: leafKeysFor("women", "footwear"), reason: "No footwear table is published." },
    ],
  },
  unmodelledTables: [],
  sourcesChecked: [
    { url: SOURCE_URL, result: "XXS-XL blocks with UK/EU/US and bust/waist/seat; S/M, M/L and ONE SIZE blocks." },
    { url: "https://bluevanilla.com/pages/size-fit", result: "Blue Vanilla's own guide (a separate brand seed); Pink Vanilla publishes its own sizes." },
  ],
};
