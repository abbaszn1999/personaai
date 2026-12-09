import { leafKeysFor } from "@/modules/store/mapping/persona-taxonomy";
import { tableCharts, type BrandSeed, type OfficialTable } from "../build";
import { exact } from "../types";

/**
 * ESCADA, transcribed from the brand's own "Find Your Size" page (captured 2026-12-06):
 *
 *   https://www.escada.com/pages/find-your-size
 *
 * HTML tables (no captions): alpha <-> DE/UK/US/FR/IT conversion; DE 32-48 Chest/Waist/Hips (cm); DE 32-48
 * Waist/Hips (cm, the bottoms table); a waist-only XS-XL table 70-105 cm (belts). Evidence: evidence/escada/*.json
 */

const BRAND = "escada";
const URL = "https://www.escada.com/pages/find-your-size";
const VER = (t: string) => ({ verifiedAt: "2026-12-06", status: "verified" as const, locale: "en", evidenceLocator: `escada.com/pages/find-your-size, ${t} (evidence/escada/*.json)` });
const DE = ["32", "34", "36", "38", "40", "42", "44", "46", "48"];
const WAIST = exact([62, 66, 70, 74, 79, 84, 89, 94, 100]);
const HIP = exact([87, 91, 95, 99, 103, 107, 111, 115, 120]);
const NOTE = "Sizes are German (DE). The alpha row (XS, XS, S, M, M, L, L, XL, XXL) repeats labels and is not stored as an alias.";

const MAIN: OfficialTable = {
  brandKey: BRAND, sourceTableId: "body", title: "Chest / Waist / Hips (cm)", url: URL, audience: "womens", verification: VER("second table (chest/waist/hips)"),
  sizes: DE, bounds: { chest: exact([81, 85, 89, 93, 98, 103, 108, 113, 118]), waist: WAIST, hip: HIP }, points: true, notes: [NOTE],
  scopes: [
    { group: "tops", variant: "Women", leaves: leafKeysFor("women", "top").filter((l) => !/:(bra|sleep-top)$/.test(l)) },
    { group: "dresses", variant: "Women", leaves: leafKeysFor("women", "full-body").filter((l) => !l.endsWith(":sleepwear-set")) },
    { group: "outerwear", variant: "Women", leaves: leafKeysFor("women", "outerwear") },
  ],
};
const BOTTOMS: OfficialTable = {
  brandKey: BRAND, sourceTableId: "bottoms", title: "Waist / Hips (cm)", url: URL, audience: "womens", verification: VER("third table (waist/hips)"),
  sizes: DE, bounds: { waist: WAIST, hip: HIP }, points: true, notes: [NOTE],
  scopes: [{ group: "bottoms", variant: "Women", leaves: leafKeysFor("women", "bottom").filter((l) => !l.endsWith(":sleep-bottom")) }],
};
const TABLES = [MAIN, BOTTOMS];
const claimed = new Set(TABLES.flatMap((t) => t.scopes.flatMap((s) => s.leaves)));
const all = (["top", "bottom", "full-body", "outerwear", "footwear"] as const).flatMap((c) => leafKeysFor("women", c));

export const ESCADA: BrandSeed = {
  brandKey: BRAND,
  brandName: "ESCADA",
  charts: TABLES.flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [{ departments: ["men", "unisex", "kids-boys", "kids-girls", "kids-unisex"], reason: "ESCADA is womenswear only." }],
    gaps: [{ leaves: all.filter((l) => !claimed.has(l)), reason: "No footwear, sleepwear or bra size table." }],
  },
  unmodelledTables: [],
  sourcesChecked: [{ url: URL, result: "Alpha/DE/UK/US/FR/IT conversion; DE 32-48 chest/waist/hips; DE 32-48 waist/hips; waist-only XS-XL 70-105 cm (belts, not stored)." }],
};
