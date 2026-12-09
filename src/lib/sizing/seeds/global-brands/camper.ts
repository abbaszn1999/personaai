import { leafKeysFor, type PersonaDepartmentId } from "@/modules/store/mapping/persona-taxonomy";
import type { Audience } from "@/lib/sizing/keys";
import { tableCharts, type BrandSeed, type OfficialTable } from "../build";
import type { SeedBound } from "../types";

/**
 * Camper, transcribed from the "Size guide" drawer on the brand's own product pages, cm view (captured 2026-12-06):
 *
 *   women: https://www.camper.com/en_GB/women/shoes/dea/camper-dean-K201684-001
 *   men:   https://www.camper.com/en_GB/men/shoes/dea/camper-dean-K100979-001
 *   kids:  https://www.camper.com/en_GB/kids/shoes/twins/camper-camper_x_moomin-K800548-033
 *
 * Columns: Foot length (cm) range / EU / US / UK (+ sock size). Evidence: evidence/camper/cm-{w,men,kids}.json
 */

const BRAND = "camper";
const P = (s: string) => Number(s.replace(",", "."));
const parse = (rows: string[]): SeedBound[] => rows.map((r) => { const [a, b] = r.split("-"); return [P(a), P(b)] as [number, number]; });
const foot = (d: PersonaDepartmentId) => leafKeysFor(d, "footwear").filter((l) => !l.endsWith(":sock"));
const ver = (who: string) => ({ verifiedAt: "2026-12-06", status: "verified" as const, locale: "en-GB", evidenceLocator: `camper.com ${who} PDP 'Size guide' drawer, cm (evidence/camper/)` });

const W_URL = "https://www.camper.com/en_GB/women/shoes/dea/camper-dean-K201684-001";
const M_URL = "https://www.camper.com/en_GB/men/shoes/dea/camper-dean-K100979-001";
const K_URL = "https://www.camper.com/en_GB/kids/shoes/twins/camper-camper_x_moomin-K800548-033";

const WOMEN: OfficialTable = {
  brandKey: BRAND, sourceTableId: "women", title: "Size guide (women)", url: W_URL, audience: "womens", verification: ver("women"),
  sizes: ["35", "36", "37", "38", "39", "40", "41", "42", "43", "44"],
  aliases: { uk: ["2", "3", "4", "5", "6", "7", "8", "9", "10", "11"] },
  bounds: { foot_length: parse(["21,8-22,3", "22,4-23", "23,1-23,7", "23,8-24,3", "24,4-25", "25,1-25,7", "25,8-26,3", "26,4-27", "27,1-27,7", "27,8-28,3"]) },
  notes: ["Sizes EU; UK alias; US column not stored."],
  scopes: [{ group: "footwear", variant: "Women Footwear", leaves: foot("women") }],
};
const M_SIZES = ["37", "38", "39", "40", "41", "42", "43", "44", "45", "46", "47", "48", "49", "50", "51"];
const M_UK = ["4", "5", "5.5", "6", "7", "8", "9", "10", "11", "12", "13", "13.5", "14", "14.5", "15"];
const M_FL = parse(["23,1-23,7", "23,8-24,3", "24,4-25", "25,1-25,7", "25,8-26,3", "26,4-27", "27,1-27,7", "27,8-28,3", "28,4-29", "29,1-29,7", "29,8-30,3", "30,4-31", "31,1-31,7", "31,8-32,3", "32,4-33"]);
const men = (d: PersonaDepartmentId, a: Audience, l: string): OfficialTable => ({
  brandKey: BRAND, sourceTableId: d, title: "Size guide (men)", url: M_URL, audience: a, verification: ver("men"),
  sizes: M_SIZES, aliases: { uk: M_UK }, bounds: { foot_length: M_FL },
  notes: ["Sizes EU; UK alias; US column not stored.", ...(d === "unisex" ? ["Unisex styles use the men's (full-range) table."] : [])],
  scopes: [{ group: "footwear", variant: `${l} Footwear`, leaves: foot(d) }],
});
const K_SIZES = Array.from({ length: 26 }, (_, i) => String(17 + i));
const K_FL = parse(["9,8-10,3", "10,4-11", "11,1-11,7", "11,8-12,3", "12,4-13", "13,1-13,7", "13,8-14,3", "14,4-15", "15,1-15,7", "15,8-16,3", "16,4-17", "17,1-17,7", "17,8-18,3", "18,4-19", "19,1-19,7", "19,8-20,3", "20,4-21", "21,1-21,7", "21,8-22,3", "22,4-23", "23,1-23,7", "23,8-24,3", "24,4-25", "25,1-25,7", "25,8-26,3", "26,4-27"]);
const kids = (d: PersonaDepartmentId, a: Audience, l: string): OfficialTable => ({
  brandKey: BRAND, sourceTableId: d, title: "Size guide (kids)", url: K_URL, audience: a, verification: ver("kids"),
  sizes: K_SIZES, bounds: { foot_length: K_FL },
  notes: ["Sizes EU 17-42. First row prints 9,1-9,7 cm against EU/US/UK '8' (misprint) and is dropped. US/UK columns wrap at 13 -> 1 and are not stored."],
  scopes: [{ group: "footwear", variant: `${l} Footwear`, leaves: foot(d) }],
});
const TABLES = [WOMEN, men("men", "mens", "Men"), men("unisex", "unisex", "Unisex"), kids("kids-boys", "boys", "Boys"), kids("kids-girls", "girls", "Girls"), kids("kids-unisex", "kids", "Kids")];
const DEPTS = ["men", "women", "unisex", "kids-boys", "kids-girls", "kids-unisex"] as const;

export const CAMPER: BrandSeed = {
  brandKey: BRAND,
  brandName: "Camper",
  charts: TABLES.flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [],
    gaps: [
      { leaves: DEPTS.flatMap((d) => (["top", "bottom", "full-body", "outerwear"] as const).flatMap((c) => leafKeysFor(d, c))), reason: "Camper is a footwear brand; no apparel size table." },
      { leaves: DEPTS.flatMap((d) => leafKeysFor(d, "footwear").filter((l) => l.endsWith(":sock"))), reason: "Sock column maps shoe sizes to S/M/L only (no measurement)." },
    ],
  },
  unmodelledTables: [],
  sourcesChecked: [
    { url: W_URL, result: "Women EU 35-44 foot length cm ranges, US, UK, sock S/M/L." },
    { url: M_URL, result: "Men EU 37-51 foot length cm ranges, US, UK." },
    { url: K_URL, result: "Kids EU 17-42 (plus a misprinted first row) foot length cm ranges." },
  ],
};
