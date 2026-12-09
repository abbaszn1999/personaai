import { leafKeysFor, type PersonaDepartmentId } from "@/modules/store/mapping/persona-taxonomy";
import type { Audience } from "@/lib/sizing/keys";
import { tableCharts, type BrandSeed, type OfficialTable } from "../build";
import { exact, type SeedBound } from "../types";

/**
 * TOG24, transcribed from the brand's own size guide page (captured 2026-12-06):
 *
 *   https://www.tog24.com/pages/size-guide
 *
 * HTML tables (inches and cm versions): men XS-6XL chest/waist + leg S/R/L; women 8-26 bust/waist/hip + leg S/R/L;
 * kids Age 1-2 ... 12-13 with height range, chest/waist/hip/inside leg; gloves (hand length/width). Women/Men tabs for
 * hats, gloves, socks and footwear did not render tables in the capture. Evidence: evidence/tog24/*.json
 */

const BRAND = "tog24";
const URL = "https://www.tog24.com/pages/size-guide";
const VER = (t: string) => ({ verifiedAt: "2026-12-06", status: "verified" as const, locale: "en-GB", evidenceLocator: `tog24.com/pages/size-guide, ${t} cm table (evidence/tog24/*.json)` });
const LEG_NOTE = "Leg (S)/(R)/(L) inside-leg columns are length fittings, constant across sizes, and are not stored.";
const apparel = (d: PersonaDepartmentId, exclude: RegExp) => ([["top", "tops"], ["bottom", "bottoms"], ["full-body", "dresses"], ["outerwear", "outerwear"]] as const)
  .map(([c, g]) => ({ group: g, leaves: leafKeysFor(d, c).filter((l) => !exclude.test(l)) })).filter((s) => s.leaves.length);

const MEN: OfficialTable = {
  brandKey: BRAND, sourceTableId: "men", title: "Men's size guide (cm)", url: URL, audience: "mens", verification: VER("men's"),
  sizes: ["XS", "S", "M", "L", "XL", "XXL", "3XL", "4XL", "5XL", "6XL"],
  bounds: { chest: exact([86, 94, 102, 110, 118, 126, 134, 142, 150, 156]), waist: exact([77, 82, 87, 92, 97, 102, 107, 112, 117, 122]) },
  points: true, notes: [LEG_NOTE],
  scopes: apparel("men", /:(swim-short|sleep-top|sleep-bottom|thobe|suit|sleepwear-set)$/).map((s) => ({ ...s, variant: "Men" })),
};
const WOMEN: OfficialTable = {
  brandKey: BRAND, sourceTableId: "women", title: "Women's size guide (cm)", url: URL, audience: "womens", verification: VER("women's"),
  sizes: ["8", "10", "12", "14", "16", "18", "20", "22", "24", "26"],
  bounds: { chest: exact([86, 89, 95, 101, 107, 113, 119, 125, 131, 137]), waist: exact([68, 71, 77, 83, 89, 95, 101, 107, 113, 119]), hip: exact([91, 96, 101, 106, 111, 116, 121, 126, 131, 136]) },
  points: true, notes: ["Sizes UK. Bust stored as chest.", LEG_NOTE],
  scopes: apparel("women", /:(bra|swim-top|swim-bottom|swimsuit|sleep-top|sleep-bottom|sleepwear-set|kaftan)$/).map((s) => ({ ...s, variant: "Women" })),
};
const KID_H: SeedBound[] = [[86, 92], [92, 98], [104, 110], [116, 122], [128, 134], [140, 146], [152, 158]];
const kids = (d: PersonaDepartmentId, a: Audience, l: string): OfficialTable => ({
  brandKey: BRAND, sourceTableId: `kids-${a}`, title: "Kids' size guide (cm)", url: URL, audience: a, verification: VER("kids'"),
  sizes: ["Age 1-2", "Age 2-3", "Age 4-5", "Age 6-7", "Age 8-9", "Age 10-11", "Age 12-13"],
  bounds: { height: KID_H, chest: exact([53, 55, 59, 63, 70, 76, 80]), waist: exact([52, 53, 55, 58, 62, 66, 70]), hip: exact([56, 58, 62, 68, 73, 79, 85]), inseam: exact([null, 38, 46, 53, 59, 65, 71]) },
  points: true, notes: ["Height range is printed in the size label (e.g. 'Age 1-2 (86-92cm)'). Inside leg is '-' for Age 1-2."],
  scopes: apparel(d, /:(bra|swimsuit|bathrobe|sleep-top|sleep-bottom|sleepsuit|bodysuit)$/).map((s) => ({ ...s, variant: l })),
});
const TABLES = [MEN, WOMEN, kids("kids-boys", "boys", "Boys"), kids("kids-girls", "girls", "Girls"), kids("kids-unisex", "kids", "Kids")];
const claimed = new Set(TABLES.flatMap((t) => t.scopes.flatMap((s) => s.leaves)));
const all = (["men", "women", "kids-boys", "kids-girls", "kids-unisex"] as const).flatMap((d) => (["top", "bottom", "full-body", "outerwear", "footwear"] as const).flatMap((c) => leafKeysFor(d, c)));

export const TOG24: BrandSeed = {
  brandKey: BRAND,
  brandName: "TOG24",
  charts: TABLES.flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [{ departments: ["unisex"], reason: "TOG24 sizes Men, Women and Kids only." }],
    gaps: [{ leaves: all.filter((l) => !claimed.has(l)), reason: "Footwear and sock tabs did not render a table in the capture; no swim, sleep, bodysuit or bra chart." }],
  },
  unmodelledTables: [],
  sourcesChecked: [{ url: URL, result: "Men XS-6XL, women 8-26, kids age 1-2 to 12-13 (in + cm); gloves adult/kids; women/men hats, gloves, socks, footwear tabs (not captured)." }],
};
