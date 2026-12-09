import { leafKeysFor, type PersonaDepartmentId } from "@/modules/store/mapping/persona-taxonomy";
import type { Audience } from "@/lib/sizing/keys";
import { tableCharts, type BrandSeed, type OfficialTable } from "../build";
import { exact, type SeedBound } from "../types";

/**
 * Mini Rodini, transcribed from the brand's own size guide page (captured 2026-12-06):
 *
 *   https://www.minirodini.com/en-int/pages/storleksguide
 *
 * HTML tables, stated to be body measurements: kids 80/86-140/146 and baby 56/62-80/86 (length = height range,
 * chest/waist/seat/inside leg), a FILA collaboration table, hats & caps, socks (foot length), baby bundle (same as
 * baby) and an adult XXS-XL table (height/chest/waist/seat). Evidence: evidence/mini-rodini/*.json
 */

const BRAND = "mini_rodini";
const URL = "https://www.minirodini.com/en-int/pages/storleksguide";
const VER = (t: string) => ({ verifiedAt: "2026-12-06", status: "verified" as const, locale: "en", evidenceLocator: `minirodini.com/en-int/pages/storleksguide, ${t} (evidence/mini-rodini/*.json)` });
const R = (...p: [number, number][]): SeedBound[] => p;
const KIDS_DEPTS = [["kids-boys", "boys", "Boys"], ["kids-girls", "girls", "Girls"], ["kids-unisex", "kids", "Kids"]] as const;
const apparel = (d: PersonaDepartmentId) => (["top", "bottom", "full-body", "outerwear"] as const).flatMap((c) => leafKeysFor(d, c)).filter((l) => !l.endsWith(":bra"));
const byCat = (leaves: string[], label: string) => ([["top", "tops"], ["bottom", "bottoms"], ["full-body", "dresses"], ["outerwear", "outerwear"]] as const)
  .map(([c, g]) => ({ group: g, variant: label, leaves: leaves.filter((l) => l.includes(`:${c}:`)) })).filter((s) => s.leaves.length);

const kids = (d: PersonaDepartmentId, a: Audience, l: string): OfficialTable => ({
  brandKey: BRAND, sourceTableId: `kids-${a}`, title: "Baby size guide + Size chart (kids)", url: URL, audience: a, verification: VER("baby and kids size charts"),
  sizes: ["56/62", "68/74", "80/86", "92/98", "104/110", "116/122", "128/134", "140/146"],
  bounds: {
    height: R([56, 62], [68, 74], [80, 86], [92, 98], [104, 110], [116, 122], [128, 134], [140, 146]),
    chest: exact([43, 48, 51.5, 54.5, 57.5, 61.5, 67, 73.5]),
    waist: exact([43, 46.5, 49.5, 52.5, 55, 57, 60.5, 64]),
    hip: exact([42, 47.5, 52.5, 57.5, 62.5, 67, 72.5, 78.5]),
    inseam: exact([21, 26.5, 32.5, 40, 47.5, 54.5, 61.5, 68.5]),
  },
  points: true,
  notes: ["Baby (56/62-80/86) and kids (80/86-140/146) tables joined; 80/86 is identical in both. '(A) Length' is the child's height range; Seat stored as hip."],
  scopes: byCat(apparel(d), l),
});
const socks = (d: PersonaDepartmentId, a: Audience, l: string): OfficialTable => ({
  brandKey: BRAND, sourceTableId: `socks-${a}`, title: "Socks size chart", url: URL, audience: a, verification: VER("SOCKS"),
  sizes: ["10/12", "13/15", "16/19", "20/23", "24/27", "28/31", "32/35", "36/39"],
  bounds: { foot_length: R([7, 8], [8, 10], [10, 12], [12, 14], [14, 16], [16, 18], [18, 21], [21, 23]) },
  scopes: [{ group: "footwear", variant: `${l} Socks`, leaves: leafKeysFor(d, "footwear").filter((x) => x.endsWith(":sock")) }],
});
const ADULT: OfficialTable = {
  brandKey: BRAND, sourceTableId: "adult", title: "Adult size chart", url: URL, audience: "unisex", verification: VER("adult XXS-XL table"),
  sizes: ["XXS", "XS", "S", "M", "L", "XL"],
  bounds: {
    height: R([152, 165], [155, 165], [165, 175], [175, 185], [175, 185], [175, 185]),
    chest: R([76, 82], [82, 88], [88, 94], [94, 100], [100, 106], [106, 112]),
    waist: R([64, 70], [70, 76], [76, 82], [82, 88], [88, 94], [94, 100]),
    hip: R([84, 90], [90, 96], [96, 102], [102, 108], [108, 112], [112, 117]),
  },
  notes: ["Ungendered adult table; stored for unisex. Seat stored as hip."],
  scopes: byCat(apparel("unisex"), "Adult"),
};
const TABLES = [...KIDS_DEPTS.flatMap(([d, a, l]) => [kids(d, a, l), socks(d, a, l)]), ADULT];
const claimed = new Set(TABLES.flatMap((t) => t.scopes.flatMap((s) => s.leaves)));
const all = (["unisex", "kids-boys", "kids-girls", "kids-unisex"] as const).flatMap((d) => (["top", "bottom", "full-body", "outerwear", "footwear"] as const).flatMap((c) => leafKeysFor(d, c)));

export const MINI_RODINI: BrandSeed = {
  brandKey: BRAND,
  brandName: "Mini Rodini",
  charts: TABLES.flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [{ departments: ["men", "women"], reason: "Mini Rodini's adult range is sized on one ungendered table (stored as unisex)." }],
    gaps: [{ leaves: all.filter((l) => !claimed.has(l)), reason: "No shoe size table (socks only); bras not carried." }],
  },
  unmodelledTables: [],
  sourcesChecked: [{ url: URL, result: "Kids 80/86-140/146, baby 56/62-80/86, FILA collab 2-11 yrs (not stored), hats 36-58 cm, socks 10/12-36/39 foot length, baby bundle, adult XXS-XL." }],
};
