import { leafKeysFor, type PersonaDepartmentId } from "@/modules/store/mapping/persona-taxonomy";
import type { Audience } from "@/lib/sizing/keys";
import { tableCharts, type BrandSeed, type OfficialTable } from "../build";
import { exact } from "../types";

/**
 * Superga (BasicNet), transcribed from the brand's own size guide (captured 2026-12-06):
 *
 *   https://www.superga.com/pages/size-guide   (tabs FOOTWEAR: Adult / Kids & Youth / Infant; APPAREL; ACCESSORIES)
 *
 * Footwear tables: EU size -> "A. foot length (cm)" (US/UK region views print the same lengths). Apparel: one table
 * XS-3XL with Ue, Height, chest, waist, low hip, inseam, neck (cm). Evidence: evidence/superga/size-guide.tables.json
 */

const BRAND = "superga";
const URL = "https://www.superga.com/pages/size-guide";
const VER = (t: string) => ({ verifiedAt: "2026-12-06", status: "verified" as const, locale: "en", evidenceLocator: `superga.com/pages/size-guide, ${t} (evidence/superga/size-guide.tables.json)` });
const half = (s: string) => s.replace(" 1/2", ".5");
const foot = (d: PersonaDepartmentId) => leafKeysFor(d, "footwear").filter((l) => !l.endsWith(":sock"));

const ADULT_EU = ["35", "35 1/2", "36", "36 1/2", "37", "37 1/2", "38", "38 1/2", "39", "39 1/2", "40", "40 1/2", "41", "41 1/2", "42", "42 1/2", "43", "43 1/2", "44", "44 1/2", "45", "45 1/2", "46", "47", "48", "49", "50"].map(half);
const ADULT_CM = [22.63, 22.96, 23.3, 23.63, 23.97, 24.3, 24.63, 24.96, 25.3, 25.63, 25.96, 26.29, 26.63, 26.96, 27.3, 27.63, 27.96, 28.29, 28.63, 28.96, 29.29, 29.62, 29.96, 30.63, 31.29, 31.96, 32.62];
const KID_EU = ["26", "26 1/2", "27", "27 1/2", "28", "28 1/2", "29", "29 1/2", "30", "30 1/2", "31", "31 1/2", "32", "32 1/2", "33", "33 1/2", "34", "34 1/2", "35", "35 1/2", "36", "36 1/2", "37", "37 1/2", "38"].map(half);
const KID_CM = [16.64, 16.97, 17.3, 17.63, 17.97, 18.3, 18.64, 18.97, 19.3, 19.63, 19.97, 20.3, 20.63, 20.96, 21.3, 21.63, 21.97, 22.3, 22.63, 22.96, 23.3, 23.63, 23.97, 24.3, 24.63];
const INF_EU = ["16", "17", "18", "19", "20", "21", "22", "23", "24", "25", "25.5"];
const INF_CM = [9.98, 10.64, 11.31, 11.98, 12.64, 13.31, 14.37, 15.04, 15.31, 15.97, 16.3];

const shoe = (id: string, tab: string, audience: Audience, d: PersonaDepartmentId, variant: string, sizes: string[], cm: number[]): OfficialTable => ({
  brandKey: BRAND, sourceTableId: id, title: `${tab}: Size eu / A. foot length (cm)`, url: URL, audience, verification: VER(`FOOTWEAR > ${tab}`),
  sizes, bounds: { foot_length: exact(cm) }, points: true,
  notes: ["Sizes EU (halves printed as '35 1/2', stored as 35.5). Superga footwear is unisex-sized; the one adult table serves men, women and unisex."],
  scopes: [{ group: "footwear", variant, leaves: foot(d) }],
});
const ADULTS = ([["men", "mens", "Men"], ["women", "womens", "Women"], ["unisex", "unisex", "Unisex"]] as const).map(([d, a, l]) => shoe(`adult-${d}`, "ADULT FOOTWEAR", a, d, `${l} Footwear`, ADULT_EU, ADULT_CM));
const KIDS = ([["kids-boys", "boys", "Boys"], ["kids-girls", "girls", "Girls"], ["kids-unisex", "kids", "Kids"]] as const).flatMap(([d, a, l]) => [
  shoe(`youth-${a}`, "KIDS & YOUTH FOOTWEAR", a, d, `${l} Kids & Youth Footwear`, KID_EU, KID_CM),
  shoe(`infant-${a}`, "INFANT FOOTWEAR", a, d, `${l} Infant Footwear`, INF_EU, INF_CM),
]);
const APPAREL: OfficialTable = {
  brandKey: BRAND, sourceTableId: "apparel", title: "Apparel size guide", url: URL, audience: "unisex", verification: VER("APPAREL"),
  sizes: ["XS", "S", "M", "L", "XL", "2XL", "3XL"],
  bounds: {
    height: exact([168, 172, 176, 180, 184, 188, 192]), chest: exact([85, 91, 97, 103, 111, 119, 127]), waist: exact([66, 72, 78, 84, 92, 100, 108]),
    hip: exact([81, 87, 93, 99, 105, 111, 117]), inseam: exact([76.5, 78.5, 80.5, 82.5, 84.5, 86.5, 88.5]), neck: exact([38, 39, 40, 41, 42.5, 44, 45.5]),
  },
  points: true,
  notes: ["One ungendered apparel table; 'C. low hip' stored as hip. 'Ue' (EU 42 ... 58/60) not stored as an alias."],
  scopes: [
    { group: "tops", variant: "Unisex", leaves: leafKeysFor("unisex", "top") },
    { group: "bottoms", variant: "Unisex", leaves: leafKeysFor("unisex", "bottom") },
    { group: "outerwear", variant: "Unisex", leaves: leafKeysFor("unisex", "outerwear") },
  ],
};
const TABLES = [...ADULTS, ...KIDS, APPAREL];
const claimed = new Set(TABLES.flatMap((t) => t.scopes.flatMap((s) => s.leaves)));
const DEPTS = ["men", "women", "unisex", "kids-boys", "kids-girls", "kids-unisex"] as const;
const all = DEPTS.flatMap((d) => (["top", "bottom", "full-body", "outerwear", "footwear"] as const).flatMap((c) => leafKeysFor(d, c)));

export const SUPERGA: BrandSeed = {
  brandKey: BRAND,
  brandName: "Superga",
  charts: TABLES.flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [],
    gaps: [{ leaves: all.filter((l) => !claimed.has(l)), reason: "The apparel table is ungendered (stored for unisex only); no men's/women's/kids apparel, full-body or sock table." }],
  },
  unmodelledTables: [],
  sourcesChecked: [{ url: URL, result: "Footwear Adult EU 35-50, Kids & Youth EU 26-38, Infant EU 16-25.5 foot length cm; Apparel XS-3XL body chart; Accessories." }],
};
