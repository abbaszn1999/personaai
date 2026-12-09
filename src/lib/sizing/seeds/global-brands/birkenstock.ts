import { leafKeysFor, type PersonaDepartmentId } from "@/modules/store/mapping/persona-taxonomy";
import type { Audience } from "@/lib/sizing/keys";
import { tableCharts, type BrandSeed, type OfficialTable } from "../build";
import type { SeedBound } from "../types";

/**
 * BIRKENSTOCK, transcribed from the brand's own size overlay (captured 2026-12-06):
 *
 *   https://www.birkenstock.com/gb/product-info-overlay-sizeName.html   ("How to measure your foot length")
 *
 * Tabs Adults / Kids, headed "EU sizes and measurements (in mm)": per size a foot Length From-To and a
 * foot Width From-To for Narrow and Regular widths. On the GB site the size column prints UK sizes
 * (2,5 ... 14,5; kids 7 ... 2) under that heading; foot length 217-223 mm for 2,5 matches EU 35. Length is
 * the same for both widths and is stored in cm; width is not a Persona measurement.
 */

const BRAND = "birkenstock";
const URL = "https://www.birkenstock.com/gb/product-info-overlay-sizeName.html";
const mm = (...pairs: [number, number][]): SeedBound[] => pairs.map(([a, b]) => [a / 10, b / 10] as [number, number]);
const ADULT_SIZES = ["2.5", "3.5", "4.5", "5", "5.5", "6.5", "7.5", "8", "9", "9.5", "10.5", "11.5", "12", "13", "14", "14.5"];
const ADULT = mm([217, 223], [224, 230], [231, 236], [237, 243], [244, 250], [251, 257], [258, 263], [264, 270], [271, 276], [277, 283], [284, 291], [292, 299], [300, 306], [307, 313], [314, 320], [321, 327]);
const KID_SIZES = ["7", "8", "8.5", "9", "10", "10.5", "11.5", "12.5", "13", "1", "2"];
const KID = mm([144, 149], [150, 156], [157, 163], [164, 169], [170, 175], [176, 182], [183, 188], [189, 195], [196, 201], [202, 208], [209, 215]);
const foot = (d: PersonaDepartmentId) => leafKeysFor(d, "footwear").filter((l) => !l.endsWith(":sock"));

const t = (id: string, tab: string, audience: Audience, d: PersonaDepartmentId, label: string, sizes: string[], b: SeedBound[]): OfficialTable => ({
  brandKey: BRAND, sourceTableId: id, title: `EU sizes and measurements (in mm): ${tab}`, url: URL, audience,
  verification: { verifiedAt: "2026-12-06", status: "verified", locale: "en-GB", evidenceLocator: `birkenstock.com/gb size overlay, ${tab} tab` },
  sizes, bounds: { foot_length: b },
  scopes: [{ group: "footwear", variant: `${label} Footwear`, leaves: foot(d) }],
  notes: ["Sizes are UK (GB site; decimal comma read as point). Foot length From-To mm stored in cm; Narrow and Regular share the length."],
});

const TABLES = [
  t("adults-women", "Adults", "womens", "women", "Women", ADULT_SIZES, ADULT),
  t("adults-men", "Adults", "mens", "men", "Men", ADULT_SIZES, ADULT),
  t("adults-unisex", "Adults", "unisex", "unisex", "Unisex", ADULT_SIZES, ADULT),
  t("kids-boys", "Kids", "boys", "kids-boys", "Boys", KID_SIZES, KID),
  t("kids-girls", "Kids", "girls", "kids-girls", "Girls", KID_SIZES, KID),
  t("kids-unisex", "Kids", "kids", "kids-unisex", "Kids", KID_SIZES, KID),
];
const DEPTS = ["men", "women", "unisex", "kids-boys", "kids-girls", "kids-unisex"] as const;

export const BIRKENSTOCK: BrandSeed = {
  brandKey: BRAND,
  brandName: "Birkenstock",
  charts: TABLES.flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [],
    gaps: [
      { leaves: DEPTS.flatMap((d) => (["top", "bottom", "full-body", "outerwear"] as const).flatMap((c) => leafKeysFor(d, c))), reason: "Birkenstock is footwear; no apparel size table." },
      { leaves: DEPTS.flatMap((d) => leafKeysFor(d, "footwear").filter((l) => l.endsWith(":sock"))), reason: "Birkenstock publishes no sock size table." },
    ],
  },
  unmodelledTables: [],
  sourcesChecked: [
    { url: URL, result: "Adults UK 2,5-14,5 and Kids UK 7-2 foot length + width (mm), Narrow/Regular." },
    { url: "https://www.birkenstock.com/gb/size-chart/", result: "404." },
  ],
};
