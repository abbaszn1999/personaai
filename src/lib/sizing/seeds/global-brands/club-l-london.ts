import { leafKeysFor } from "@/modules/store/mapping/persona-taxonomy";
import type { SizingGroup } from "@/lib/sizing/measurements";
import { tableCharts, type BrandSeed, type OfficialTable, type TableScope } from "../build";
import { exact } from "../types";

/**
 * Club L London (womenswear), transcribed from the brand's own size guide.
 *
 *   https://clubllondon.com/pages/size-guide
 *
 * Captured in a real browser on 2026-12-04 (CM view). The guide prints separate Dresses, Jumpsuits &
 * Playsuits, Tops, Bottoms and Swimwear tables (UK 4-24, one number per size) that carry identical
 * values, a Maternity table (bust, bump, hips), and an "International Converter" giving each UK
 * size's alpha, US/CA, EU, IT and AU/NZ equivalents; the converter is joined on the UK size.
 */

const BRAND = "club_l_london";
const SOURCE_URL = "https://clubllondon.com/pages/size-guide";
const VERIFIED = {
  verifiedAt: "2026-12-04",
  status: "verified" as const,
  locale: "en-GB",
  evidenceLocator: "Size guide tables, CM view, joined with 'International Converter' (capture sha256 prefix 20606313fa734c10)",
};

const UK = ["4", "6", "8", "10", "12", "14", "16", "18", "20", "22", "24"];
const ALIASES = {
  alpha: ["XS", "S", "S", "M", "M", "L", "L", "XL", "XL", "XXL", "XXL"],
  us: ["0", "2", "4", "6", "8", "10", "12", "14", "16", "18", "20"],
  eu: ["32", "34", "36", "38", "40", "42", "44", "46", "48", "50", "52"],
  it: ["36", "38", "40", "42", "44", "46", "48", "50", "52", "54", "56"],
  au: UK,
};
const BUST = exact([80, 82.5, 85, 90, 95, 100, 105, 110, 115, 120.5, 126.5]);
const WAIST = exact([62, 64.5, 67, 72, 77, 82, 87, 92, 97, 102.5, 108.5]);
const HIP = exact([88, 90.5, 93, 98, 103, 108, 113, 118, 123, 128.5, 134.5]);
const NOTES = [
  "Sizes are printed 'UK 4' ... 'UK 24' with one value per size (point values).",
  "Alpha and US/EU/IT/AU come from the International Converter (XS = UK 4; S = 6-8; M = 10-12; L = 14-16; XL = 18-20; XXL = 22-24).",
];

const women = (category: "top" | "bottom" | "full-body", ...keep: string[]) =>
  leafKeysFor("women", category).filter((leaf) => keep.includes(leaf.split(":")[2]));

function table(sourceTableId: string, title: string, bounds: OfficialTable["bounds"], scopes: TableScope[], extra: Partial<OfficialTable> = {}): OfficialTable {
  return {
    brandKey: BRAND,
    sourceTableId,
    title,
    url: SOURCE_URL,
    audience: "womens",
    verification: VERIFIED,
    sizes: UK,
    aliases: ALIASES,
    bounds,
    points: true,
    scopes,
    notes: NOTES,
    ...extra,
  };
}

const TABLES: OfficialTable[] = [
  table("dresses", "Dresses", { chest: BUST, waist: WAIST, hip: HIP }, [
    { group: "dresses", variant: "Women Dresses", leaves: women("full-body", "dress", "kaftan", "set", "sleepwear-set") },
  ]),
  table("jumpsuits-playsuits", "Jumpsuits & Playsuits", { chest: BUST, waist: WAIST, hip: HIP }, [
    { group: "dresses", variant: "Women Jumpsuits & Playsuits", leaves: women("full-body", "jumpsuit") },
  ]),
  table("tops", "Tops", { chest: BUST, waist: WAIST, hip: HIP }, [
    { group: "tops", variant: "Women Tops", leaves: women("top", "t-shirt", "shirt", "knit", "hoodie", "activewear-top", "sleep-top") },
  ]),
  table("bottoms", "Bottoms", { waist: WAIST, hip: HIP }, [
    { group: "bottoms", variant: "Women Bottoms", leaves: women("bottom", "trouser", "jean", "skirt", "short", "legging", "sleep-bottom") },
  ]),
  table("swimwear", "Swimwear", { chest: BUST, waist: WAIST, hip: HIP }, [
    { group: "tops", variant: "Women Swim Tops", leaves: ["women:top:swim-top"] },
    { group: "bottoms", variant: "Women Swim Bottoms", leaves: ["women:bottom:swim-bottom"] },
    { group: "dresses", variant: "Women Swimsuits", leaves: ["women:full-body:swimsuit"] },
  ]),
  table(
    "maternity",
    "Maternity",
    { chest: BUST, hip: HIP },
    [
      { group: "tops", variant: "Women Maternity Tops", leaves: women("top", "t-shirt", "shirt", "knit", "hoodie", "activewear-top", "sleep-top") },
      { group: "dresses", variant: "Women Maternity Dresses", leaves: women("full-body", "dress", "jumpsuit", "kaftan", "set", "sleepwear-set") },
    ],
    {
      applicability: { fitClass: "Maternity" },
      notes: [
        ...NOTES,
        "Bump (min/max, e.g. UK 10 = 87-97 cm) is printed too; it is not a Persona measurement and is not stored. The table prints no waist, so no bottoms chart.",
      ],
    },
  ),
];

const unmodelled = (sourceTableId: string, sourceTitle: string, sizingCategory: SizingGroup, reason: string) => ({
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

export const CLUB_L_LONDON: BrandSeed = {
  brandKey: BRAND,
  brandName: "Club L London",
  charts: TABLES.flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [
      { departments: ["men", "unisex"], reason: "Club L London is a womenswear brand; the guide has women's tables only." },
      { departments: ["kids-girls", "kids-boys", "kids-unisex"], reason: "No kids table is published." },
    ],
    gaps: [
      { leaves: ["women:top:bra"], reason: "No bra table is published, and Persona does not carry lingerie." },
      { leaves: leafKeysFor("women", "outerwear"), reason: "No coats, jackets or blazers table is published; the guide's clothing tables are dresses, jumpsuits, tops, bottoms, swimwear and maternity." },
      { leaves: leafKeysFor("women", "footwear"), reason: "'Shoes' is a UK/EU/AU-US conversion (UK 3-8) with no foot length." },
    ],
  },
  unmodelledTables: [
    unmodelled("shoes", "Shoes", "footwear", "UK 3-8 / EU 36-41 / AU-US 5-10 conversion; no foot length (the CM toggle relabels the EU and US numbers as 'cm')."),
    unmodelled("levante", "Levante", "bottoms", "Hosiery sizes (Small-X-Tall) by height, weight and hip; tights are not a Persona leaf."),
  ],
  sourcesChecked: [{ url: SOURCE_URL, result: "Dresses, Levante, Jumpsuits & Playsuits, Maternity, Tops, Bottoms, Swimwear, Shoes, International Converter." }],
};
