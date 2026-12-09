import { leafKeysFor } from "@/modules/store/mapping/persona-taxonomy";
import type { Audience } from "@/lib/sizing/keys";
import { tableCharts, type BrandSeed, type OfficialTable, type TableScope } from "../build";
import type { SeedBound } from "../types";

/**
 * Banana Moon (French swim & beachwear), transcribed from the brand's own size chart page (captured 2026-12-06):
 *
 *   https://www.bananamoon.com/en/size_charts
 *
 * Three HTML tables: "Women Swim / Beachwear" (FR XXS/32-XXL/44 with UK/USA/EU/IT conversions and
 * chest/waist/hips ranges), "Swim Kids" (1 m-16 y: height, weight, chest, waist, hips, pelvis points) and
 * "Swim Men" (XS/38-XXXL/50: waist and pelvis ranges). cm stored; the site prints decimal commas.
 */

const BRAND = "banana_moon";
const URL = "https://www.bananamoon.com/en/size_charts";
const p = (...xs: (number | null)[]): SeedBound[] => xs.map((x) => (x === null ? null : ([x, x] as [number, number])));
const t = (id: string, title: string, audience: Audience, o: Pick<OfficialTable, "sizes" | "aliases" | "bounds" | "notes" | "points">, s: TableScope[]): OfficialTable => ({
  brandKey: BRAND, sourceTableId: id, title, url: URL, audience,
  verification: { verifiedAt: "2026-12-06", status: "verified", locale: "en", evidenceLocator: `bananamoon.com/en/size_charts, '${title}' table (evidence/banana_moon/size_charts.html)` },
  ...o, scopes: s,
});

const W = {
  tops: ["women:top:t-shirt", "women:top:shirt", "women:top:swim-top"],
  bottoms: ["women:bottom:short", "women:bottom:skirt", "women:bottom:swim-bottom"],
  dresses: ["women:full-body:dress", "women:full-body:kaftan", "women:full-body:jumpsuit", "women:full-body:set", "women:full-body:swimsuit"],
} as const;

const WOMEN = t("women-swim-beachwear", "Women Swim / Beachwear", "womens", {
  sizes: ["XXS", "XS", "S", "M", "L", "XL", "XXL"],
  aliases: { fr: ["32", "34", "36", "38", "40", "42", "44"], uk: ["4", "6", "8", "10", "12", "14", "16"] },
  bounds: {
    chest: [[76, 80], [80, 84], [84, 88], [88, 92], [92, 96], [96, 100], [100, 104]],
    waist: [[56, 60], [60, 64], [64, 68], [68, 72], [72, 76], [76, 80], [80, 84]],
    hip: [[82, 86], [86, 90], [90, 94], [94, 98], [98, 102], [102, 106], [106, 110]],
  },
  notes: ["Printed 'XXS/32' ... 'XXL/44' (FR). USA and EU/DE columns start with '-' and are not stored; IT runs two sizes up (S/36 ... 4XL/48)."],
}, (Object.keys(W) as (keyof typeof W)[]).map((g) => ({ group: g, variant: "Women Swim / Beachwear", leaves: [...W[g]] })));

const MEN = t("men-swim", "Swim Men", "mens", {
  sizes: ["XS", "S", "M", "L", "XL", "XXL", "XXXL"],
  aliases: { fr: ["38", "40", "42", "44", "46", "48", "50"] },
  bounds: { waist: [[76, 80], [80, 84], [84, 88], [88, 92], [92, 96], [96, 100], [100, 104]], hip: [[90, 95], [95, 100], [100, 105], [105, 110], [110, 115], [115, 120], [120, 125]] },
  notes: ["Printed 'XS/38' ... 'XXXL/50'. Pelvis stored as hip."],
}, [{ group: "bottoms", variant: "Men Swim", leaves: ["men:bottom:swim-short", "men:bottom:short"] }]);

const KID_SIZES = ["1M", "3M", "6M", "9M", "12M", "18M", "4Y", "6Y", "8Y", "10Y", "12Y", "14Y", "16Y"];
const kids = (d: "kids-girls" | "kids-boys" | "kids-unisex", audience: Audience, n: string, s: TableScope[]) => t(`kids-swim-${d}`, "Swim Kids", audience, {
  sizes: KID_SIZES,
  points: true,
  bounds: {
    height: p(54, 60, 67, 71, 74, 81, 102, 114, 126, 138, 152, 164, 176),
    weight: p(4.5, 5.5, 7.5, 8.5, 9.5, 11, null, null, null, null, null, null, null),
    chest: p(null, null, null, null, null, null, 56, 60, 64, 70, 76, 80, 84),
    waist: p(null, null, null, null, null, null, 53, 55, 56, 58, 60, 62, 65),
    hip: p(null, null, null, null, null, null, 56, 59, 62, 67, 74, 78, 82),
  },
  notes: [`${n}. Printed '1 m' ... '16 y'. Hips stored as hip; the separate Pelvis row (62-92 cm) is not stored. Babies print height/weight only.`],
}, s);

const KIDS = [
  kids("kids-girls", "girls", "Girls", [{ group: "dresses", variant: "Girls Swim", leaves: ["kids-girls:full-body:swimsuit"] }]),
  kids("kids-boys", "boys", "Boys", [
    { group: "bottoms", variant: "Boys Swim", leaves: ["kids-boys:bottom:swim-short"] },
    { group: "dresses", variant: "Boys Swim", leaves: ["kids-boys:full-body:swimsuit"] },
  ]),
  kids("kids-unisex", "kids", "Kids", [{ group: "dresses", variant: "Kids Swim", leaves: ["kids-unisex:full-body:swimsuit"] }]),
];

const TABLES = [WOMEN, MEN, ...KIDS];
const DEPTS = ["women", "men", "kids-girls", "kids-boys", "kids-unisex"] as const;
const claimed = new Set(TABLES.flatMap((x) => x.scopes.flatMap((s) => s.leaves)));
const rest = DEPTS.flatMap((d) => (["top", "bottom", "full-body", "outerwear", "footwear"] as const).flatMap((c) => leafKeysFor(d, c))).filter((l) => !claimed.has(l));

export const BANANA_MOON: BrandSeed = {
  brandKey: BRAND,
  brandName: "Banana Moon",
  charts: TABLES.flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [{ departments: ["unisex"], reason: "Banana Moon publishes Women, Men and Kids swim charts only." }],
    gaps: [{ leaves: rest, reason: "Banana Moon is swim & beachwear: its charts cover women's swim/beachwear, men's swim shorts and kids' swimwear only; no knitwear, outerwear, footwear or other-apparel chart; bras not carried." }],
  },
  unmodelledTables: [],
  sourcesChecked: [{ url: URL, result: "Women Swim / Beachwear XXS-XXL chest/waist/hips; Swim Kids 1 m-16 y height/weight/chest/waist/hips/pelvis; Swim Men XS-XXXL waist/pelvis." }],
};
