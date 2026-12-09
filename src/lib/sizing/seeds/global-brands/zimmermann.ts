import { leafKeysFor } from "@/modules/store/mapping/persona-taxonomy";
import { tableCharts, type BrandSeed, type OfficialTable } from "../build";
import { exact } from "../types";

/**
 * ZIMMERMANN, transcribed from the brand's own size guide page (captured 2026-12-06):
 *
 *   https://www.zimmermann.com/en-ae/size-chart   (footer "Size Guide"; same page on every locale)
 *
 * HTML tables: clothing size conversions (0P-4 to AU/UK/EU/US/IT/FR), CLOTHING - BODY MEASUREMENTS (bust/waist/
 * hips), DENIM - BODY MEASUREMENTS (24-32 waist/hip), SHOES - SIZE CONVERSIONS with foot length, KIDS - BODY
 * MEASUREMENTS (1-12 height/chest/waist/hip). CM shown by default. Evidence: evidence/zimmermann/*.txt
 */

const BRAND = "zimmermann";
const URL = "https://www.zimmermann.com/en-ae/size-chart";
const VER = (t: string) => ({ verifiedAt: "2026-12-06", status: "verified" as const, locale: "en-AE", evidenceLocator: `zimmermann.com size-chart page, '${t}' (evidence/zimmermann/*.txt)` });
const W = (c: "top" | "bottom" | "full-body" | "outerwear") => leafKeysFor("women", c);

const CLOTHING: OfficialTable = {
  brandKey: BRAND, sourceTableId: "women-clothing", title: "CLOTHING - BODY MEASUREMENTS", url: URL, audience: "womens", verification: VER("CLOTHING - BODY MEASUREMENTS"),
  sizes: ["0P", "0", "1", "2", "3", "4"],
  aliases: { uk: ["6P", "8", "10", "12", "14", "16"], eu: ["32P", "34", "36", "38", "40", "42"], us: ["2P", "4", "6", "8", "10", "12"] },
  bounds: { chest: exact([79, 84, 89, 94, 99, 104]), waist: exact([62, 65, 70, 75, 80, 85]), hip: exact([86, 91, 96, 101, 106, 111]) },
  points: true,
  notes: ["Bust stored as chest. Aliases from the size-conversion table (Australia = UK, Italy and France not stored)."],
  scopes: [
    { group: "tops", variant: "Women", leaves: W("top").filter((l) => !l.endsWith(":bra")) },
    { group: "bottoms", variant: "Women", leaves: W("bottom").filter((l) => !l.endsWith(":jean")) },
    { group: "dresses", variant: "Women", leaves: W("full-body") },
    { group: "outerwear", variant: "Women", leaves: W("outerwear") },
  ],
};
const DENIM: OfficialTable = {
  brandKey: BRAND, sourceTableId: "women-denim", title: "DENIM - BODY MEASUREMENTS", url: URL, audience: "womens", verification: VER("DENIM - BODY MEASUREMENTS"),
  sizes: ["24", "25", "26", "27", "28", "29", "30", "31", "32"],
  bounds: { waist: exact([60, 62.5, 65, 67.5, 70, 72.5, 75, 77.5, 80]), hip: exact([86, 88.5, 91, 93.5, 96, 98.5, 101, 103.5, 106]) },
  points: true,
  scopes: [{ group: "bottoms", variant: "Women Denim", leaves: ["women:bottom:jean"] }],
};
const SHOES: OfficialTable = {
  brandKey: BRAND, sourceTableId: "women-shoes", title: "SHOES - SIZE CONVERSIONS", url: URL, audience: "womens", verification: VER("SHOES - SIZE CONVERSIONS"),
  sizes: ["35", "36", "37", "38", "39", "40", "41"],
  aliases: { uk: ["2.5", "3", "4", "5", "6", "7", "8"], us: ["5.5", "6", "6.5", "7.5", "8", "9", "9.5"] },
  bounds: { foot_length: exact([22.6, 23.3, 24, 24.6, 25.3, 26, 26.6]) },
  points: true,
  notes: ["Sizes EU (Italy identical). Foot length (CM) row stored."],
  scopes: [{ group: "footwear", variant: "Women Shoes", leaves: leafKeysFor("women", "footwear").filter((l) => !l.endsWith(":sock")) }],
};
const KIDS: OfficialTable = {
  brandKey: BRAND, sourceTableId: "kids-girls", title: "KIDS - BODY MEASUREMENTS", url: URL, audience: "girls", verification: VER("KIDS - BODY MEASUREMENTS"),
  sizes: ["1", "2", "4", "6", "8", "10", "12"],
  bounds: { height: exact([84, 92, 108, 120, 130, 140, 150]), chest: exact([53, 56, 60, 64, 70, 76, 79]), waist: exact([52, 54, 56, 58, 60, 62, 64]), hip: exact([55, 58, 62, 66, 72, 78, 81]) },
  points: true,
  notes: ["'Kids sizing is approximately age equivalent.' ZIMMERMANN Kids is girlswear."],
  scopes: [
    { group: "tops", variant: "Girls", leaves: leafKeysFor("kids-girls", "top").filter((l) => !l.endsWith(":bra")) },
    { group: "bottoms", variant: "Girls", leaves: leafKeysFor("kids-girls", "bottom") },
    { group: "dresses", variant: "Girls", leaves: leafKeysFor("kids-girls", "full-body") },
    { group: "outerwear", variant: "Girls", leaves: leafKeysFor("kids-girls", "outerwear") },
  ],
};
const TABLES = [CLOTHING, DENIM, SHOES, KIDS];
const claimed = new Set(TABLES.flatMap((t) => t.scopes.flatMap((s) => s.leaves)));
const all = (["women", "kids-girls"] as const).flatMap((d) => (["top", "bottom", "full-body", "outerwear", "footwear"] as const).flatMap((c) => leafKeysFor(d, c)));

export const ZIMMERMANN: BrandSeed = {
  brandKey: BRAND,
  brandName: "ZIMMERMANN",
  charts: TABLES.flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [{ departments: ["men", "unisex", "kids-boys", "kids-unisex"], reason: "ZIMMERMANN is womenswear and girls' kidswear only." }],
    gaps: [{ leaves: all.filter((l) => !claimed.has(l)), reason: "Bras not carried; no sock or kids footwear table." }],
  },
  unmodelledTables: [],
  sourcesChecked: [{ url: URL, result: "Clothing conversions + body (bust/waist/hips) 0P-4; denim 24-32; shoes 35-41 with foot length; kids 1-12 body." }],
};
