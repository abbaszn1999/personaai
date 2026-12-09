import { leafKeysFor, type PersonaDepartmentId } from "@/modules/store/mapping/persona-taxonomy";
import type { Audience } from "@/lib/sizing/keys";
import { tableCharts, type BrandSeed, type OfficialTable } from "../build";
import { exact, type SeedBound } from "../types";

/**
 * Flower Mountain (Falc S.p.A.), transcribed from the brand's own size-guide pages (captured 2026-12-06):
 *
 *   https://www.flowermountain.com/it_it/servizio-clienti/guida-alle-taglie/guida-alle-taglie-{donna,uomo,unisex,bambino}/
 *
 * Each page: footwear EU/US/UK/foot length (cm, and inches) and an apparel table TORACE/VITA/BACINO/LUNGHEZZA
 * BRACCIA (cm, and inches). Evidence: evidence/flower-mountain/{donna,uomo,unisex,bambino}.html
 */

const BRAND = "flower_mountain";
const BASE = "https://www.flowermountain.com/it_it/servizio-clienti/guida-alle-taglie/guida-alle-taglie-";
const VER = (page: string, tab: string) => ({ verifiedAt: "2026-12-06", status: "verified" as const, locale: "it-IT", evidenceLocator: `flowermountain.com guida-alle-taglie-${page}, ${tab} (evidence/flower-mountain/${page}.html)` });
const foot = (d: PersonaDepartmentId) => leafKeysFor(d, "footwear").filter((l) => !l.endsWith(":sock"));
const r1 = (n: number) => Math.round(n * 25.4) / 10;

const shoe = (id: string, page: string, audience: Audience, depts: PersonaDepartmentId[], label: string, sizes: string[], uk: string[] | undefined, cm: number[], note: string): OfficialTable => ({
  brandKey: BRAND, sourceTableId: id, title: `Guida alle taglie ${page}: calzature`, url: `${BASE}${page}/`, audience, verification: VER(page, "footwear table (cm)"),
  sizes, ...(uk ? { aliases: { uk } } : {}), bounds: { foot_length: exact(cm) }, points: true, notes: [note],
  scopes: depts.map((d) => ({ group: "footwear" as const, variant: `${label} Footwear${depts.length > 1 ? ` (${d})` : ""}`, leaves: foot(d) })),
});

const W_SHOE = shoe("women-shoes", "donna", "womens", ["women"], "Women", ["35", "36", "37", "38", "39", "40", "41", "42"], ["2.5", "3.5", "4", "5", "6", "6.5", "7.5", "8"], [22.5, 23, 24, 24.5, 25, 25.5, 26.5, 27], "Sizes EU; UK alias; US column not stored.");
const M_SHOE = shoe("men-shoes", "uomo", "mens", ["men"], "Men", ["39", "40", "41", "42", "43", "44", "45", "46"], ["6", "6.5", "7.5", "8", "9", "9.5", "10.5", "11.5"], [25, 25.5, 26.5, 27, 28, 28.5, 29.5, 30], "Sizes EU; UK alias; US column not stored.");
const U_SHOE = shoe("unisex-shoes", "unisex", "unisex", ["unisex"], "Unisex", ["35", "36", "37", "38", "39", "40", "41", "42", "43", "44", "45", "46"], ["2.5", "3.5", "4", "5", "6", "6.5", "7.5", "8", "9", "9.5", "10.5", "11.5"], [22.5, 23, 24, 24.5, 25, 25.5, 26.5, 27, 28, 28.5, 29.5, 30], "Sizes EU; UK alias; US Man/Woman columns (partly blank) not stored.");
const K_SIZES = ["24", "25", "26", "27", "28", "29", "30", "31", "32", "33", "34", "35", "36", "37", "38", "39", "40"];
const K_CM = [14.6, 15.3, 15.9, 16.6, 17.3, 18, 18.6, 19.2, 19.9, 20.6, 21.3, 21.9, 22.6, 23.3, 23.9, 24.6, 25.3];
const K_NOTE = "Sizes EU. EU 26 prints '15.,9' cm (read 15.9; inch column 6.3 agrees). US/UK columns wrap 13 -> 1 and are not stored.";
const K_SHOES = ([["kids-boys", "boys", "Boys"], ["kids-girls", "girls", "Girls"], ["kids-unisex", "kids", "Kids"]] as const).map(([d, a, l]) => shoe(`kids-shoes-${a}`, "bambino", a, [d], l, K_SIZES, undefined, K_CM, K_NOTE));

const W_APP: OfficialTable = {
  brandKey: BRAND, sourceTableId: "women-apparel", title: "Guida alle taglie donna: abbigliamento", url: `${BASE}donna/`, audience: "womens", verification: VER("donna", "apparel table (cm)"),
  sizes: ["XS", "S", "M", "L", "XL", "2XL", "3XL"],
  bounds: { chest: [[78, 81], [82, 89], [90, 96], [97, 104], [105, 111], [112, 121], [122, 132]], waist: [[60, 63], [64, 71], [72, 79], [80, 87], [88, 96], [97, 106], [107, 116]], hip: [[85, 89], [90, 94], [95, 101], [102, 109], [110, 119], [120, 129], [130, 139]] },
  notes: ["LUNGHEZZA BRACCIA (arm length 79-83) not stored."],
  scopes: [
    { group: "tops", variant: "Women", leaves: leafKeysFor("women", "top").filter((l) => !/:(bra|swim-top|sleep-top)$/.test(l)) },
    { group: "outerwear", variant: "Women", leaves: leafKeysFor("women", "outerwear") },
  ],
};
const M_CHEST: SeedBound[] = [[81, 88], [89, 96], [97, 104], [105, 112], [r1(44.5), r1(48)], [122, 132], [133, 142]];
const M_HIP: SeedBound[] = [[83, 86], [87, 91], [92, 101], [102, 112], [r1(44.5), r1(47)], [120, 127], [128, 134]];
const M_APP: OfficialTable = {
  brandKey: BRAND, sourceTableId: "men-apparel", title: "Guida alle taglie uomo: abbigliamento", url: `${BASE}uomo/`, audience: "mens", verification: VER("uomo", "apparel table (cm and inches)"),
  sizes: ["XS", "S", "M", "L", "XL", "2XL", "3XL"],
  bounds: { chest: M_CHEST, hip: M_HIP },
  notes: [
    "The cm table prints XL identical to 2XL (122-132 / 120-127), a misprint; XL is taken from the inch column (44.5-48 / 44.5-47 in) x2.54.",
    "LUNGHEZZA BRACCIA (arm length) not stored.",
  ],
  scopes: [
    { group: "tops", variant: "Men", leaves: leafKeysFor("men", "top").filter((l) => !l.endsWith(":sleep-top")) },
    { group: "outerwear", variant: "Men", leaves: leafKeysFor("men", "outerwear") },
  ],
};

const TABLES = [W_SHOE, M_SHOE, U_SHOE, ...K_SHOES, W_APP, M_APP];
const claimed = new Set(TABLES.flatMap((t) => t.scopes.flatMap((s) => s.leaves)));
const DEPTS = ["men", "women", "unisex", "kids-boys", "kids-girls", "kids-unisex"] as const;
const all = DEPTS.flatMap((d) => (["top", "bottom", "full-body", "outerwear", "footwear"] as const).flatMap((c) => leafKeysFor(d, c)));

export const FLOWER_MOUNTAIN: BrandSeed = {
  brandKey: BRAND,
  brandName: "Flower Mountain",
  charts: TABLES.flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [],
    gaps: [{ leaves: all.filter((l) => !claimed.has(l)), reason: "Sneaker brand: no sock, bottoms, dresses, swim, sleep or kids apparel chart; the unisex/kids apparel table is not stored (misprints: XS hip equals XXS, L waist 89-89)." }],
  },
  unmodelledTables: [],
  sourcesChecked: [
    { url: `${BASE}donna/`, result: "Women shoes EU 35-42 foot length; apparel XS-3XL chest/waist/hip/arm." },
    { url: `${BASE}uomo/`, result: "Men shoes EU 39-46; apparel XS-3XL chest/hip/arm (XL cm row duplicated from 2XL)." },
    { url: `${BASE}unisex/`, result: "Unisex shoes EU 35-46; apparel XXS-2XL (misprinted rows)." },
    { url: `${BASE}bambino/`, result: "Kids shoes EU 24-40 foot length; same apparel table as unisex." },
  ],
};
