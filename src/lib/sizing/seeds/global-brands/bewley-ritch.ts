import { leafKeysFor } from "@/modules/store/mapping/persona-taxonomy";
import { tableCharts, type BrandSeed, type OfficialTable } from "../build";
import { exact } from "../types";

/**
 * Bewley & Ritch (UK menswear), transcribed from the brand's own size guide (captured 2026-12-06):
 *
 *   https://bewleyandritch.com/pages/sizing-chart   (tabs Tops / Joggers, Shorts & Swimwear / Jeans & Trousers / Boxers / Footwear)
 *
 * Tops: Chest (To Fit) in + cm XS-4XL. Joggers tab: two waist tables XS-5XL (differ only at XS: 71 vs 66-71 cm,
 * unlabelled). Jeans & Trousers: leg length S/R/L and waist 28-52. Boxers: waist S-2XL. Footwear: conversion only.
 * Evidence: evidence/bewley-ritch/*.json
 */

const BRAND = "bewley_ritch";
const URL = "https://bewleyandritch.com/pages/sizing-chart";
const VER = (t: string) => ({ verifiedAt: "2026-12-06", status: "verified" as const, locale: "en-GB", evidenceLocator: `bewleyandritch.com/pages/sizing-chart, ${t} tab (evidence/bewley-ritch/*.json)` });

const TOPS: OfficialTable = {
  brandKey: BRAND, sourceTableId: "tops", title: "Tops: Chest (To Fit)", url: URL, audience: "mens", verification: VER("Tops"),
  sizes: ["XS", "S", "M", "L", "XL", "XXL", "XXXL", "4XL"],
  bounds: { chest: [[81, 86], [89, 94], [97, 102], [104, 109], [112, 117], [119, 124], [127, 132], [132, 137]] },
  notes: ["Chest (To Fit) Cm row stored (inches also printed)."],
  scopes: [
    { group: "tops", variant: "Men", leaves: leafKeysFor("men", "top").filter((l) => !l.endsWith(":sleep-top")) },
    { group: "outerwear", variant: "Men", leaves: leafKeysFor("men", "outerwear") },
  ],
};
const JEANS: OfficialTable = {
  brandKey: BRAND, sourceTableId: "jeans-trousers", title: "Jeans & Trousers: Waist (To Fit)", url: URL, audience: "mens", verification: VER("Jeans & Trousers"),
  sizes: ["28", "30", "32", "34", "36", "38", "40", "42", "44", "46", "48", "50", "52"],
  bounds: { waist: exact([71, 76, 81, 86, 91, 97, 102, 107, 112, 117, 122, 127, 132]) },
  points: true,
  notes: ["Waist (To Fit) Cm stored. Leg length S/R/L (76/81/86 cm) is a separate fit table and not stored."],
  scopes: [{ group: "bottoms", variant: "Men Jeans & Trousers", leaves: ["men:bottom:trouser", "men:bottom:jean"] }],
};
const TABLES = [TOPS, JEANS];
const claimed = new Set(TABLES.flatMap((t) => t.scopes.flatMap((s) => s.leaves)));
const all = (["top", "bottom", "full-body", "outerwear", "footwear"] as const).flatMap((c) => leafKeysFor("men", c));

export const BEWLEY_RITCH: BrandSeed = {
  brandKey: BRAND,
  brandName: "Bewley & Ritch",
  charts: TABLES.flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [{ departments: ["women", "unisex", "kids-boys", "kids-girls", "kids-unisex"], reason: "Bewley & Ritch is menswear only." }],
    gaps: [{ leaves: all.filter((l) => !claimed.has(l)), reason: "Joggers/shorts/swim tab prints two unlabelled waist tables (not stored); footwear is conversion only; no full-body, sleep or sock chart." }],
  },
  unmodelledTables: [],
  sourcesChecked: [{ url: URL, result: "Tops chest XS-4XL; joggers/shorts/swim waist XS-5XL x2; jeans waist 28-52 + length S/R/L; boxers waist S-2XL; footwear UK/EU/US/CA/JP conversion." }],
};
