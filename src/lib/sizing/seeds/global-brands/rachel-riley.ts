import { leafKeysFor, type PersonaDepartmentId } from "@/modules/store/mapping/persona-taxonomy";
import type { Audience } from "@/lib/sizing/keys";
import type { SizingGroup } from "@/lib/sizing/measurements";
import { tableCharts, type BrandSeed, type OfficialTable } from "../build";
import { exact } from "../types";

/**
 * Rachel Riley (childrenswear), transcribed from the brand's own size chart page (captured 2026-12-06):
 *   https://www.rachelriley.com/pages/size-chart
 * "Size Chart (in CM)": one body table in three blocks (0-2y, 3-7y, then 8-14y split GIRL / BOY), one value per size.
 * Evidence: evidence/rachel-riley/size-chart.json and www-rachelriley-com-pages-size-chart.{txt,png}
 */

const BRAND = "rachel_riley";
const URL = "https://www.rachelriley.com/pages/size-chart";
const VER = { verifiedAt: "2026-12-06", status: "verified" as const, locale: "en-GB", evidenceLocator: "rachelriley.com/pages/size-chart, 'Size Chart (in CM)' table (evidence/rachel-riley/size-chart.json)" };
const L = (s: string) => s.trim().split(/\s+/);
const N = (s: string) => exact(L(s).map(Number));
const CAT: Record<string, "top" | "bottom" | "full-body" | "outerwear"> = { tops: "top", bottoms: "bottom", dresses: "full-body", outerwear: "outerwear" };
const X = /:(bra|swimsuit|swim-short)$/;

// 1m 3m 6m 12m 18m 2y | 3y 4y 5y 6y 7y
const BASE = { s: "1m 3m 6m 12m 18m 2y 3y 4y 5y 6y 7y", h: "56 62 68 80.25 86 92 98 104 110 116 122", c: "38.5 43 45.5 49.5 50.75 52.5 54.25 56 58 60.5 63", w: "38.75 43 45 48.75 49.75 50.5 52.5 54.5 55 56 57", hip: "37 42 44.75 50 51.5 53 56 60 62 64 66", i: "19.25 21.75 24.25 31.25 34.5 38 41 45.5 49.25 52 56" };
const ext = (s: string, h: string, c: string, w: string, hip: string, i: string) => ({
  sizes: L(`${BASE.s} ${s}`),
  bounds: { height: N(`${BASE.h} ${h}`), chest: N(`${BASE.c} ${c}`), waist: N(`${BASE.w} ${w}`), hip: N(`${BASE.hip} ${hip}`), inseam: N(`${BASE.i} ${i}`) },
});
const NOTES = ["One cm value per size. 1m-7y columns are shared by boys and girls; 8y+ columns are printed separately for GIRL and BOY.", "Neck base, across shoulder, neck-to-waist, total rise, thigh, neck-to-wrist, bicep and head rows not stored."];

const t = (id: string, a: Audience, d: PersonaDepartmentId, v: string, body: Pick<OfficialTable, "sizes" | "bounds">, note: string): OfficialTable => ({
  brandKey: BRAND, sourceTableId: id, title: "Size Chart (in CM)", url: URL, audience: a, verification: VER, ...body, points: true, notes: [...NOTES, note],
  scopes: (["tops", "bottoms", "dresses", "outerwear"] as SizingGroup[]).map((g) => ({ group: g, variant: v, leaves: leafKeysFor(d, CAT[g]).filter((l) => !X.test(l)) })),
});

const TABLES: OfficialTable[] = [
  t("girls", "girls", "kids-girls", "Girls", ext("8y 10y 12y 14y", "128 140 152 164", "65 71.5 78 82.5", "58 61.75 65.5 67.25", "70 77 84 88", "59.75 65.75 71.5 77.5"), "Girls: 1m-7y shared columns plus the GIRL 8y-14y columns."),
  t("boys", "boys", "kids-boys", "Boys", ext("8y 10y", "128 140", "64 71", "59 63.5", "68 74.25", "59.25 65"), "Boys: 1m-7y shared columns plus the BOY 8y and 10y columns (the only boy columns printed)."),
  t("kids", "kids", "kids-unisex", "Kids", { sizes: L(BASE.s), bounds: { height: N(BASE.h), chest: N(BASE.c), waist: N(BASE.w), hip: N(BASE.hip), inseam: N(BASE.i) } }, "Unisex kids: only the 1m-7y columns, which the chart prints once for boys and girls."),
];

const claimed = new Set(TABLES.flatMap((x) => x.scopes.flatMap((s) => s.leaves)));
const all = (d: PersonaDepartmentId) => (["top", "bottom", "full-body", "outerwear", "footwear"] as const).flatMap((c) => leafKeysFor(d, c));

export const RACHEL_RILEY: BrandSeed = {
  brandKey: BRAND,
  brandName: "Rachel Riley",
  charts: TABLES.flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [{ departments: ["men", "women", "unisex"], reason: "Rachel Riley is a childrenswear brand; the only adult reference is 'Teen/Ladies' rows of the shoe conversion table." }],
    gaps: [{ leaves: (["kids-boys", "kids-girls", "kids-unisex"] as PersonaDepartmentId[]).flatMap(all).filter((l) => !claimed.has(l)), reason: "Footwear table is a UK/EU/US/age conversion only (no foot length); no swim table; Persona carries no lingerie." }],
  },
  unmodelledTables: [],
  sourcesChecked: [{ url: URL, result: "Size Chart (in CM) body table 1m-14y (girl) / 1m-10y (boy): neck, shoulder, chest, waist, hip, inseam, rise, thigh, sleeve, bicep, height, head. Shoe table UK/EU/USA/age (approx), no foot length." }],
};
