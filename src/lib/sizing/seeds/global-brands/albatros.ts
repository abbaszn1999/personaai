import { leafKeysFor, type PersonaDepartmentId } from "@/modules/store/mapping/persona-taxonomy";
import type { Audience } from "@/lib/sizing/keys";
import { tableCharts, type BrandSeed, type OfficialTable } from "../build";

/**
 * ALBATROS (safety and work footwear), transcribed from the brand's own size table page (German, captured 2026-12-06):
 *   https://albatroswork.com/pages/groessentabelle  ("Hinweis: Alle Größenangaben sind in Zentimetern (cm).")
 * Tables: "Schuhgrößen Herren & Unisex" (EU 36-50) and "Schuhgrößen Damen" (EU 35-42): EU | UK | US | Fußlänge (cm) |
 * Normale Breite | Extra breit. Evidence: evidence/albatros/groessentabelle.txt
 */

const BRAND = "albatros";
const URL = "https://albatroswork.com/pages/groessentabelle";
const VER = (t: string) => ({ verifiedAt: "2026-12-06", status: "verified" as const, locale: "de-DE", evidenceLocator: `albatroswork.com Größentabelle, '${t}' (evidence/albatros/groessentabelle.txt)` });
const L = (s: string) => s.trim().split(/\s+/);
const R = (s: string) => s.trim().split(/\s+/).map((p) => p.split("-").map(Number)).map(([a, b]) => [a, b] as const);
const SUBS = /:(sneaker|boot)$/;
const NOTE = ["EU as primary label, UK/US as aliases (decimal commas normalised). Foot length ranges as printed. 'Normale Breite'/'Extra breit' width-fitting numbers are not body measurements and are not stored."];

const HERREN = { sizes: L("36 37 38 39 40 41 42 43 44 45 46 47 48 49 50"), aliases: { uk: L("3 4 5 6 6.5 7 8 9 10 10.5 11 12 13 14 15"), us: L("4 5 6 7 7.5 8 9 10 11 11.5 12 13 14 15 16") }, bounds: { foot_length: R("22.3-22.9 23.0-23.5 23.6-24.2 24.3-24.9 25.0-25.6 25.7-26.2 26.3-26.9 27.0-27.5 27.6-28.2 28.3-28.9 29.0-29.6 29.7-30.2 30.3-30.9 31.0-31.5 31.6-32.2") } };
const DAMEN = { sizes: L("35 36 37 38 39 40 41 42"), aliases: { uk: L("2 3 4 5 6 6.5 7 8"), us: L("3 4 5 6 7 7.5 8 9") }, bounds: { foot_length: R("21.6-22.2 22.3-22.9 23.0-23.5 23.6-24.2 24.3-24.9 25.0-25.6 25.7-26.2 26.3-26.9") } };
const t = (id: string, title: string, a: Audience, d: PersonaDepartmentId, v: string, x: typeof HERREN): OfficialTable => ({
  brandKey: BRAND, sourceTableId: id, title, url: URL, audience: a, verification: VER(title), ...x, notes: NOTE,
  scopes: [{ group: "footwear", variant: v, leaves: leafKeysFor(d, "footwear").filter((l) => SUBS.test(l)) }],
});
const TABLES = [
  t("herren-unisex", "Schuhgrößen Herren & Unisex", "mens", "men", "Men Safety & Work Shoes", HERREN),
  t("herren-unisex-u", "Schuhgrößen Herren & Unisex", "unisex", "unisex", "Unisex Safety & Work Shoes", HERREN),
  t("damen", "Schuhgrößen Damen", "womens", "women", "Women Safety & Work Shoes", DAMEN),
];
const DEPTS: PersonaDepartmentId[] = ["men", "women", "unisex"];

export const ALBATROS: BrandSeed = {
  brandKey: BRAND,
  brandName: "ALBATROS",
  charts: TABLES.flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [{ departments: ["kids-boys", "kids-girls", "kids-unisex"], reason: "ALBATROS makes adult safety and work footwear only." }],
    gaps: [
      { leaves: DEPTS.flatMap((d) => leafKeysFor(d, "footwear")).filter((l) => !SUBS.test(l)), reason: "Safety/work shoes and boots only; no sandal, heel, dress-shoe, slipper or sock line." },
      { leaves: DEPTS.flatMap((d) => (["top", "bottom", "full-body", "outerwear"] as const).flatMap((c) => leafKeysFor(d, c))), reason: "ALBATROS is a footwear brand; no apparel size chart is published." },
    ],
  },
  unmodelledTables: [],
  sourcesChecked: [{ url: URL, result: "Größentabelle: Herren & Unisex EU 36-50 and Damen EU 35-42 with UK/US and Fußlänge (cm) ranges plus width fittings." }],
};
