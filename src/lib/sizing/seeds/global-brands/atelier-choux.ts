import { leafKeysFor, type PersonaDepartmentId } from "@/modules/store/mapping/persona-taxonomy";
import type { Audience } from "@/lib/sizing/keys";
import type { SizingGroup } from "@/lib/sizing/measurements";
import { tableCharts, type BrandSeed, type OfficialTable, type TableScope } from "../build";
import type { SeedBound } from "../types";

/**
 * Atelier Choux (Paris baby/kids), transcribed from the brand's own size guide (captured 2026-12-06):
 *
 *   https://atelierchoux.com/en-int/pages/size-guide
 *
 * Four body tables, one value per size (Height / Chest / Waist cm): LAYETTE in ranged sizes
 * (Newborn, 3-6M ... 12-18M), LAYETTE in single-month sizes (Newborn, 3M ... 24M), PRÊT À PORTER
 * (2Y-10Y) and LOUNGEWEAR (3-6M ... 7-8Y). The Accessories table (head circumference for hats) is
 * not a garment table Persona sizes.
 */

const BRAND = "atelier_choux";
const URL = "https://atelierchoux.com/en-int/pages/size-guide";
const p = (...xs: number[]): SeedBound[] => xs.map((x) => [x, x] as [number, number]);
const DEPTS = [["kids-girls", "girls", "Girls"], ["kids-boys", "boys", "Boys"], ["kids-unisex", "kids", "Kids"]] as const;
const GROUP: Record<string, SizingGroup> = { top: "tops", bottom: "bottoms", "full-body": "dresses", outerwear: "outerwear" };
const cats = ["top", "bottom", "full-body", "outerwear"] as const;
const sub = (l: string) => l.split(":")[2];
const BABY = new Set(["romper", "sleepsuit", "bodysuit", "bathrobe", "snowsuit"]);
const SLEEP = new Set(["sleep-top", "sleep-bottom"]);
const scopes = (d: PersonaDepartmentId, variant: string, keep: (leaf: string) => boolean): TableScope[] =>
  cats.map((c) => ({ group: GROUP[c], variant, leaves: leafKeysFor(d, c).filter((l) => keep(sub(l))) })).filter((s) => s.leaves.length > 0);
const t = (id: string, title: string, audience: Audience, o: Pick<OfficialTable, "sizes" | "bounds">, s: TableScope[]): OfficialTable => ({
  brandKey: BRAND, sourceTableId: id, title, url: URL, audience,
  verification: { verifiedAt: "2026-12-06", status: "verified", locale: "en", evidenceLocator: `atelierchoux.com/en-int/pages/size-guide, ${title} table (evidence/atelier-choux)` },
  ...o, points: true, scopes: s,
});

const TABLES = DEPTS.flatMap(([d, a, n]) => [
  t(`layette-ranged-${d}`, "LAYETTE (ranged months)", a, {
    sizes: ["Newborn", "3-6M", "6-9M", "9-12M", "12-18M"],
    bounds: { height: p(53, 60, 67, 74, 81), chest: p(40, 43, 46, 49, 50), waist: p(36, 40, 44, 48, 50) },
  }, scopes(d, `${n} Layette Ranged Months`, (s) => BABY.has(s))),
  t(`layette-monthly-${d}`, "LAYETTE (single months)", a, {
    sizes: ["Newborn", "3M", "6M", "9M", "12M", "18M", "24M"],
    bounds: { height: p(53, 60, 67, 70, 74, 81, 86), chest: p(40, 43, 46, 47.5, 49, 50, 52), waist: p(36, 38, 40, 42, 44, 46, 48) },
  }, scopes(d, `${n} Layette Months`, (s) => !SLEEP.has(s) && s !== "swimsuit")),
  t(`pret-a-porter-${d}`, "PRÊT À PORTER", a, {
    sizes: ["2Y", "3Y", "4Y", "5Y", "6Y", "8Y", "10Y"],
    bounds: { height: p(86, 98, 104, 110, 116, 128, 140), chest: p(52, 54, 56, 58, 60, 64, 66), waist: p(48, 50, 52, 53, 54, 56, 58) },
  }, scopes(d, `${n} Pret a Porter`, (s) => !SLEEP.has(s) && !BABY.has(s) && s !== "swimsuit")),
  t(`loungewear-${d}`, "LOUNGEWEAR", a, {
    sizes: ["3-6M", "6-9M", "9-12M", "12-18M", "2-3Y", "4-5Y", "5-6Y", "7-8Y"],
    bounds: { height: p(60, 67, 74, 86, 98, 108, 114, 125), chest: p(43, 46, 49, 50, 54, 58, 60, 64), waist: p(40, 44, 48, 50, 50, 53, 54, 56) },
  }, scopes(d, `${n} Loungewear`, (s) => SLEEP.has(s))),
]);

const claimed = new Set(TABLES.flatMap((x) => x.scopes.flatMap((s) => s.leaves)));
const rest = DEPTS.flatMap(([d]) => [...cats, "footwear" as const].flatMap((c) => leafKeysFor(d, c))).filter((l) => !claimed.has(l));

export const ATELIER_CHOUX: BrandSeed = {
  brandKey: BRAND,
  brandName: "Atelier Choux",
  charts: TABLES.flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [{ departments: ["women", "men", "unisex"], reason: "Atelier Choux makes baby and children's wear only." }],
    gaps: [{ leaves: rest, reason: "No footwear, sock or swimwear table; bras not carried." }],
  },
  unmodelledTables: [],
  sourcesChecked: [{ url: URL, result: "Layette (ranged and single-month), Prêt à Porter 2Y-10Y, Loungewear 3-6M-7-8Y height/chest/waist cm; Accessories head circumference (not modelled)." }],
};
