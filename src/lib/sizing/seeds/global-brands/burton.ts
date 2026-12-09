import { leafKeysFor } from "@/modules/store/mapping/persona-taxonomy";
import type { SizingGroup } from "@/lib/sizing/measurements";
import { tableCharts, type BrandSeed, type OfficialTable } from "../build";
import { exact, type SeedBound } from "../types";

/**
 * Burton (menswear), transcribed from the brand's own size guide.
 *
 *   https://www.burton.co.uk/pages/informational/size-guide
 *
 * Captured in a real browser on 2026-12-04. Body ("to fit") measurements, cm rows stored. The inside
 * leg table (Short 74 / Regular 79 / Long 84 cm) applies to the formal and casual trousers, jeans,
 * chinos and joggers; it is joined onto the waist-sized trouser table as one chart per leg length.
 */

const BRAND = "burton";
const SOURCE_URL = "https://www.burton.co.uk/pages/informational/size-guide";
const VERIFIED = {
  verifiedAt: "2026-12-04",
  status: "verified" as const,
  locale: "en-GB",
  evidenceLocator: "Burton size guide (capture sha256 prefix 8dde81f6ab882c21)",
};

const ranges = (...values: (number | [number, number])[]): SeedBound[] =>
  values.map((value) => (Array.isArray(value) ? value : [value, value]));
const only = (category: "top" | "bottom" | "full-body" | "outerwear", ...keep: string[]) =>
  leafKeysFor("men", category).filter((leaf) => keep.includes(leaf.split(":")[2]));

const base = (sourceTableId: string, title: string) => ({
  brandKey: BRAND,
  sourceTableId,
  title,
  url: SOURCE_URL,
  audience: "mens" as const,
  verification: VERIFIED,
});

const TOPS: OfficialTable = {
  ...base("tops", "Tops, Shirts, T-Shirts, Polos, Sweatshirts and Hoodies"),
  sizes: ["XS", "S", "M", "L", "XL", "2XL"],
  bounds: { chest: ranges(86, [91, 96.5], [101, 107], [112, 117], [122, 127], [132, 137]) },
  points: true,
  scopes: [{ group: "tops", variant: "Men Tops", leaves: leafKeysFor("men", "top") }],
  notes: [
    "XS is printed as one chest value, S-2XL as ranges; stored as printed.",
    "Smart shirts sold by collar size use the separate 'Smart Shirts' collar table (not modelled: collar only).",
  ],
};

const CASUAL_BOTTOMS: OfficialTable = {
  ...base("casual-trousers-shorts", "Casual Trousers & Shorts"),
  sizes: ["XS", "S", "M", "L", "XL", "XXL"],
  bounds: { waist: ranges([69, 72], [79, 82], [89, 92], [99, 102], [109, 112], [119, 122]) },
  scopes: [{ group: "bottoms", variant: "Men Casual Trousers & Shorts", leaves: only("bottom", "trouser", "short", "activewear-bottom") }],
  notes: [
    "The waist ranges are printed with gaps between sizes (e.g. 72 to 79 cm); stored as printed.",
    "No inside leg is stored: the table covers shorts as well as trousers.",
  ],
};

const SUIT_JACKET: OfficialTable = {
  ...base("suit-jacket", "Suit Jacket"),
  sizes: ["34", "36", "38", "40", "42", "44", "46"],
  bounds: { chest: exact([87, 92, 97, 102, 107, 112, 117]) },
  points: true,
  scopes: [
    { group: "outerwear", variant: "Men Suit Jackets", leaves: ["men:outerwear:blazer"] },
    { group: "dresses", variant: "Men Suits", leaves: ["men:full-body:suit"] },
  ],
  notes: ["Sizes are the chest in inches; stored on the cm row. Suits are sized on the jacket."],
};

const LENGTHS = [
  ["Short", 74],
  ["Regular", 79],
  ["Long", 84],
] as const;

function formalTrousers(length: (typeof LENGTHS)[number][0], inseam: number): OfficialTable {
  const regular = length === "Regular";
  return {
    ...base(regular ? "formal-trousers-jeans" : `formal-trousers-jeans-${length.toLowerCase()}`, "Formal Trousers, Jeans, Chinos & Joggers"),
    sizes: ["30", "32", "34", "36", "38"],
    bounds: { waist: exact([80, 85, 90, 95, 100]), inseam: exact(Array(5).fill(inseam)) },
    points: true,
    ...(regular ? {} : { applicability: { fitClass: length } }),
    scopes: [
      {
        group: "bottoms",
        variant: regular ? "Men Trousers & Jeans" : `Men ${length} Leg Trousers & Jeans`,
        leaves: only("bottom", "trouser", "jean", "activewear-bottom"),
      },
    ],
    notes: [
      "Size labels are the nominal waist in inches; the printed 'to fit' waist is 1.5 in more (31.5 ... 39.5 in = 80 ... 100 cm), stored as printed.",
      `Inseam is the inside-leg table's ${length} value (${inseam} cm) for every size.`,
    ],
  };
}

const TABLES: OfficialTable[] = [
  TOPS,
  CASUAL_BOTTOMS,
  SUIT_JACKET,
  ...LENGTHS.map(([length, inseam]) => formalTrousers(length, inseam)),
];

const unmodelled = (sourceTableId: string, sourceTitle: string, sizingCategory: SizingGroup, reason: string) => ({
  sourceTableId,
  sourceTitle,
  sourceUrl: SOURCE_URL,
  audience: "mens" as const,
  sizingCategory,
  applicability: {},
  decidingMeasurements: [],
  coversLeaves: [],
  expectedLabels: {},
  verification: VERIFIED,
  state: "unsupported" as const,
  reason,
});

export const BURTON: BrandSeed = {
  brandKey: BRAND,
  brandName: "Burton",
  charts: TABLES.flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [
      { departments: ["women", "unisex"], reason: "Burton is a menswear brand; the guide has men's tables only." },
      { departments: ["kids-girls", "kids-boys", "kids-unisex"], reason: "Burton sells no kidswear; the guide has no kids table." },
    ],
    gaps: [
      {
        leaves: only("outerwear", "jacket", "cardigan", "activewear-jacket"),
        reason: "No coat, jacket or knitwear-cardigan table is published; the tops table names tops, shirts, T-shirts, polos, sweatshirts and hoodies only.",
      },
      {
        leaves: [...only("bottom", "swim-short", "sleep-bottom"), ...only("full-body", "jumpsuit", "thobe", "set", "sleepwear-set")],
        reason: "No swimwear, nightwear, jumpsuit or set table is published.",
      },
      { leaves: leafKeysFor("men", "footwear"), reason: "'Shoes' is a UK/EU conversion and 'Socks' maps M/L to shoe sizes; neither prints a foot length." },
    ],
  },
  unmodelledTables: [
    unmodelled("suit-waistcoat", "Suit Waistcoat", "outerwear", "S-XL to fit chest 92-122 cm; waistcoats have no Persona leaf of their own, and on the blazer leaf its alpha labels would size blazers by the waistcoat table."),
    unmodelled("suit-trousers", "Suit Trousers", "bottoms", "Prints exactly the 'Formal Trousers, Jeans, Chinos & Joggers' values (30-38 = 80-100 cm), which the trouser chart already stores; a second chart with the same labels on the trouser leaf would be ambiguous."),
    unmodelled("smart-shirts", "Smart Shirts", "tops", "Collar XS-3XL = neck 37-44.5 cm; collar only, no chest."),
    unmodelled("shoes", "Shoes", "footwear", "UK 5-13 / EU 39-47 conversion; no foot length."),
    unmodelled("socks", "Socks", "footwear", "M = UK 6-8.5, L = UK 9-12; no foot length."),
    unmodelled("underwear-waist", "Underwear - Waist", "bottoms", "Underwear; Persona does not carry underwear."),
    unmodelled("belts", "Belts Length (Edge to Centre Hole)", "bottoms", "Belt sizes by waist; accessory."),
  ],
  sourcesChecked: [
    { url: SOURCE_URL, result: "12 tables: tops, casual trousers & shorts, suit jacket/waistcoat/trousers, formal trousers & jeans, inside leg, smart shirts, shoes, underwear, belts, socks. No tall or big table." },
  ],
};
