import { leafKeysFor, type PersonaDepartmentId } from "@/modules/store/mapping/persona-taxonomy";
import type { Audience } from "@/lib/sizing/keys";
import { tableCharts, type BrandSeed, type OfficialTable } from "../build";
import { exact, type SeedBound } from "../types";

/**
 * Weekend Offender, transcribed from the brand's own "Size & Fit Guide" (captured 2026-12-06):
 *
 *   https://weekendoffender.com/pages/size-fit-guide
 *
 * Two tabs, inches only: Menswear XS-6XL (chest range, waist) and Kidswear Age 3-4 ... 13-14 (chest, waist, height).
 * Inches converted ×2.54 to one decimal. Evidence: evidence/weekend_offender/size-fit-guide.json
 */

const BRAND = "weekend_offender";
const URL = "https://weekendoffender.com/pages/size-fit-guide";
const VER = (t: string) => ({ verifiedAt: "2026-12-06", status: "verified" as const, locale: "en-GB", evidenceLocator: `weekendoffender.com/pages/size-fit-guide ${t} tab (evidence/weekend_offender/size-fit-guide.json)` });
const cm = (n: number) => Math.round(n * 25.4) / 10;
const rng = (rows: (number | [number, number])[]): SeedBound[] => rows.map((r) => (Array.isArray(r) ? [cm(r[0]), cm(r[1])] as const : [cm(r), cm(r)] as const));
const INCH = "Source prints inches only; converted ×2.54 to one decimal.";
const apparel = (d: PersonaDepartmentId, ex: RegExp) => ([["top", "tops"], ["bottom", "bottoms"], ["full-body", "dresses"], ["outerwear", "outerwear"]] as const)
  .map(([c, g]) => ({ group: g, leaves: leafKeysFor(d, c).filter((l) => !ex.test(l)) })).filter((s) => s.leaves.length);
const MEN_EX = /:(swim-short|sleep-top|sleep-bottom|sleepwear-set|thobe|suit)$/;
const KID_EX = /:(bodysuit|sleep-top|sleep-bottom|sleepsuit|swim-short|swimsuit|bathrobe|romper|snowsuit|legging)$/;

const MEN: OfficialTable = {
  brandKey: BRAND, sourceTableId: "menswear", title: "Menswear", url: URL, audience: "mens", verification: VER("Menswear"),
  sizes: ["XS", "S", "M", "L", "XL", "2XL", "3XL", "4XL", "5XL", "6XL"],
  bounds: { chest: rng([[32.5, 34], [35, 37], [38, 40], [41, 43], [44, 46], [47, 49], [50, 51], 53, 55, 57]), waist: exact([28, 30, 32, 34, 36, 38, 40, 42, 44, 46].map(cm)) },
  points: true, notes: [INCH, "Waist and 4XL-6XL chest are single values."],
  scopes: apparel("men", MEN_EX).map((s) => ({ ...s, variant: "Men" })),
};
const kids = (d: PersonaDepartmentId, a: Audience, l: string): OfficialTable => ({
  brandKey: BRAND, sourceTableId: `kidswear-${d}`, title: "Kidswear", url: URL, audience: a, verification: VER("Kidswear"),
  sizes: ["Age 3-4", "Age 5-6", "Age 7-8", "Age 9-10", "Age 11-12", "Age 13-14"],
  bounds: { chest: exact([22, 24, 26, 28.25, 30.75, 33.75].map(cm)), waist: exact([21, 22, 23.25, 25, 26.75, 28.75].map(cm)), height: exact([40.95, 45.67, 50.4, 55.12, 59.85, 64.57].map(cm)) },
  points: true, notes: [INCH],
  scopes: apparel(d, KID_EX).map((s) => ({ ...s, variant: l })),
});
const TABLES = [MEN, kids("kids-boys", "boys", "Boys"), kids("kids-unisex", "kids", "Kids")];
const claimed = new Set(TABLES.flatMap((t) => t.scopes.flatMap((s) => s.leaves)));
const DEPTS = ["men", "kids-boys", "kids-unisex"] as const;

export const WEEKEND_OFFENDER: BrandSeed = {
  brandKey: BRAND,
  brandName: "Weekend Offender",
  charts: TABLES.flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [
      { departments: ["women", "unisex"], reason: "Weekend Offender is a menswear brand; the guide has Menswear and Kidswear tabs only." },
      { departments: ["kids-girls"], reason: "Weekend Offender kidswear is boys' styling of the menswear range; no girls' range." },
    ],
    gaps: [
      { leaves: DEPTS.flatMap((d) => (["top", "bottom", "full-body", "outerwear"] as const).flatMap((c) => leafKeysFor(d, c))).filter((l) => !claimed.has(l)), reason: "No swim, sleepwear, suit, baby or snowsuit table in the Size & Fit Guide." },
      { leaves: DEPTS.flatMap((d) => leafKeysFor(d, "footwear")), reason: "No footwear size table in the Size & Fit Guide." },
    ],
  },
  unmodelledTables: [],
  sourcesChecked: [
    { url: URL, result: "Menswear XS-6XL chest/waist; Kidswear Age 3-4 to 13-14 chest/waist/height (inches)." },
    { url: "https://weekendoffender.com/pages/denim-fit-guide", result: "Denim fit descriptions; no size table." },
  ],
};
