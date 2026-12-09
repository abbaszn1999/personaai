import { leafKeysFor } from "@/modules/store/mapping/persona-taxonomy";
import { tableCharts, type BrandSeed, type OfficialTable } from "../build";
import { exact } from "../types";

/**
 * Hucklebones (London girlswear), transcribed from the brand's own sizing page (captured 2026-12-06):
 *
 *   https://www.hucklebones.co.uk/pages/sizing
 *
 * Text tables "Girls" 2-12 yrs and "Baby" 3-36 mths (Height/Chest/Waist/Hips, cm and in; baby adds weight),
 * plus a hats table (max head size). Evidence: evidence/hucklebones/sizing.txt
 */

const BRAND = "hucklebones";
const URL = "https://www.hucklebones.co.uk/pages/sizing";
const VER = (t: string) => ({ verifiedAt: "2026-12-06", status: "verified" as const, locale: "en-GB", evidenceLocator: `hucklebones.co.uk/pages/sizing, '${t}' table (evidence/hucklebones/sizing.txt)` });
const LEAVES = (["top", "bottom", "full-body", "outerwear"] as const).flatMap((c) => leafKeysFor("kids-girls", c)).filter((l) => !/:(bra|swimsuit|bathrobe|snowsuit|sleep-top|sleep-bottom|sleepsuit)$/.test(l));
const scopes = (label: string) => [
  { group: "tops" as const, variant: label, leaves: LEAVES.filter((l) => l.includes(":top:")) },
  { group: "bottoms" as const, variant: label, leaves: LEAVES.filter((l) => l.includes(":bottom:")) },
  { group: "dresses" as const, variant: label, leaves: LEAVES.filter((l) => l.includes(":full-body:")) },
  { group: "outerwear" as const, variant: label, leaves: LEAVES.filter((l) => l.includes(":outerwear:")) },
];

const GIRLS: OfficialTable = {
  brandKey: BRAND, sourceTableId: "girls", title: "Girls", url: URL, audience: "girls", verification: VER("Girls"),
  sizes: ["2 yrs", "3 yrs", "4 yrs", "6 yrs", "8 yrs", "10 yrs", "12 yrs"],
  bounds: { height: exact([92, 98, 104, 116, 128, 140, 152]), chest: exact([53, 55, 57, 61, 66, 72, 78]), waist: exact([51, 53, 54, 58, 60, 62, 64]), hip: exact([54, 56, 59, 65, 71, 77, 83]) },
  points: true, notes: ["cm values stored (inches also printed)."], scopes: scopes("Girls"),
};
const BABY: OfficialTable = {
  brandKey: BRAND, sourceTableId: "baby", title: "Baby", url: URL, audience: "girls", verification: VER("Baby"),
  sizes: ["3 mths", "6 mths", "12 mths", "18 mths", "24 mths", "36 mths"],
  bounds: { height: exact([64, 72, 80, 86, 92, 98]), chest: exact([43, 46, 49, 51, 53, 55]), waist: exact([41, 44, 47, 49, 51, 53]), hip: exact([43, 46, 50, 52, 54, 56]) },
  points: true, notes: ["cm values stored. Weight (6-7 kg ... 11-12 kg, blank for 24/36 mths) not stored."], scopes: scopes("Baby"),
};
const TABLES = [GIRLS, BABY];
const claimed = new Set(TABLES.flatMap((t) => t.scopes.flatMap((s) => s.leaves)));
const all = (["top", "bottom", "full-body", "outerwear", "footwear"] as const).flatMap((c) => leafKeysFor("kids-girls", c));

export const HUCKLEBONES: BrandSeed = {
  brandKey: BRAND,
  brandName: "Hucklebones",
  charts: TABLES.flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [{ departments: ["men", "women", "unisex", "kids-boys", "kids-unisex"], reason: "Hucklebones is girls' and baby girls' clothing only." }],
    gaps: [{ leaves: all.filter((l) => !claimed.has(l)), reason: "No footwear, swim, sleepwear, snowsuit, bathrobe or bra size table." }],
  },
  unmodelledTables: [],
  sourcesChecked: [{ url: URL, result: "Girls 2-12 yrs and Baby 3-36 mths height/chest/waist/hips (+weight); hats max head size 3-6 mths to 9-10 yrs." }],
};
