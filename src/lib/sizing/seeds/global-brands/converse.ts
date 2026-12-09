import { leafKeysFor, type PersonaCategoryId, type PersonaDepartmentId } from "@/modules/store/mapping/persona-taxonomy";
import type { Audience } from "@/lib/sizing/keys";
import { tableCharts, type BrandSeed, type OfficialTable, type TableScope } from "../build";
import type { SeedBound } from "../types";

/**
 * Converse (UK), transcribed from the brand's own "Converse Size Guide" pages (captured 2026-12-06):
 *
 *   https://www.converse.com/uk/en/size-chart-guide?id=<men | men-tops | men-bottoms | women-tops |
 *     women-bottoms | women-shoes | kids-tops | kids-shoes>&modal=false
 *
 * Apparel tables print cm ranges per size (adult tops chest/bust-waist-hips; bottoms waist-hips); kids'
 * tables print a height range and one chest/waist/hips value per size. Shoe tables print foot LENGTH (CM)
 * per size: Chuck Taylor All Star (US Men / US Women / UK / EU), Women's Chuck Taylor (platform styles)
 * and Kids' Sneakers (US C/Y, UK, EU).
 */

const BRAND = "converse";
const U = (id: string) => `https://www.converse.com/uk/en/size-chart-guide?id=${id}&modal=false`;
const p = (...xs: (number | null)[]): SeedBound[] => xs.map((x) => (x === null ? null : ([x, x] as [number, number])));
const drop = /:(bra|swim-top|swim-bottom|swim-short|swimsuit|kaftan|thobe|suit|sleep-top|sleep-bottom|sleepwear-set|sleepsuit|bathrobe|sock)$/;
const K = (d: PersonaDepartmentId, c: PersonaCategoryId) => leafKeysFor(d, c).filter((l) => !drop.test(l));
const GROUP = { top: "tops", bottom: "bottoms", "full-body": "dresses", outerwear: "outerwear", footwear: "footwear" } as const;
const sc = (d: PersonaDepartmentId, n: string, cats: (keyof typeof GROUP)[]): TableScope[] => cats.map((c) => ({ group: GROUP[c], variant: n, leaves: K(d, c) }));
const t = (id: string, title: string, page: string, audience: Audience, o: Pick<OfficialTable, "sizes" | "aliases" | "bounds" | "notes" | "points">, s: TableScope[]): OfficialTable => ({
  brandKey: BRAND, sourceTableId: id, title, url: U(page), audience,
  verification: { verifiedAt: "2026-12-06", status: "verified", locale: "en-GB", evidenceLocator: `converse.com/uk size-chart-guide?id=${page}, '${title}' (evidence/converse/conv3-${page}.txt)` },
  ...o, scopes: s,
});

const MEN_TOPS = t("mens-tops", "Men's Tops Size Chart", "men-tops", "mens", {
  sizes: ["XS", "S", "M", "L", "XL", "XXL"],
  bounds: { chest: [[84, 89], [90, 97], [98, 105], [106, 112], [113, 123], [124, 132]], waist: [[63.5, 70], [71, 77], [78, 85], [86, 93], [94, 103], [104, 112]], hip: [[82.5, 88], [89, 96], [97, 104], [105, 111], [112, 122.5], [123.5, 131]] },
}, sc("men", "Men Tops", ["top", "outerwear", "full-body"]));

const MEN_BOTTOMS = t("mens-bottoms", "Men's Bottoms Size Chart", "men-bottoms", "mens", {
  sizes: ["28", "29", "30", "31", "32", "33", "34", "36", "38", "40", "42", "44"],
  aliases: { alpha: ["XS", "XS", "S", "S", "M", "M", "L", "L", "XL", "XL", "XXL", "XXL"] },
  bounds: {
    waist: [[64, 66], [66, 68], [71, 73], [71, 73], [78, 81], [81, 84], [86, 89], [89, 91], [94, 96], [97, 102], [104, 107], [109, 112]],
    hip: [[82, 85], [85, 88], [90, 93], [90, 93], [98, 100], [100, 103], [105, 108], null, [113, 115], [118, 121], [123, 126], [128, 131]],
  },
  notes: ["Sizes are NUMERIC SIZE (US) waist; alpha column kept as alias. 30 and 31 print identical ranges (as printed). Size 36 hips prints '108-11' (truncated) and is dropped; no inch value captured."],
}, sc("men", "Men Bottoms", ["bottom"]));

const WOMEN_TOPS = t("womens-tops", "Women's Tops Size Chart", "women-tops", "womens", {
  sizes: ["XXS", "XS", "S", "M", "L", "XL", "XXL"],
  bounds: { chest: [[74, 78], [79, 83], [84, 88], [89, 93], [94, 98], [99, 103], [104, 108]], waist: [[61, 63], [63.5, 65.5], [66, 69], [70, 74], [75, 79], [80, 83.5], [84, 87]], hip: [[80, 84], [85, 89], [90, 94], [95, 99], [100, 104], [105, 109], [110, 114]] },
  notes: ["Bust stored as chest."],
}, sc("women", "Women Tops", ["top", "outerwear", "full-body"]));

const WOMEN_BOTTOMS = t("womens-bottoms", "Women's Bottoms Size Chart", "women-bottoms", "womens", {
  sizes: ["XXS", "XS", "S", "M", "L", "XL", "XXL"],
  aliases: { us: [["0", "1"], ["1", "2"], ["3", "4", "5"], ["7", "8", "9"], ["11", "12", "13"], "15", "16"] },
  bounds: { waist: [[61, 63], [63.5, 65.5], [66, 69], [70, 74], [75, 79], [80, 83.5], [84, 87]], hip: [[80, 84], [85, 89], [90, 94], [95, 99], [100, 104], [105, 109], [110, 114]] },
  notes: ["US numeric printed as ranges (0-1, 1-2, 3-5, 7-9, 11-13, 15, 16); stored as the listed values."],
}, sc("women", "Women Bottoms", ["bottom"]));

const kidApparel = (id: string, title: string, audience: Audience, sizes: string[], alpha: string[], b: OfficialTable["bounds"], s: TableScope[]) =>
  t(id, title, "kids-tops", audience, { sizes, aliases: { alpha }, points: true, bounds: b, notes: ["Numeric size primary, alpha kept as alias. Height printed as a range; chest/waist/hips as one value."] }, s);
const OLDER_BOYS = kidApparel("older-boys", "Older Kids' (Boys') Size Chart", "boys", ["8", "10", "12", "14", "16", "18", "20"], ["S", "M", "M", "L", "L", "XL", "XL"], {
  height: [[128, 131], [131, 137], [137, 145], [145, 152], [152, 160], [160, 165], [165, 170]],
  chest: p(68.5, 71, 75, 79, 82.5, 86.5, 90), waist: p(61, 63.5, 66, 68.5, 71, 73.5, 76), hip: p(68.5, 71, 76, 81, 86.5, 90, 94),
}, sc("kids-boys", "Older Boys", ["top", "bottom", "full-body", "outerwear"]));
const OLDER_GIRLS = kidApparel("older-girls", "Older Kids' (Girls') Size Chart", "girls", ["7", "8", "10", "12", "14", "16"], ["S", "M", "M", "L", "L", "XL"], {
  height: [[128, 133.5], [133.5, 140], [140, 147], [147, 155], [155, 162.5], [162.5, 170]],
  chest: p(66, 68.5, 72.5, 76, 80, 84), waist: p(57, 58.5, 61, 63.5, 66, 68.5), hip: p(70, 72.5, 76, 81.5, 86.5, 91.5),
}, sc("kids-girls", "Older Girls", ["top", "bottom", "full-body", "outerwear"]));
const YOUNG_B: OfficialTable["bounds"] = { height: [[96, 104], [104, 110], [110, 116], [116, 122]], chest: p(56, 58.5, 61, 63), waist: p(53.5, 54.5, 56, 57), hip: p(58.5, 61, 63.5, 65.5) };
const YOUNGER = (["kids-boys", "kids-girls", "kids-unisex"] as const).map((d) =>
  kidApparel(`younger-kids-${d}`, "Younger Kids' Size Chart", d === "kids-boys" ? "boys" : d === "kids-girls" ? "girls" : "kids", ["4", "5", "6", "6x/7"], ["S", "M", "L", "XL"], YOUNG_B,
    sc(d, `Younger ${d === "kids-boys" ? "Boys" : d === "kids-girls" ? "Girls" : "Kids"}`, ["top", "bottom", "full-body", "outerwear"])));

const CTAS_US_M = ["3", "3.5", "4", "4.5", "5", "5.5", "6", "6.5", "7", "7.5", "8", "8.5", "9", "9.5", "10", "10.5", "11", "11.5", "12", "13", "14", "15"];
const CTAS_EU = ["35", "36", "36.5", "37", "37.5", "38", "39", "39.5", "40", "41", "41.5", "42", "42.5", "43", "44", "44.5", "45", "46", "46.5", "48", "49", "50"];
const CTAS_LEN = p(22, 22.5, 23, 23.5, 24, 24.5, 24.5, 25, 25.5, 26, 26.5, 27, 27.5, 28, 28.5, 29, 29.5, 30, 30.5, 31.5, 32, 33);
const ctas = (d: "men" | "unisex", audience: Audience, n: string) => t(`ctas-${d}`, "Chuck Taylor All Star Size Chart", "men", audience, {
  sizes: CTAS_US_M, aliases: { uk: CTAS_US_M, eu: CTAS_EU }, points: true, bounds: { foot_length: CTAS_LEN },
  notes: ["Sizes are US MEN (UK prints the same numbers); US WOMEN = US MEN + 2 is not stored. 'These sneakers run large. We recommend going a half size down.' LENGTH (CM) stored as foot length."],
}, sc(d, `${n} Chuck Taylor All Star`, ["footwear"]));
const WOMEN_SHOES = t("womens-chuck", "Women's Chuck Taylor Size Chart", "women-shoes", "womens", {
  sizes: ["5", "5.5", "6", "6.5", "7", "7.5", "8", "8.5", "9", "9.5", "10", "10.5", "11", "11.5", "12", "12.5", "13", "13.5"],
  aliases: {
    uk: ["3", "3.5", "4", "4.5", "5", "5.5", "6", "6.5", "7", "7.5", "8", "8.5", "9", "9.5", "10", "10.5", "11", "11.5"],
    eu: ["35", "36", "36.5", "37", "37.5", "38", "39", "39.5", "40", "41", "41.5", "42", "42.5", "43", "44", "44.5", "45", "46"],
  },
  points: true,
  bounds: { foot_length: p(22, 22.5, 23, 23.5, 24, 24.5, 24.5, 25, 25.5, 26, 26.5, 27, 27.5, 28, 28.5, 29, 29.5, 30) },
  notes: ["Sizes are US WOMEN. Covers Chuck Taylor Platform, Lift and Lugged; 'These shoes run large. We recommend going a half size down.'"],
}, sc("women", "Women Chuck Taylor", ["footwear"]));
const KID_SHOE_SIZES = ["10C", "10.5C", "11C", "11.5C", "12C", "12.5C", "13C", "13.5C", "1Y", "1.5Y", "2Y", "2.5Y", "3Y", "3.5Y", "4Y", "4.5Y", "5Y", "5.5Y", "6Y"];
const KID_EU = ["26", "27", "28", "28.5", "29", "30", "31", "31.5", "32", "33", "33.5", "34", "35", "35.5", "36", "37", "37.5", "38", "38.5"];
const KID_LEN = p(16.9, 17.3, 17.7, 18.2, 18.6, 19, 19.4, 19.8, 20.3, 20.7, 21.1, 21.5, 22, 22.4, 22.8, 23.2, 23.6, 24.1, 24.5);
const kidShoes = (d: "kids-boys" | "kids-girls" | "kids-unisex", audience: Audience, n: string) => t(`kids-sneakers-${d}`, "Kids' Sneakers Size Chart", "kids-shoes", audience, {
  sizes: KID_SHOE_SIZES, aliases: { eu: KID_EU }, points: true, bounds: { foot_length: KID_LEN },
  notes: ["Sizes are US (C = child, Y = youth). UK column restarts at 1 after 13.5 and is not stored."],
}, sc(d, `${n} Sneakers`, ["footwear"]));

const TABLES = [
  MEN_TOPS, MEN_BOTTOMS, WOMEN_TOPS, WOMEN_BOTTOMS, OLDER_BOYS, OLDER_GIRLS, ...YOUNGER,
  ctas("men", "mens", "Men"), ctas("unisex", "unisex", "Unisex"), WOMEN_SHOES,
  kidShoes("kids-boys", "boys", "Boys"), kidShoes("kids-girls", "girls", "Girls"), kidShoes("kids-unisex", "kids", "Kids"),
];
const DEPTS = ["men", "women", "unisex", "kids-boys", "kids-girls", "kids-unisex"] as const;
const claimed = new Set(TABLES.flatMap((x) => x.scopes.flatMap((s) => s.leaves)));
const rest = DEPTS.flatMap((d) => (["top", "bottom", "full-body", "outerwear", "footwear"] as const).flatMap((c) => leafKeysFor(d, c))).filter((l) => !claimed.has(l));

export const CONVERSE: BrandSeed = {
  brandKey: BRAND,
  brandName: "Converse",
  charts: TABLES.flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [],
    gaps: [{ leaves: rest, reason: "No unisex apparel chart; socks have a separate non-body table; no swimwear, sleepwear or bra chart; no suit/thobe/kaftan range." }],
  },
  unmodelledTables: [],
  sourcesChecked: [
    { url: U("men"), result: "Chuck Taylor All Star: US Men/US Women/UK/EU with length (cm and in)." },
    { url: U("men-tops"), result: "Men's tops XS-XXL chest/waist/hips cm ranges." },
    { url: U("men-bottoms"), result: "Men's bottoms 28-44 (XS-XXL) waist/hips." },
    { url: U("women-tops"), result: "Women's tops XXS-XXL bust/waist/hips." },
    { url: U("women-bottoms"), result: "Women's bottoms XXS-XXL (US 0-16) waist/hips." },
    { url: U("women-shoes"), result: "Women's Chuck Taylor (platforms) US Women/UK/EU/length." },
    { url: U("kids-tops"), result: "Older Kids' Boys 8-20, Girls 7-16, Younger Kids' 4-6x/7: height/chest/waist/hips (same on kids-bottoms)." },
    { url: U("kids-shoes"), result: "Kids' Sneakers 10C-6Y US/UK/EU/length." },
    { url: U("baby-shoes"), result: "No table rendered." },
    { url: "https://www.converse.com/size-chart", result: "403 to curl; country selector / 404 in browser." },
  ],
};
