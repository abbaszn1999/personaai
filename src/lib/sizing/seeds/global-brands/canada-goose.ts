import { leafKeysFor, type PersonaCategoryId, type PersonaDepartmentId } from "@/modules/store/mapping/persona-taxonomy";
import type { Audience } from "@/lib/sizing/keys";
import { tableCharts, type BrandSeed, type OfficialTable, type TableScope } from "../build";
import type { SeedBound } from "../types";

/**
 * Canada Goose, transcribed from the "SIZE & FIT" / "FIND YOUR SIZE" tables embedded in the brand's own
 * product pages (canadagoose.com/en-ca, captured 2026-12-06). Every PDP of a category prints the same table:
 *
 *   Men's apparel:   /products/langford-parka-2052m (same on /products/rove-jogger-1287m)
 *   Women's apparel: /products/cypress-puffer-2239l
 *   Men's shoes:     /products/keystone-boot-1044m      Women's shoes: /products/vista-boot-7678w
 *   Kids (2-7):      /products/kids-snowy-owl-parka-4576k (same table on /products/baby-lamb-snowsuit-4577b)
 *   Youth (XS-XL):   /products/youth-crofton-hoodie-5460y
 *
 * Apparel tables print cm ranges with an inch twin; shoe tables print one foot length per size.
 */

const BRAND = "canada_goose";
const BASE = "https://www.canadagoose.com/en-ca/products/";
const p = (...xs: number[]): SeedBound[] => xs.map((x) => [x, x] as [number, number]);
const drop = /:(bra|swim-top|swim-bottom|swim-short|swimsuit|kaftan|thobe|suit|sleep-top|sleep-bottom|sleepwear-set|sleepsuit|bathrobe|sock)$/;
const K = (d: PersonaDepartmentId, c: PersonaCategoryId) => leafKeysFor(d, c).filter((l) => !drop.test(l));
const GROUP = { top: "tops", bottom: "bottoms", "full-body": "dresses", outerwear: "outerwear", footwear: "footwear" } as const;
const sc = (d: PersonaDepartmentId, n: string, cats: (keyof typeof GROUP)[]): TableScope[] => cats.map((c) => ({ group: GROUP[c], variant: n, leaves: K(d, c) }));
const t = (id: string, title: string, slug: string, audience: Audience, ev: string, o: Pick<OfficialTable, "sizes" | "aliases" | "bounds" | "notes" | "points">, s: TableScope[]): OfficialTable => ({
  brandKey: BRAND, sourceTableId: id, title, url: BASE + slug, audience,
  verification: { verifiedAt: "2026-12-06", status: "verified", locale: "en-CA", evidenceLocator: `canadagoose.com/en-ca PDP 'SIZE & FIT' table, '${title}' (evidence/canada-goose/${ev})` },
  ...o, scopes: s,
});

type O = Pick<OfficialTable, "sizes" | "aliases" | "bounds" | "notes" | "points">;
const MEN: O = {
  sizes: ["2XS", "XS", "S", "M", "L", "XL", "2XL", "3XL"],
  aliases: { numeric: ["38", "42", "46", "48", "52", "56", "60", "64"] },
  bounds: {
    chest: [[84, 86], [89, 91], [94, 97], [99, 102], [105, 109], [113, 117], [122, 127], [132, 137]],
    waist: [[66, 69], [71, 74], [76, 79], [81, 84], [88, 91], [95, 99], [104, 109], [114, 119]],
    hip: [[84, 86], [89, 91], [94, 97], [99, 102], [105, 109], [113, 117], [122, 127], [132, 137]],
    sleeve: [[82, 83], [84, 85], [86, 87], [88, 89], [90, 91], [91, 93], [93, 95], [96, 97]],
  },
  notes: ["Numeric label printed beside alpha ('38 (2XS)'), kept as alias. The numeric view prints M sleeve '8-89'; the alpha view prints 88-89 (inch 35), stored."],
};
const WOMEN: O = {
  sizes: ["2XS", "XS", "S", "M", "L", "XL", "2XL"],
  aliases: { numeric: ["32", "36", "38", "40", "42", "46", "50"] },
  bounds: {
    chest: [[76, 79], [81, 84], [86, 89], [91, 94], [98, 102], [105, 109], [114, 119]],
    waist: [[61, 64], [66, 69], [71, 74], [76, 79], [83, 86], [90, 94], [99, 104]],
    hip: [[86, 89], [91, 94], [97, 99], [102, 104], [108, 112], [116, 119], [124, 130]],
    sleeve: [[74, 75], [76, 77], [78, 79], [80, 81], [81, 82], [83, 84], [85, 86]],
  },
  notes: ["Bust stored as chest. Numeric label printed beside alpha ('32 (2XS)'), kept as alias."],
};
const KIDS_B: O = {
  sizes: ["2-3", "4-5", "6-7"],
  aliases: { numeric: [["2", "3"], ["4", "5"], ["6", "7"]] },
  bounds: {
    height: [[89, 97], [104, 112], [118, 123]], chest: [[52, 53], [56, 58], [61, 63]], waist: [[53, 55], [56, 57], [58, 60]],
    hip: [[53, 56], [58, 61], null], inseam: [[36, 40], [44, 48], [51, 56]], sleeve: [[45, 47], [50, 52], [55, 57]],
  },
  notes: ["Low Hip stored as hip. Size 6-7 low hip prints '64-56' cm and '25-22' in (both inverted/misprinted) and is dropped."],
};
const YOUTH_B: O = {
  sizes: ["XS", "S", "M", "L", "XL"],
  aliases: { numeric: ["6", ["7", "8"], ["10", "12"], ["14", "16"], "18"] },
  bounds: {
    height: [[118, 123], [126, 133], [140, 149], [155, 163], [163, 167]], chest: [[61, 63], [65, 69], [70, 76], [78, 85], [85, 90]],
    waist: [[58, 60], [58, 62], [64, 67], [71, 76], [79, 81]], hip: [[64, 65], [67, 72], [74, 81], [81, 91], [89, 97]],
    sleeve: [[56, 57], [57, 60], [63, 67], [70, 74], [74, 77]],
  },
  notes: ["Alpha primary; the bracketed age/size ('S (7-8)') kept as numeric alias."],
};

const KIDS_DEPTS = [["kids-boys", "boys", "Boys"], ["kids-girls", "girls", "Girls"], ["kids-unisex", "kids", "Kids"]] as const;
const TABLES = [
  t("mens-apparel", "Men's Size Chart", "langford-parka-2052m", "mens", "pdp.tables.txt", MEN, sc("men", "Men", ["top", "bottom", "outerwear"])),
  t("womens-apparel", "Women's Size Chart", "cypress-puffer-2239l", "womens", "w-pdp.tables.txt", WOMEN, sc("women", "Women", ["top", "bottom", "outerwear"])),
  ...KIDS_DEPTS.map(([d, a, n]) => t(`kids-${d}`, "Kids' Size Chart (2-7)", "kids-snowy-owl-parka-4576k", a, "kids.tables.txt", KIDS_B, sc(d, `${n} Kids 2-7`, ["top", "bottom", "outerwear", "full-body"]))),
  ...KIDS_DEPTS.map(([d, a, n]) => t(`youth-${d}`, "Youth Size Chart", "youth-crofton-hoodie-5460y", a, "youth.tables.txt", YOUTH_B, sc(d, `${n} Youth`, ["top", "bottom", "outerwear"]))),
  t("mens-shoes", "Men's Footwear Size Chart", "keystone-boot-1044m", "mens", "m-shoe.tables.txt", {
    sizes: ["7", "7.5", "8", "8.5", "9", "9.5", "10", "10.5", "11", "11.5", "12", "12.5", "13"],
    aliases: { uk: ["6", "6.5", "7", "7.5", "8", "8.5", "9", "9.5", "10", "10.5", "11", "11.5", "12"], eu: ["39", "40", "41", "41.5", "42", "42.5", "43", "44", "45", "45.5", "46", "46.5", "47"] },
    points: true,
    bounds: { foot_length: p(24.6, 25, 25.4, 25.8, 26.3, 26.7, 27.2, 27.6, 28, 28.5, 28.9, 29.3, 29.8) },
    notes: ["Unlabelled 'Size' column is the North American (US) size on the en-CA site; UK and Euro kept as aliases."],
  }, sc("men", "Men Footwear", ["footwear"])),
  t("womens-shoes", "Women's Footwear Size Chart", "vista-boot-7678w", "womens", "w-shoe.tables.txt", {
    sizes: ["5", "5.5", "6", "6.5", "7", "7.5", "8", "8.5", "9", "9.5", "10", "10.5", "11"],
    aliases: { uk: ["3", "3.5", "4", "4.5", "5", "5.5", "6", "6.5", "7", "7.5", "8", "8.5", "9"], eu: ["36", "36.5", "37", "37.5", "38", "38.5", "39", "40", "41", "41.5", "42", "42.5", "43"] },
    points: true,
    bounds: { foot_length: p(22.1, 22.5, 22.9, 23.3, 23.7, 24.1, 24.6, 25, 25.4, 25.8, 26.3, 26.7, 27.2) },
    notes: ["Unlabelled 'Size' column is the North American (US) women's size on the en-CA site; UK and Euro kept as aliases."],
  }, sc("women", "Women Footwear", ["footwear"])),
];

const DEPTS = ["men", "women", "kids-boys", "kids-girls", "kids-unisex"] as const;
const claimed = new Set(TABLES.flatMap((x) => x.scopes.flatMap((s) => s.leaves)));
const rest = DEPTS.flatMap((d) => (["top", "bottom", "full-body", "outerwear", "footwear"] as const).flatMap((c) => leafKeysFor(d, c))).filter((l) => !claimed.has(l));

export const CANADA_GOOSE: BrandSeed = {
  brandKey: BRAND,
  brandName: "Canada Goose",
  charts: TABLES.flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [{ departments: ["unisex"], reason: "Canada Goose sizes its adult range as Men's or Women's only." }],
    gaps: [{ leaves: rest, reason: "No adult dress/full-body range, no children's footwear table, no swimwear, sleepwear, sock or bra chart; no suit/thobe/kaftan range." }],
  },
  unmodelledTables: [],
  sourcesChecked: [
    { url: BASE + "langford-parka-2052m", result: "Men's 2XS-3XL (38-64) chest/waist/hip/sleeve cm + in." },
    { url: BASE + "rove-jogger-1287m", result: "Same men's table on bottoms." },
    { url: BASE + "cypress-puffer-2239l", result: "Women's 2XS-2XL (32-50) bust/waist/hip/sleeve cm + in." },
    { url: BASE + "keystone-boot-1044m", result: "Men's footwear US 7-13 / UK / Euro / foot length." },
    { url: BASE + "vista-boot-7678w", result: "Women's footwear US 5-11 / UK / Euro / foot length." },
    { url: BASE + "kids-snowy-owl-parka-4576k", result: "Kids 2-3/4-5/6-7 height/chest/waist/low hip/inseam/sleeve." },
    { url: BASE + "baby-lamb-snowsuit-4577b", result: "Same kids 2-7 table." },
    { url: BASE + "youth-crofton-hoodie-5460y", result: "Youth XS(6)-XL(18) height/chest/waist/hip/sleeve." },
    { url: "https://www.canadagoose.com/gb/en/size-guide.html", result: "Page not found; standalone /pages/size-guide 403 to curl." },
  ],
};
