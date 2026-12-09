import { leafKeysFor, type PersonaDepartmentId } from "@/modules/store/mapping/persona-taxonomy";
import type { Audience } from "@/lib/sizing/keys";
import { tableCharts, type BrandSeed, type OfficialTable } from "../build";
import { exact, type SeedBound } from "../types";

/**
 * Stella McCartney, transcribed from the "Size Guide" modal (sizeChartModalTable) on the brand's own product pages
 * (captured 2026-12-06):
 *
 *   women RTW: https://www.stellamccartney.com/gb/en/women/dresses/tie-detail-satin-dress-6A07923FU3021000.html
 *   kids:      https://www.stellamccartney.com/gb/en/kids/dresses/bird-print-twill-dress-K05673PK13536192.html
 *   women shoes (conversion only): https://www.stellamccartney.com/gb/en/women/shoes/zipper-ankle-boots-810755E002911000.html
 *
 * Women RTW: conversion IT/FR/CN/UK/US/JP/KR + body measurements (cm) for IT 34-50. Kids: one table YEARS 2 ... 14+
 * (height range, chest/waist/hip) on every kids PDP checked (girls dress, boys trousers, baby-girls sweatshirt, girls boots).
 * The site carries no menswear. Evidence: evidence/stella_mccartney/*.json
 */

const BRAND = "stella_mccartney";
const W_URL = "https://www.stellamccartney.com/gb/en/women/dresses/tie-detail-satin-dress-6A07923FU3021000.html";
const K_URL = "https://www.stellamccartney.com/gb/en/kids/dresses/bird-print-twill-dress-K05673PK13536192.html";
const VER = (w: string, f: string) => ({ verifiedAt: "2026-12-06", status: "verified" as const, locale: "en-GB", evidenceLocator: `stellamccartney.com ${w} PDP 'Size Guide' modal (evidence/stella_mccartney/${f})` });
type C = "top" | "bottom" | "full-body" | "outerwear";
const G = { top: "tops", bottom: "bottoms", "full-body": "dresses", outerwear: "outerwear" } as const;
const sc = (d: PersonaDepartmentId, variant: string, ex: RegExp) => (["top", "bottom", "full-body", "outerwear"] as C[]).map((c) => ({ group: G[c], variant, leaves: leafKeysFor(d, c).filter((l) => !ex.test(l)) })).filter((s) => s.leaves.length);
const W_EX = /:(bra|swim-top|swim-bottom|swimsuit|sleep-top|sleep-bottom|sleepwear-set|kaftan)$/;
const K_EX = /:(bodysuit|romper|sleepsuit|snowsuit|bathrobe|swim-short|swimsuit|bra|sleep-top|sleep-bottom)$/;

const WOMEN: OfficialTable = {
  brandKey: BRAND, sourceTableId: "women-rtw", title: "Size Guide (women ready-to-wear)", url: W_URL, audience: "womens", verification: VER("women dress", "women-dress.json"),
  sizes: ["34", "36", "38", "40", "42", "44", "46", "48", "50"],
  aliases: { fr: ["30", "32", "34", "36", "38", "40", "42", "44", "46"], us: ["0", "0-2", "2-4", "4-6", "6-8", "8-10", "10-12", "12-14", "14-16"], jp: ["3", "5", "7", "9", "11", "13", "15", "17", "19"] },
  bounds: { chest: exact([75, 78, 81, 84, 88, 92, 96, 100, 104]), waist: exact([58, 61, 64, 67, 70, 74, 78, 82, 86]), hip: exact([84, 87, 91, 94, 97, 101, 105, 109, 113]) },
  points: true, notes: ["Sizes IT; FR/US/JP aliases from the conversion table. UK (4-18 for IT 36-50) not stored because it prints '-' for IT 34; IT 52 has conversions but no measurements and is not stored).", "Shoulder row not stored; CN/KR conversions not stored."],
  scopes: sc("women", "Women", W_EX),
};
const KH: SeedBound[] = [[83, 89], [90, 97], [98, 104], [105, 110], [111, 116], [117, 128], [129, 140], [141, 152], [153, 160], [161, 168]];
const kids = (d: PersonaDepartmentId, a: Audience, l: string): OfficialTable => ({
  brandKey: BRAND, sourceTableId: `kids-${d}`, title: "Size Guide (kids)", url: K_URL, audience: a, verification: VER("kids", "kids-dress.json"),
  sizes: ["2", "3", "4", "5", "6", "8", "10", "12", "14", "14 +"],
  bounds: { height: KH, chest: exact([52, 54, 56, 58, 60, 64, 70, 78, 82, 85]), waist: exact([48, 50, 52, 53, 54, 57, 61, 65, 67, 69]), hip: exact([56, 58, 60, 62, 64, 70, 76, 82, 88, 92]) },
  points: true, notes: ["Sizes in years; height printed as a range, chest/waist/hip single values."],
  scopes: sc(d, l, K_EX),
});
const TABLES = [WOMEN, kids("kids-boys", "boys", "Boys"), kids("kids-girls", "girls", "Girls"), kids("kids-unisex", "kids", "Kids")];
const claimed = new Set(TABLES.flatMap((t) => t.scopes.flatMap((s) => s.leaves)));
const DEPTS = ["women", "kids-boys", "kids-girls", "kids-unisex"] as const;

export const STELLA_MCCARTNEY: BrandSeed = {
  brandKey: BRAND,
  brandName: "Stella McCartney",
  charts: TABLES.flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [{ departments: ["men", "unisex"], reason: "stellamccartney.com carries womenswear and kidswear only (no menswear)." }],
    gaps: [
      { leaves: DEPTS.flatMap((d) => (["top", "bottom", "full-body", "outerwear"] as const).flatMap((c) => leafKeysFor(d, c))).filter((l) => !claimed.has(l)), reason: "No swim, sleepwear, bra or baby (months) body table; the kids table starts at 2 years." },
      { leaves: DEPTS.flatMap((d) => leafKeysFor(d, "footwear")), reason: "Women's shoe guide is IT/FR/CN/UK/US/JP/KR conversion only; kids' shoe PDPs show the apparel table." },
    ],
  },
  unmodelledTables: [{
    sourceTableId: "women-shoes", sourceTitle: "Size Guide (women shoes)", sourceUrl: "https://www.stellamccartney.com/gb/en/women/shoes/zipper-ankle-boots-810755E002911000.html", audience: "womens", sizingCategory: "footwear",
    applicability: {}, decidingMeasurements: [], coversLeaves: [], expectedLabels: {}, verification: VER("women shoes", "women-shoes.json"), state: "unsupported", reason: "IT 34-42½ conversion only (FR/CN/UK/US/JP/KR); no foot length.",
  }],
  sourcesChecked: [
    { url: W_URL, result: "Women RTW conversion + body measurements IT 34-50." },
    { url: K_URL, result: "Kids YEARS 2-14+ height/chest/waist/hip; same table on boys, baby-girls and girls-shoes PDPs." },
    { url: "https://www.stellamccartney.com/gb/en/size-guide", result: "500 (no standalone page)." },
  ],
};
