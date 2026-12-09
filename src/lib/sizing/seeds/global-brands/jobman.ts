import { leafKeysFor, type PersonaDepartmentId } from "@/modules/store/mapping/persona-taxonomy";
import type { Audience } from "@/lib/sizing/keys";
import { tableCharts, type BrandSeed, type OfficialTable, type TableScope } from "../build";
import { exact, type SeedBound } from "../types";

/**
 * Jobman Workwear (Sweden), transcribed from the brand's own "Storleksguide" (captured 2026-12-06):
 *
 *   https://www.jobman.se/produktinformation/storleksguide/
 *
 * HERRSTORLEKAR: letter row XS-5XL spans two numeric columns each (18 columns: C40-C66 plus four unlabelled
 * larger columns); C-sizes (regular leg), D-sizes (short leg, D84-D124), C-sizes long leg (C144-C156), F-sizes
 * (F124-F140). DAMSTORLEKAR: letters XS-XXL over 32-54. All cm. A Bröstvidd = chest, B Midjevidd = waist,
 * C Stussvidd = hip, D Innerbenslängd = inside leg. Evidence: evidence/jobman/sec.json and the page text capture.
 */

const BRAND = "jobman";
const URL = "https://www.jobman.se/produktinformation/storleksguide/";
const VER = (t: string) => ({ verifiedAt: "2026-12-06", status: "verified" as const, locale: "sv-SE", evidenceLocator: `jobman.se/produktinformation/storleksguide ${t} (evidence/jobman/sec.json)` });
const pairs = (v: number[]): SeedBound[] => Array.from({ length: v.length / 2 }, (_, i) => [v[2 * i], v[2 * i + 1]] as const);
const L = (d: PersonaDepartmentId, c: "top" | "bottom" | "full-body" | "outerwear", subs: string[]) => leafKeysFor(d, c).filter((l) => subs.includes(l.split(":")[2]));
const tops = (d: PersonaDepartmentId, v: string): TableScope[] => [
  { group: "tops", variant: v, leaves: L(d, "top", ["t-shirt", "polo-shirt", "shirt", "knit", "hoodie", "activewear-top"]) },
  { group: "outerwear", variant: v, leaves: L(d, "outerwear", ["jacket", "cardigan", "activewear-jacket"]) },
];
const bottoms = (d: PersonaDepartmentId, v: string): TableScope[] => [
  { group: "bottoms", variant: v, leaves: L(d, "bottom", ["trouser", "jean", "short", "activewear-bottom", "legging"]) },
  { group: "dresses", variant: v, leaves: L(d, "full-body", ["jumpsuit"]) },
];
const ID = "D Innerbenslängd (inside leg) and 'Motsvarar tumstorlek' (waist/leg inch equivalents) are not stored.";

const M_CHEST = [80, 84, 88, 92, 96, 100, 104, 108, 112, 116, 120, 124, 128, 132, 136, 140, 144, 148];
const M_WAIST = [68, 72, 76, 80, 84, 88, 92, 97, 102, 108, 114, 120, 126, 132, 134, 138, 143, 147];
const M_LETTERS: OfficialTable = {
  brandKey: BRAND, sourceTableId: "herr-letters", title: "HERRSTORLEKAR (XS-5XL)", url: URL, audience: "mens", verification: VER("HERRSTORLEKAR letter row"),
  sizes: ["XS", "S", "M", "L", "XL", "XXL", "3XL", "4XL", "5XL"],
  bounds: { chest: pairs(M_CHEST), waist: pairs(M_WAIST) },
  notes: ["Each letter spans two of the 18 numeric columns; stored as the min/max of those two columns.", ID],
  scopes: tops("men", "Men Tops & Jackets"),
};
const M_C: OfficialTable = {
  brandKey: BRAND, sourceTableId: "herr-c", title: "HERRSTORLEKAR (C40-C66)", url: URL, audience: "mens", verification: VER("HERRSTORLEKAR C-sizes"),
  sizes: ["C40", "C42", "C44", "C46", "C48", "C50", "C52", "C54", "C56", "C58", "C60", "C62", "C64", "C66"],
  bounds: { chest: exact(M_CHEST.slice(0, 14)), waist: exact(M_WAIST.slice(0, 14)), hip: exact([86, 90, 94, 98, 102, 106, 110, 114, 118, 122, 126, 130, 134, 138]) },
  points: true, notes: ["C-sizes = regular leg length. The four unlabelled chest/waist columns past C66 are only covered by the letter row.", ID],
  scopes: bottoms("men", "Men Trousers (C)"),
};
const M_D: OfficialTable = {
  brandKey: BRAND, sourceTableId: "herr-d", title: "HERRSTORLEKAR (D84-D124, short leg)", url: URL, audience: "mens", verification: VER("D-sizes"), applicability: { fitClass: "Short" },
  sizes: ["D84", "D88", "D92", "D96", "D100", "D104", "D108", "D112", "D116", "D120", "D124"],
  bounds: { chest: exact([84, 88, 92, 96, 100, 104, 108, 112, 116, 120, 124]), waist: exact([78, 82, 86, 90, 94, 98, 103, 108, 114, 120, 126]), hip: exact([92, 96, 100, 104, 108, 112, 116, 120, 124, 128, 132]) },
  points: true, notes: ["D-sizes = short leg length.", ID], scopes: [{ group: "bottoms", variant: "Men Trousers Short (D)", leaves: [] }],
};
const M_CL: OfficialTable = {
  brandKey: BRAND, sourceTableId: "herr-c-long", title: "HERRSTORLEKAR (C144-C156, long leg)", url: URL, audience: "mens", verification: VER("C-sizes long leg"), applicability: { fitClass: "Long" },
  sizes: ["C144", "C146", "C148", "C150", "C152", "C154", "C156"],
  bounds: { chest: exact([88, 92, 96, 100, 104, 108, 112]), waist: exact([76, 80, 84, 88, 92, 97, 102]), hip: exact([94, 98, 102, 106, 110, 114, 118]) },
  points: true, notes: ["C1xx sizes = long leg length.", ID], scopes: [{ group: "bottoms", variant: "Men Trousers Long (C1xx)", leaves: [] }],
};
const M_F: OfficialTable = {
  brandKey: BRAND, sourceTableId: "herr-f", title: "HERRSTORLEKAR (F124-F140)", url: URL, audience: "mens", verification: VER("F-sizes"), applicability: { fitClass: "Stout" },
  sizes: ["F124", "F128", "F132", "F136", "F140"],
  bounds: { chest: exact([124, 128, 132, 136, 140]), waist: exact([131, 137, 143, 149, 155]), hip: exact([137, 141, 145, 149, 153]) },
  points: true, notes: ["F-sizes: waist larger than chest (stout cut).", ID], scopes: [{ group: "bottoms", variant: "Men Trousers Stout (F)", leaves: [] }],
};
const W_CHEST = [76, 80, 84, 88, 92, 96, 100, 104, 108, 112, 116, 120];
const W_WAIST = [60, 64, 68, 72, 76, 80, 84, 88, 92, 96, 100, 104];
const W_LETTERS: OfficialTable = {
  brandKey: BRAND, sourceTableId: "dam-letters", title: "DAMSTORLEKAR (XS-XXL)", url: URL, audience: "womens", verification: VER("DAMSTORLEKAR letter row"),
  sizes: ["XS", "S", "M", "L", "XL", "XXL"], bounds: { chest: pairs(W_CHEST), waist: pairs(W_WAIST) },
  notes: ["Each letter spans two numeric sizes (32/34 ... 52/54); stored as the min/max of those two columns.", ID],
  scopes: tops("women", "Women Tops & Jackets"),
};
const W_NUM: OfficialTable = {
  brandKey: BRAND, sourceTableId: "dam-numeric", title: "DAMSTORLEKAR (32-54)", url: URL, audience: "womens", verification: VER("DAMSTORLEKAR numeric"),
  sizes: ["32", "34", "36", "38", "40", "42", "44", "46", "48", "50", "52", "54"],
  bounds: { chest: exact(W_CHEST), waist: exact(W_WAIST), hip: exact([84, 88, 92, 96, 100, 104, 108, 112, 117, 122, 128, 132]) },
  points: true, notes: [ID], scopes: bottoms("women", "Women Trousers"),
};
const TABLES = [M_LETTERS, M_C, M_D, M_CL, M_F, W_LETTERS, W_NUM];
const claimed = new Set(TABLES.flatMap((t) => t.scopes.flatMap((s) => s.leaves)));
const DEPTS = ["men", "women"] as const;

export const JOBMAN: BrandSeed = {
  brandKey: BRAND,
  brandName: "Jobman",
  charts: TABLES.flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [{ departments: ["unisex", "kids-boys", "kids-girls", "kids-unisex"], reason: "Jobman's size guide covers men's (herr) and women's (dam) workwear only." }],
    gaps: [
      { leaves: DEPTS.flatMap((d) => (["top", "bottom", "full-body", "outerwear"] as const).flatMap((c) => leafKeysFor(d, c))).filter((l) => !claimed.has(l)), reason: "Workwear: no swim, sleepwear, tailoring, dress, bra or kaftan tables." },
      { leaves: DEPTS.flatMap((d) => leafKeysFor(d, "footwear")), reason: "The Jobman size guide has no footwear table." },
    ],
  },
  unmodelledTables: [],
  sourcesChecked: [
    { url: URL, result: "Herr: letters/C40-C66(+4 cols), D84-D124, C144-C156, F124-F140; Dam: letters/32-54. Link to PDF version." },
    { url: "https://jobman.com/", result: "Unrelated software company (Jobman Workwear is jobman.se / jobmanworkwear.com)." },
  ],
};
