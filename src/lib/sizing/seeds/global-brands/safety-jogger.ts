import { leafKeysFor } from "@/modules/store/mapping/persona-taxonomy";
import { tableCharts, type BrandSeed, type OfficialTable } from "../build";
import type { SeedBound } from "../types";

/**
 * Safety Jogger, transcribed from the brand's own size guide (captured 2026-12-06):
 *
 *   https://www.safetyjogger.com/en/eu/size-chart   (tabs Shoes / Workwear / Gloves)
 *
 * Shoes: Men, Men - Jump Sizes, Women, Women - Jump Sizes — EU/UK/US/KOR/JPN conversion rows only (no foot
 * measurement), so not stored. Workwear: men's tops chest XS-3XL, men's trousers EU 40-64 waist/hip/inside leg,
 * women's tops chest/hip XS-XL, women's trousers EU 32-50 waist/hip/inside leg (cm). Gloves: hand length/circ (mm).
 */

const BRAND = "safety_jogger";
const URL = "https://www.safetyjogger.com/en/eu/size-chart";
const VER = (t: string) => ({ verifiedAt: "2026-12-06", status: "verified" as const, locale: "en-EU", evidenceLocator: `safetyjogger.com size-chart, Workwear tab: ${t} (evidence/safety-jogger/*.txt)` });
const R = (...p: [number, number][]): SeedBound[] => p;
const NOTE = "Workwear size chart (body measurements, cm).";

const MEN_TOP: OfficialTable = {
  brandKey: BRAND, sourceTableId: "men-workwear-tops", title: "Workwear: Men tops (A. Chest)", url: URL, audience: "mens", verification: VER("men chest table"),
  sizes: ["XS", "S", "M", "L", "XL", "XXL", "3XL"],
  bounds: { chest: R([76, 86], [86, 94], [94, 102], [102, 110], [110, 118], [118, 128], [128, 140]) },
  notes: [NOTE],
  scopes: [
    { group: "tops", variant: "Men Workwear", leaves: leafKeysFor("men", "top").filter((l) => !l.endsWith(":sleep-top")) },
    { group: "outerwear", variant: "Men Workwear", leaves: leafKeysFor("men", "outerwear") },
  ],
};
const MEN_BOT: OfficialTable = {
  brandKey: BRAND, sourceTableId: "men-workwear-trousers", title: "Workwear: Men trousers (EU 40-64)", url: URL, audience: "mens", verification: VER("men trousers table"),
  sizes: ["40", "42", "44", "46", "48", "50", "52", "54", "56", "58", "60", "62", "64"],
  aliases: { uk: ["26", "28", "30", "32", "33", "34", "36", "38", "40", "42", "44", "46", "48"] },
  bounds: {
    waist: R([66, 70], [70, 74], [74, 78], [78, 82], [82, 86], [86, 90], [90, 94], [94, 99], [99, 105], [105, 110], [110, 114], [114, 119], [119, 124]),
    hip: R([82, 86], [86, 90], [90, 94], [94, 98], [98, 102], [102, 106], [106, 110], [110, 114], [114, 118], [118, 122], [122, 126], [126, 130], [130, 134]),
    inseam: R([77, 81], [77, 81], [78, 82], [79, 83], [80, 84], [81, 85], [82, 86], [83, 87], [84, 88], [84, 88], [84, 88], [84, 88], [84, 88]),
  },
  notes: [NOTE, "Sizes EU; UK alias; F-PT-CH-ES row not stored. 'E. Total length' (body height) prints only 7 values for 13 sizes and is not stored."],
  scopes: [{ group: "bottoms", variant: "Men Workwear", leaves: leafKeysFor("men", "bottom").filter((l) => !/:(swim-short|sleep-bottom)$/.test(l)) }],
};
const WOMEN_TOP: OfficialTable = {
  brandKey: BRAND, sourceTableId: "women-workwear-tops", title: "Workwear: Women tops (A. Chest, C. Hip)", url: URL, audience: "womens", verification: VER("women chest/hip table"),
  sizes: ["XS", "S", "M", "L", "XL"],
  bounds: { chest: R([74, 82], [82, 90], [90, 98], [98, 107], [107, 119]), hip: R([86, 92], [92, 98], [98, 104], [104, 112], [112, 122]) },
  notes: [NOTE],
  scopes: [
    { group: "tops", variant: "Women Workwear", leaves: leafKeysFor("women", "top").filter((l) => !/:(bra|swim-top|sleep-top)$/.test(l)) },
    { group: "outerwear", variant: "Women Workwear", leaves: leafKeysFor("women", "outerwear") },
  ],
};
const WOMEN_BOT: OfficialTable = {
  brandKey: BRAND, sourceTableId: "women-workwear-trousers", title: "Workwear: Women trousers (EU 32-50)", url: URL, audience: "womens", verification: VER("women trousers table"),
  sizes: ["32", "34", "36", "38", "40", "42", "44", "46", "48", "50"],
  aliases: { uk: ["4", "6", "8", "10", "12", "14", "16", "18", "20", "22"] },
  bounds: {
    waist: R([63, 66], [66, 69], [69, 72], [72, 76], [76, 80], [80, 84], [84, 88], [88, 92], [92, 98], [98, 104]),
    hip: R([86, 89], [89, 92], [92, 95], [95, 98], [98, 101], [101, 104], [104, 108], [108, 112], [112, 116], [116, 120]),
  },
  notes: [NOTE, "Sizes EU; UK alias. Inside leg (76-84 falling to 74-82) and partial Total length rows not stored."],
  scopes: [{ group: "bottoms", variant: "Women Workwear", leaves: ["women:bottom:trouser", "women:bottom:short"] }],
};
const TABLES = [MEN_TOP, MEN_BOT, WOMEN_TOP, WOMEN_BOT];
const claimed = new Set(TABLES.flatMap((t) => t.scopes.flatMap((s) => s.leaves)));
const all = (["men", "women"] as const).flatMap((d) => (["top", "bottom", "full-body", "outerwear", "footwear"] as const).flatMap((c) => leafKeysFor(d, c)));

export const SAFETY_JOGGER: BrandSeed = {
  brandKey: BRAND,
  brandName: "Safety Jogger",
  charts: TABLES.flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [{ departments: ["unisex", "kids-boys", "kids-girls", "kids-unisex"], reason: "Safety Jogger sizes Men and Women only; no kids range." }],
    gaps: [{ leaves: all.filter((l) => !claimed.has(l)), reason: "Shoe tables are size conversions only (EU/UK/US/KOR/JPN, no foot measurement); no full-body, swim, sleep, skirt/legging or bra chart." }],
  },
  unmodelledTables: [],
  sourcesChecked: [{ url: URL, result: "Shoes Men/Women (+jump sizes) conversion only; Workwear men chest, men trousers, women chest/hip, women trousers; Gloves 7-11 hand length/circumference." }],
};
