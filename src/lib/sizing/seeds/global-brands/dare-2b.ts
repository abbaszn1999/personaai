import { leafKeysFor, type PersonaCategoryId, type PersonaDepartmentId } from "@/modules/store/mapping/persona-taxonomy";
import type { Audience } from "@/lib/sizing/keys";
import { tableCharts, type BrandSeed, type OfficialTable, type TableScope } from "../build";
import type { SeedBound } from "../types";

/**
 * Dare 2b (UK), transcribed from the brand's own Size Guide page (captured 2026-12-06):
 *
 *   https://www.dare2b.com/size-guide/
 *
 * Accordions per audience (Mens / Womens / Kids), each with Chest, Waist, Accessories and Footwear & Socks
 * panels. Body tables print one value per size for core ranges and ranges for combined sizes, so all are
 * stored as points-capable. Footwear panels are UK/USA/EU conversions only. Evidence: table dump in order.
 */

const BRAND = "dare_2b";
const URL = "https://www.dare2b.com/size-guide/";
const drop = /:(bra|swim-top|swim-bottom|swim-short|swimsuit|kaftan|thobe|suit|sleep-top|sleep-bottom|sleepwear-set|sleepsuit|bathrobe|sock|activewear-top|activewear-bottom)$/;
const K = (d: PersonaDepartmentId, c: PersonaCategoryId) => leafKeysFor(d, c).filter((l) => !drop.test(l));
const GROUP = { top: "tops", bottom: "bottoms", "full-body": "dresses", outerwear: "outerwear", footwear: "footwear" } as const;
const sc = (d: PersonaDepartmentId, n: string, cats: (keyof typeof GROUP)[]): TableScope[] => cats.map((c) => ({ group: GROUP[c], variant: n, leaves: K(d, c) }));
const L = (group: TableScope["group"], variant: string, leaves: string[]): TableScope[] => [{ group, variant, leaves }];
const VER = (title: string) => ({ verifiedAt: "2026-12-06", status: "verified" as const, locale: "en-GB", evidenceLocator: `dare2b.com/size-guide, table '${title}' (evidence/dare-2b/size-guide.tables.txt)` });
type O = Pick<OfficialTable, "sizes" | "aliases" | "bounds" | "notes">;
const t = (id: string, title: string, audience: Audience, o: O, s: TableScope[]): OfficialTable => ({
  brandKey: BRAND, sourceTableId: id, title, url: URL, audience, verification: VER(title), points: true, ...o, scopes: s,
});
const v = (...xs: (number | [number | null, number])[]): SeedBound[] => xs.map((x) => (Array.isArray(x) ? x : [x, x]));

const MEN = [
  t("mens-tops", "Mens Jackets - Body Warmers - Mid Layers - T-Shirts", "mens", {
    sizes: ["XXS", "XS", "S", "M", "L", "XL", "XXL", "3XL", "4XL", "5XL"],
    aliases: { eu: ["44", "46", "48", "50", ["52", "54"], "56", ["58", "60"], "62", "64", "66"] },
    bounds: { chest: v(86, 92, 97, 102, 107, 112, 119, 127, 135, 142) },
  }, sc("men", "Men Jackets & Tops", ["top", "outerwear"])),
  t("mens-seamless-tee", "Mens Active Seamless T-Shirt", "mens", {
    sizes: ["S", "M", "L", "XL"], bounds: { chest: v([92, 97], 102, [107, 112], [112, 119]) },
  }, L("tops", "Men Active Seamless T-Shirt", ["men:top:activewear-top"])),
  t("mens-base-tops", "Mens Base Layers - Tops", "mens", {
    sizes: ["S", "M", "L", "XL/XXL"], bounds: { chest: v(97, 102, 107, [112, 127]) },
  }, L("tops", "Men Base Layers Tops", ["men:top:activewear-top"])),
  t("mens-trousers-waist", "Sizing for mens trousers sold by waist size", "mens", {
    sizes: ["XXS", "XS", "S", "M", "L", "XL", "XXL", "3XL", "4XL", "5XL"],
    aliases: { eu: ["44", "46", "48", "50", "52", "54", "56", "58", "60", "62"] },
    bounds: { waist: v(76, 81, 84, 86, 92, 97, 102, 107, 112, 117) },
    notes: ["Inside leg Short/Regular/Long = 30/32/34 in for all sizes (length fittings, not stored)."],
  }, L("bottoms", "Men Trousers", ["men:bottom:trouser", "men:bottom:jean"])),
  t("mens-shorts", "Mens Shorts with fixed waistband", "mens", {
    sizes: ["30", "32", "33", "34", "36", "38", "40", "42"],
    aliases: { eu: ["44", "46", "48", "50", "52", "54", "56", "58"], fr: ["38", "40", "42", "44", "46", "48", "50", "52"] },
    bounds: { waist: v(76, 81, 84, 86, 92, 97, 102, 107) },
    notes: ["Sizes are the inch waist (USA row identical)."],
  }, L("bottoms", "Men Shorts", ["men:bottom:short"])),
  t("mens-stretch-legwear", "Mens legwear with stretch waistband (baselayers that are not seamless)", "mens", {
    sizes: ["XXS", "XS", "S", "M", "L", "XL", "XXL", "3XL", "4XL", "5XL"],
    aliases: { eu: ["42", "44", "46", ["48", "50"], "52", "54", "56", "58", ["60", "62"], "64"] },
    bounds: { waist: v([69, 71], [74, 76], [79, 81], [84, 86], [89, 92], [94, 97], [99, 102], [104, 109], [112, 117], [119, 124]) },
  }, L("bottoms", "Men Stretch Waist Legwear", ["men:bottom:activewear-bottom"])),
  t("mens-active-tights", "Mens Active Tights", "mens", {
    sizes: ["XS/S", "M", "L", "XL"], bounds: { waist: v([76, 81], 86, 92, 97) },
  }, L("bottoms", "Men Active Tights", ["men:bottom:activewear-bottom"])),
  t("mens-seamless-pants", "Mens Seamless Body Base Pants", "mens", {
    sizes: ["S", "M", "L", "XL/XXL"], bounds: { waist: v(81, [84, 86.5], [92, 97], [102, 122]) },
  }, L("bottoms", "Men Seamless Base Pants", ["men:bottom:activewear-bottom"])),
];

const W_UK4 = ["6-8", "10", "12-14", "16-18"].map((x) => (x.includes("-") ? x.split("-") : x));
const WOMEN = [
  t("womens-tops", "Womens Jackets - Body Warmers - Fleeces - Shirts - Tee Shirts", "womens", {
    sizes: ["XXS", "XS", "S", "M", "L", "XL", "XXL", "3XL", "4XL", "5XL", "6XL", "7XL"],
    aliases: {
      uk: ["6", "8", "10", "12", "14", "16", "18", "20", "22", "24", "26", "28"], eu: ["32", "34", "36", "38", "40", "42", "44", "46", "48", "50", "52", "54"],
      fr: ["34", "36", "38", "40", "42", "44", "46", "48", "50", "52", "54", "56"], it: ["38", "40", "42", "44", "46", "48", "50", "52", "54", "56", "58", "60"],
      us: ["2", "4", "6", "8", "10", "12", "14", "16", "18", "20", "22", "24"],
    },
    bounds: { chest: v(76, 81, 86, 91, 97, 102, 107, 112, 120, 125, 130, 135) },
    notes: ["Bust stored as chest."],
  }, sc("women", "Women Jackets & Tops", ["top", "outerwear", "full-body"])),
  t("womens-seamless-swim", "Womens Seamless Tops & Swimwear", "womens", {
    sizes: ["XS", "S", "M", "L"], aliases: { uk: W_UK4 }, bounds: { chest: v([76, 81], 86, [89, 97], [99, 107]) }, notes: ["Bust stored as chest."],
  }, [...L("tops", "Women Seamless Tops & Swimwear", ["women:top:activewear-top", "women:top:swim-top"]), ...L("dresses", "Women Seamless Tops & Swimwear", ["women:full-body:swimsuit"])]),
  t("womens-base-tops", "Womens Base Layer - Tops", "womens", {
    sizes: ["XS", "S", "M", "L/XL"], bounds: { chest: v([76, 81], 86.5, [89, 97], [99, 107]) }, notes: ["Bust stored as chest."],
  }, L("tops", "Women Base Layer Tops", ["women:top:activewear-top"])),
  t("womens-trousers", "Womens Trousers", "womens", {
    sizes: ["XXS", "XS", "S", "M", "L", "XL", "XXL", "3XL", "4XL", "5XL", "6XL", "7XL"],
    aliases: { uk: ["6", "8", "10", "12", "14", "16", "18", "20", "22", "24", "26", "28"], eu: ["32", "34", "36", "38", "40", "42", "44", "46", "48", "50", "52", "54"] },
    bounds: { waist: v(61, 63.5, 68.5, 74, 79, 84, 91, 96, 104, 109, 114, 120) },
    notes: ["Inside leg Short/Regular/Long = 29/31/33 in for all sizes (not stored)."],
  }, L("bottoms", "Women Trousers", ["women:bottom:trouser", "women:bottom:jean", "women:bottom:skirt"])),
  t("womens-leggings", "Womens Leggings - Shorts - Skorts - Overtrousers", "womens", {
    sizes: ["XS", "S", "M", "L"], aliases: { uk: W_UK4 }, bounds: { waist: v([61, 63.5], 68.5, [74, 79], [84, 91]) },
  }, L("bottoms", "Women Leggings, Shorts & Skorts", ["women:bottom:legging", "women:bottom:short", "women:bottom:swim-bottom"])),
  t("womens-base-pants", "Womens Base Layer - Pants", "womens", {
    sizes: ["XS", "S", "M", "L/XL"], bounds: { waist: v([61, 66], 68.5, [74, 79], [84, 91]) },
  }, L("bottoms", "Women Base Layer Pants", ["women:bottom:legging"])),
];

const KID_SIZES = ["2 Years", "3-4 Years", "5-6 Years", "7-8 Years", "9-10 Years", "11-12 Years", "13 Years", "14 Years", "15-16 Years"];
const KID_EU = ["92", "104", "116", "128", "140", "152", "158", "164", ["170", "176"]];
const KID_H = v(92, [98, 104], [110, 116], [122, 128], [135, 140], [146, 152], [152, 158], [158, 164], [170, 176]);
const boys: O = { sizes: KID_SIZES, aliases: { eu: KID_EU }, bounds: { height: KID_H, chest: v([53, 55], [55, 57], [59, 61], [63, 67], [69, 73], [75, 79], [79, 83], [83, 85], [87, 89]), waist: v([52, 53], [53, 54], [55, 57], [58, 60], [61, 64], 66, 68, 70, [71, 74]) } };
const girls: O = { sizes: KID_SIZES, aliases: { eu: KID_EU }, bounds: { height: KID_H, chest: v([53, 55], [55, 57], [59, 61], [63, 67], [69, 73], [74, 77], [77, 79], [81, 83], [85, 87]), waist: v([52, 53], [53, 54], [55, 57], [58, 60], [60, 62], 64, 66, 68, [69, 71]) } };
const KD = [["kids-boys", "boys", "Boys"], ["kids-girls", "girls", "Girls"], ["kids-unisex", "kids", "Kids"]] as const;
const kidCats = ["top", "bottom", "full-body", "outerwear"] as const;
const KIDS = [
  t("kids-unisex-boys-boys", "Unisex / Boys", "boys", boys, sc("kids-boys", "Boys", [...kidCats])),
  t("kids-unisex-boys-unisex", "Unisex / Boys", "kids", boys, sc("kids-unisex", "Kids Unisex", [...kidCats])),
  t("kids-girls", "Girls", "girls", girls, sc("kids-girls", "Girls", [...kidCats])),
  ...KD.map(([d, a, n]) => t(`infants-${d}`, "Infants", a, {
    sizes: ["6-12 Months", "12-18 Months", "18-24 Months", "24-36 Months", "36-48 Months", "48-60 Months"],
    aliases: { eu: ["80", "86", "92", "98", "104", "110"] },
    bounds: { height: v([74, 80], [80, 86], [86, 92], [92, 98], [98, 104], [104, 110]) },
  }, sc(d, `${n} Infants`, [...kidCats]))),
  ...KD.map(([d, a, n]) => t(`kids-snowsuits-${d}`, "Kids Snowsuits", a, {
    sizes: ["0-6 Months", "9-12 Months", "12-18 Months", "18-24 Months", "24-36 Months", "36-48 Months"],
    bounds: { height: v([null, 68], [68, 75], [75, 83], [83, 88], [88, 98], [98, 104]) },
  }, L("outerwear", `${n} Snowsuits`, leafKeysFor(d, "outerwear").filter((l) => l.endsWith(":snowsuit"))))),
].filter((x) => x.scopes.every((s) => s.leaves.length > 0));

const TABLES = [...MEN, ...WOMEN, ...KIDS];
const DEPTS = ["men", "women", "kids-boys", "kids-girls", "kids-unisex"] as const;
const claimed = new Set(TABLES.flatMap((x) => x.scopes.flatMap((s) => s.leaves)));
const rest = DEPTS.flatMap((d) => (["top", "bottom", "full-body", "outerwear", "footwear"] as const).flatMap((c) => leafKeysFor(d, c))).filter((l) => !claimed.has(l));
const un = (id: string, title: string, audience: Audience, cat: "tops" | "bottoms" | "footwear", reason: string) => ({
  sourceTableId: id, sourceTitle: title, sourceUrl: URL, audience, sizingCategory: cat, applicability: {}, decidingMeasurements: [], coversLeaves: [], expectedLabels: {}, verification: VER(title), state: "unsupported" as const, reason,
});

export const DARE_2B: BrandSeed = {
  brandKey: BRAND,
  brandName: "Dare 2b",
  charts: TABLES.flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [{ departments: ["unisex"], reason: "Adult guides are Mens or Womens only (unisex appears only for gloves)." }],
    gaps: [{ leaves: rest, reason: "Footwear tables are UK/USA/EU conversions only (no foot measurement); socks are shoe-size bands; bras not carried; no sleepwear, men's full-body or suit range." }],
  },
  unmodelledTables: [
    un("footwear", "Mens / Womens / Kids Footwear", "unisex", "footwear", "UK/USA/EU conversion only."),
    un("mens-overtrousers", "Overtrousers", "mens", "bottoms", "Inch-only waist ranges XXS-4XL (26-28 ... 50-52 in) on the same alpha labels as the main trouser table, so it cannot be told apart from it on a shared leaf."),
    un("bras", "Womens Seamless Bra / Womens Bra", "womens", "tops", "Bras are not carried in Persona."),
    un("kids-2-piece", "Kids 2-Piece", "kids", "tops", "Height bands for baby 2-piece sets, overlapping the Infants table; not stored."),
    un("kids-base-layers", "Kids - Base Layers", "kids", "tops", "S/M/L mapped to age and EU height codes only."),
    un("accessories", "Gloves / Hats / Socks / Overshoes", "unisex", "footwear", "Accessories with no Persona leaf."),
  ],
  sourcesChecked: [{ url: URL, result: "Mens: 3 chest + 7 waist/leg tables; Womens: 5 bust + 4 waist/leg tables; Kids: Unisex/Boys, Girls, Infants, Base Layers, Snowsuits, 2-Piece; footwear conversions; accessories." }],
};
