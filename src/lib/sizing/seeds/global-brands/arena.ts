import { leafKeysFor, type PersonaDepartmentId } from "@/modules/store/mapping/persona-taxonomy";
import type { Audience } from "@/lib/sizing/keys";
import type { SizingGroup } from "@/lib/sizing/measurements";
import { tableCharts, type BrandSeed, type OfficialTable } from "../build";
import { exact, type SeedBound } from "../types";

/**
 * arena, transcribed from the brand's own size guide (captured 2026-12-06):
 *
 *   https://www.arenasport.com/en_row/size-guide/women
 *   https://www.arenasport.com/en_row/size-guide/men
 *
 * Each section is an anchored block (#race-suits, #swimwear, #rulebreaker, #plus-size, #sportswear, #unisex,
 * #fitness-bra, #underwear on women; #race-suits, #swimwear, #beachwear-non-elasticated, #sportswear on men) holding a
 * "BODY MEASUREMENTS" table (cm) and a "SIZE CHART" conversion. Tables were labelled from the section anchor/H2 that
 * precedes them in DOM order. The size-guide hub lists Women and Men only (no kids guide).
 * Evidence: evidence/arena/sec-women.json, sec-men.json, sec.txt
 */

const BRAND = "arena";
const W_URL = "https://www.arenasport.com/en_row/size-guide/women";
const M_URL = "https://www.arenasport.com/en_row/size-guide/men";
const VER = (who: string, sec: string) => ({ verifiedAt: "2026-12-06", status: "verified" as const, locale: "en", evidenceLocator: `arenasport.com/en_row/size-guide/${who} ${sec} BODY MEASUREMENTS table (evidence/arena/sec-${who}.json)` });
const R = (rows: string[]): SeedBound[] => rows.map((r) => { const [a, b] = r.split("-").map(Number); return [a, b] as const; });
const L = (d: PersonaDepartmentId, c: "top" | "bottom" | "full-body" | "outerwear", subs: string[]) => leafKeysFor(d, c).filter((l) => subs.includes(l.split(":")[2]));
const G: Record<string, SizingGroup> = { top: "tops", bottom: "bottoms", "full-body": "dresses", outerwear: "outerwear" };
const sc = (d: PersonaDepartmentId, variant: string, spec: Partial<Record<"top" | "bottom" | "full-body" | "outerwear", string[]>>) =>
  (Object.entries(spec) as ["top" | "bottom" | "full-body" | "outerwear", string[]][]).map(([c, subs]) => ({ group: G[c], variant, leaves: L(d, c, subs) })).filter((s) => s.leaves.length);
const TORSO = "TORSO LOOP column is not stored (no Persona measurement).";

// ---- Women
const W_RACE: OfficialTable = {
  brandKey: BRAND, sourceTableId: "women-race-suits", title: "RACE SUITS — Body measurements", url: W_URL, audience: "womens", verification: VER("women", "#race-suits"),
  sizes: ["28", "30", "32", "34", "36", "38", "40"],
  aliases: { it: ["32", "34", "36", "38", "40", "42", "44"], de: ["26", "28", "30", "32", "34", "36", "38"], uk: ["22", "24", "26", "28", "30", "32", "34"], us: ["22", "24", "26", "28", "30", "32", "34"], au: ["0", "2", "4", "6", "8", "10", "12"] },
  bounds: { chest: R(["78-84", "84-89", "89-94", "94-98", "98-102", "102-106", "106-108"]), waist: R(["62-66", "66-70", "70-74", "74-78", "78-82", "82-86", "86-88"]), hip: R(["80-85", "85-90", "90-95", "95-100", "100-105", "105-110", "110-115"]) },
  notes: ["Sizes International (= France); IT/DE/UK/US/AU aliases.", "Full bust stored as chest.", TORSO],
  scopes: sc("women", "Women Race Suits", { "full-body": ["swimsuit"] }),
};
const W_SWIM: OfficialTable = {
  brandKey: BRAND, sourceTableId: "women-swimwear", title: "SWIMWEAR, BEACHWEAR AND SHAPING SWIMWEAR — Body measurements", url: W_URL, audience: "womens", verification: VER("women", "#swimwear"),
  sizes: ["32", "34", "36", "38", "40", "42", "44", "46", "48", "50", "52", "54"],
  aliases: { it: ["36", "38", "40", "42", "44", "46", "48", "50", "52", "54", "56", "58"], de: ["30", "32", "34", "36", "38", "40", "42", "44", "46", "48", "50", "52"], uk: ["26", "28", "30", "32", "34", "36", "38", "40", "42", "44", "46", "48"], us: ["26", "28", "30", "32", "34", "36", "38", "40", "42", "44", "46", "48"] },
  bounds: { chest: exact([75, 80, 85, 90, 95, 100, 105, 110, 115, 120, 125, 130]), waist: exact([58, 63, 65, 70, 75, 80, 85, 90, 95, 100, 105, 110]), hip: exact([87, 88, 90, 95, 100, 105, 110, 115, 120, 125, 130, 135]), height: exact([163, 165, 166, 168, 170, 172, 174, 176, 178, 178, 178, 180]) },
  points: true,
  notes: ["Sizes International (= France); IT/DE/UK/US aliases. AU column (12-13*, 14-15*, 6...24) not stored.", "Full bust stored as chest; high bust not stored."],
  scopes: sc("women", "Women Swimwear & Beachwear", { top: ["swim-top"], bottom: ["swim-bottom"], "full-body": ["swimsuit", "dress", "kaftan"] }),
};
const W_PLUS: OfficialTable = {
  brandKey: BRAND, sourceTableId: "women-plus-size", title: "PLUS SIZE — Body measurements", url: W_URL, audience: "womens", verification: VER("women", "#plus-size"),
  applicability: { fitClass: "Plus" },
  sizes: ["1X", "2X", "3X"],
  aliases: { fr: ["50-52", "54-56", "58-60"], it: ["54-56", "58-60", "62-64"], de: ["48-50", "52-54", "56-58"], uk: ["44-46", "48-50", "52-54"], us: ["16W-18W", "20W-22W", "24W-26W"], au: ["20-22", "24-26", "28-30"] },
  bounds: { chest: R(["115-125", "125-135", "135-145"]), waist: R(["100-110", "110-120", "120-130"]), hip: R(["120-130", "130-140", "140-150"]) },
  notes: ["Plus-size swimwear; full bust stored as chest."],
  scopes: sc("women", "Women Plus Size Swimwear", { "full-body": ["swimsuit"] }).map((s) => ({ ...s, leaves: [] })),
};
const W_SPORT: OfficialTable = {
  brandKey: BRAND, sourceTableId: "women-sportswear", title: "SPORTSWEAR — Body measurements", url: W_URL, audience: "womens", verification: VER("women", "#sportswear"),
  sizes: ["3XS", "XXS", "XS", "S", "M", "L", "XL", "XXL"],
  aliases: { us: ["4XS", "3XS", "XXS", "XS", "S", "M", "L", "XL"] },
  bounds: { chest: exact([75, 80, 85, 90, 95, 100, 105, 110]), waist: exact([58, 63, 65, 70, 75, 80, 85, 90]), hip: exact([87, 88, 90, 95, 100, 105, 110, 115]), height: exact([163, 165, 166, 168, 170, 172, 174, 176]) },
  points: true, notes: ["Full bust stored as chest; high bust not stored. FR/IT/DE/UK print the same letters; US/AU shift one size down (US alias stored)."],
  scopes: sc("women", "Women Sportswear", { top: ["t-shirt", "shirt", "knit", "hoodie", "activewear-top"], bottom: ["trouser", "skirt", "short", "legging"], "full-body": ["jumpsuit", "set"], outerwear: ["jacket", "cardigan", "activewear-jacket"] }),
};
// ---- Unisex
const U_SPORT: OfficialTable = {
  brandKey: BRAND, sourceTableId: "unisex-sportswear", title: "SPORTSWEAR UNISEX — Body measurements", url: W_URL, audience: "unisex", verification: VER("women", "#unisex"),
  sizes: ["XS", "S", "M", "L", "XL", "XXL", "3XL"],
  aliases: { au: ["8", "10", "12", "14", "16", "18", "20"] },
  bounds: { chest: exact([90, 95, 100, 105, 110, 115, 120]), waist: exact([75, 80, 85, 90, 95, 100, 105]), hip: exact([90, 95, 100, 105, 110, 115, 120]), height: exact([168, 172, 178, 180, 182, 184, 186]) },
  points: true, notes: ["Full bust stored as chest."],
  scopes: sc("unisex", "Unisex Sportswear", { top: ["t-shirt", "shirt", "knit", "hoodie", "activewear-top"], bottom: ["trouser", "short", "activewear-bottom"], "full-body": ["set"], outerwear: ["jacket", "cardigan"] }),
};
// ---- Men
const M_RACE: OfficialTable = {
  brandKey: BRAND, sourceTableId: "men-race-suits", title: "RACE SUITS — Body measurements", url: M_URL, audience: "mens", verification: VER("men", "#race-suits"),
  sizes: ["55", "60", "65", "70", "75", "80", "85"],
  aliases: { it: ["36", "38", "40", "42", "44", "46", "48"], de: ["00", "0", "1", "2", "3", "4", "5"], uk: ["22", "24", "26", "28", "30", "32", "34"], us: ["22", "24", "26", "28", "30", "32", "34"], au: ["4", "6", "8", "10", "12", "14", "16"] },
  bounds: { waist: R(["65-70", "70-75", "75-80", "80-85", "85-90", "90-95", "95-100"]), hip: R(["80-85", "85-90", "90-95", "95-100", "100-105", "105-110", "110-115"]) },
  notes: ["Sizes International (= France); IT/DE/UK/US/AU aliases."],
  scopes: sc("men", "Men Race Suits", { bottom: ["swim-short"] }),
};
const M_SWIM: OfficialTable = {
  brandKey: BRAND, sourceTableId: "men-swimwear-elasticated", title: "SWIMWEAR AND BEACHWEAR (ELASTICATED) — Body measurements", url: M_URL, audience: "mens", verification: VER("men", "#swimwear"),
  sizes: ["65", "70", "75", "80", "85", "90", "95", "100", "105", "110"],
  aliases: { it: ["40", "42", "44", "46", "48", "50", "52", "54", "56", "58"], de: ["1", "2", "3", "4", "5", "6", "7", "8", "9", "10"], uk: ["26", "28", "30", "32", "34", "36", "38", "40", "42", "44"], us: ["26", "28", "30", "32", "34", "36", "38", "40", "42", "44"], au: ["8", "10", "12", "14", "16", "18", "20", "22", "24", "26"] },
  bounds: { chest: exact([84, 88, 90, 95, 100, 105, 110, 115, 120, 125]), waist: exact([69, 73, 75, 80, 85, 90, 95, 100, 105, 110]), hip: exact([84, 88, 90, 95, 100, 105, 110, 115, 120, 125]), height: exact([165, 166, 168, 172, 178, 180, 182, 184, 186, 188]) },
  points: true, notes: ["Sizes International (= France); IT/DE/UK/US/AU aliases."],
  scopes: sc("men", "Men Swimwear (Elasticated)", { bottom: ["swim-short"] }),
};
const M_BEACH: OfficialTable = {
  brandKey: BRAND, sourceTableId: "men-beachwear-non-elasticated", title: "BEACHWEAR (NON ELASTICATED) — Body measurements", url: M_URL, audience: "mens", verification: VER("men", "#beachwear-non-elasticated"),
  sizes: ["S", "M", "L", "XL", "XXL", "3XL"],
  aliases: { us: ["XS", "S", "M", "L", "XL", "XXL"] },
  bounds: { chest: exact([95, 100, 105, 110, 115, 120]), waist: exact([80, 85, 90, 95, 100, 105]), hip: exact([95, 100, 105, 110, 115, 120]), height: exact([172, 178, 180, 182, 184, 186]) },
  points: true, notes: ["US prints one letter smaller (alias stored); other systems print the same letters."],
  scopes: sc("men", "Men Beachwear (Non Elasticated)", { bottom: ["swim-short"] }),
};
const M_SPORT: OfficialTable = {
  brandKey: BRAND, sourceTableId: "men-sportswear", title: "SPORTSWEAR — Body measurements", url: M_URL, audience: "mens", verification: VER("men", "#sportswear"),
  sizes: ["XS", "S", "M", "L", "XL", "XXL", "3XL"],
  bounds: { chest: exact([90, 95, 100, 105, 110, 115, 120]), waist: exact([75, 80, 85, 90, 95, 100, 105]), hip: exact([90, 95, 100, 105, 110, 115, 120]), height: exact([168, 172, 178, 180, 182, 184, 186]) },
  points: true, notes: ["All systems print the same letters."],
  scopes: sc("men", "Men Sportswear", { top: ["t-shirt", "polo-shirt", "shirt", "knit", "hoodie", "activewear-top"], bottom: ["trouser", "short", "activewear-bottom"], "full-body": ["set"], outerwear: ["jacket", "cardigan", "activewear-jacket"] }),
};

const TABLES = [W_RACE, W_SWIM, W_PLUS, W_SPORT, U_SPORT, M_RACE, M_SWIM, M_BEACH, M_SPORT];
const claimed = new Set(TABLES.flatMap((t) => t.scopes.flatMap((s) => s.leaves)));
const ADULT = ["women", "men", "unisex"] as const;
const apparelGaps = ADULT.flatMap((d) => (["top", "bottom", "full-body", "outerwear"] as const).flatMap((c) => leafKeysFor(d, c))).filter((l) => !claimed.has(l));
const footGaps = ADULT.flatMap((d) => leafKeysFor(d, "footwear"));

const unmodelled = (sourceTableId: string, sourceTitle: string, audience: Audience, sizingCategory: SizingGroup, reason: string) => ({
  sourceTableId, sourceTitle, sourceUrl: W_URL, audience, sizingCategory, applicability: {}, decidingMeasurements: [], coversLeaves: [], expectedLabels: {},
  verification: VER("women", sourceTableId), state: "unsupported" as const, reason,
});

export const ARENA: BrandSeed = {
  brandKey: BRAND,
  brandName: "arena",
  charts: TABLES.flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [{ departments: ["kids-boys", "kids-girls", "kids-unisex"], reason: "arena's size-guide hub publishes Women and Men guides only; no kids body-measurement table." }],
    gaps: [
      { leaves: apparelGaps, reason: "No arena table for jeans, blazers, suits, thobes or sleepwear; bra/fitness-bra and underwear tables are lingerie (not carried in Persona)." },
      { leaves: footGaps, reason: "No footwear table in the arena size guide." },
    ],
  },
  unmodelledTables: [
    unmodelled("race-suits-powerskin-primo", "POWERSKIN PRIMO SIZE CHART", "womens", "dresses", "Product-specific race suit with LT (long torso) sizes whose bust/waist/hip ranges repeat across adjacent sizes (decided by torso loop, which has no Persona measurement)."),
    unmodelled("rulebreaker", "RULE BREAKER BIKINI", "womens", "dresses", "Single bikini line XXS-XL; last full-bust cell is misprinted ('98-10'), table left unstored."),
    unmodelled("fitness-bra", "FITNESS BRA", "womens", "tops", "Bra table (under bust / full bust); bras are not carried in Persona."),
    unmodelled("underwear", "UNDERWEAR (bra)", "womens", "tops", "Underwear bra sizes; not carried in Persona."),
    unmodelled("underwear-briefs", "UNDERWEAR (briefs, hips)", "womens", "bottoms", "Underwear briefs by hips; not carried in Persona."),
  ],
  sourcesChecked: [
    { url: "https://www.arenasport.com/en_row/size-guide", result: "Hub: Women and Men guides only." },
    { url: W_URL, result: "Race suits 28-40, Powerskin Primo (LT sizes), Swimwear/Beachwear/Shaping 32-54, Rule Breaker bikini XXS-XL, Plus size 1X-3X, Sportswear 3XS-XXL, Sportswear Unisex XS-3XL, Fitness bra, Underwear (bra + briefs)." },
    { url: M_URL, result: "Race suits 55-85, Swimwear & Beachwear elasticated 65-110, Beachwear non-elasticated S-3XL, Sportswear XS-3XL." },
  ],
};
