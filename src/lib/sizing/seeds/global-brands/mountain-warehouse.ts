import { leafKeysFor, type PersonaCategoryId, type PersonaDepartmentId } from "@/modules/store/mapping/persona-taxonomy";
import type { Audience } from "@/lib/sizing/keys";
import { tableCharts, type BrandSeed, type OfficialTable, type TableScope } from "../build";
import type { SeedBound } from "../types";

/**
 * Mountain Warehouse (UK), transcribed from the brand's own Size Guide page (captured 2026-12-06):
 *
 *   https://www.mountainwarehouse.com/help/size-guide/
 *
 * Accordion sections: Women's International Table (Tops: chest/waist/hips for UK 4-32, plus Leg Lengths),
 * Women's Footwear, Wetsuits, Accessories; Mens Jackets & Tops, Mens Trousers (+ Leg Lengths), Mens Footwear,
 * Wetsuits, Accessories; Infants/Toddlers, Kids 2 to 14 Years, Kid's Footwear, Kid's Accessories.
 * Footwear rows print foot length in mm, mostly one range spanning two adjacent sizes (colspan 2); the range
 * is repeated on both sizes and converted to cm. Evidence keeps colspans as {csN}.
 */

const BRAND = "mountain_warehouse";
const URL = "https://www.mountainwarehouse.com/help/size-guide/";
const drop = /:(bra|swim-top|swim-bottom|swim-short|swimsuit|kaftan|thobe|suit|sleep-top|sleep-bottom|sleepwear-set|sleepsuit|bathrobe|sock)$/;
const K = (d: PersonaDepartmentId, c: PersonaCategoryId) => leafKeysFor(d, c).filter((l) => !drop.test(l));
const GROUP = { top: "tops", bottom: "bottoms", "full-body": "dresses", outerwear: "outerwear", footwear: "footwear" } as const;
const sc = (d: PersonaDepartmentId, n: string, cats: (keyof typeof GROUP)[]): TableScope[] => cats.map((c) => ({ group: GROUP[c], variant: n, leaves: K(d, c) }));
const VER = (sec: string) => ({ verifiedAt: "2026-12-06", status: "verified" as const, locale: "en-GB", evidenceLocator: `mountainwarehouse.com/help/size-guide, section '${sec}' (evidence/mountain-warehouse/size-guide-tables.txt)` });
const t = (id: string, title: string, audience: Audience, o: Pick<OfficialTable, "sizes" | "aliases" | "bounds" | "notes" | "points">, s: TableScope[]): OfficialTable => ({
  brandKey: BRAND, sourceTableId: id, title, url: URL, audience, verification: VER(title), ...o, scopes: s,
});
const mm = (a: number, b: number): [number, number] => [a / 10, b / 10];

const WOMEN = t("womens-international", "Women's International Table - Tops", "womens", {
  sizes: ["4", "6", "8", "10", "12", "14", "16", "18", "20", "22", "24", "26", "28", "30", "32"],
  aliases: {
    alpha: ["XS", "XS", "S", "S", "M", "M", "L", "L", "XL", "XL", "XXL", "XXL", "XXXL", "XXXL", null],
    eu: ["32", "34", "36", "38", "40", "42", "44", "46", "48", "50", "52", "54", "56", "58", "60"],
    it: ["36", "38", "40", "42", "44", "46", "48", "50", "52", "54", "56", "58", "60", "62", "64"],
    us: ["0", "2", "4", "6", "8", "10", "12", "14", "16", "18", "20", "22", "24", "26", "28"],
  },
  bounds: {
    chest: [[null, 80], [81, 83], [83, 85], [85, 89], [89, 94], [94, 100], [100, 106], [106, 112], [112, 119], [119, 126], [126, 133], [133, 138], [138, 143], [143, 148], [148, 153]],
    waist: [[null, 64], [64, 66], [66, 68], [68, 73], [73, 78], [78, 83], [83, 89], [89, 95], [95, 102], [102, 109], [109, 116], [116, 121], [121, 126], [126, 131], [131, 136]],
    hip: [[null, 89], [89, 91], [91, 93], [93, 98], [98, 102], [103, 108], [109, 114], [114, 120], [120, 127], [127, 134], [134, 141], [141, 146], [146, 151], [151, 156], [156, 161]],
  },
  notes: ["Sizes are UK/AU/NZ. Alpha header spans two UK sizes each (XS = 4-6 ... XXXL = 28-30; UK 32 has none). Bust stored as chest. '<80' etc. stored open-ended."],
}, sc("women", "Women", ["top", "bottom", "full-body", "outerwear"]));

const MEN_EU = ["42", "44", "46", ["48", "50"], "52", ["54", "56"], "58", ["60", "62"], ["64", "66"]] as const;
const MEN_SIZES = ["XXS", "XS", "S", "M", "L", "XL", "2XL", "3XL", "4XL"];
const MEN_WAIST: SeedBound[] = [[null, 70], [70, 76], [76, 82], [82, 88], [88, 96], [96, 104], [104, 112], [112, 120], [120, 128]];
const MEN_TOPS = t("mens-jackets-tops", "Mens Jackets & Tops", "mens", {
  sizes: MEN_SIZES,
  aliases: { eu: [...MEN_EU], fr: ["TTP", "TP", "P", "M", "G", "TG", "2TG", "3TG", "4TG"] },
  bounds: { chest: [[null, 84], [84, 90], [90, 96], [96, 102], [102, 110], [110, 118], [118, 126], [126, 134], [134, 142]], waist: MEN_WAIST },
}, sc("men", "Men Jackets & Tops", ["top", "outerwear"]));
const MEN_TROUSERS = t("mens-trousers", "Mens Trousers (XXS - 4XL)", "mens", {
  sizes: MEN_SIZES, aliases: { eu: [...MEN_EU] }, bounds: { waist: MEN_WAIST },
  notes: ["Leg lengths (Short/Regular/Long 76/81/86 cm; Ski 78/83/88) are length fittings, not sizes; not stored."],
}, sc("men", "Men Trousers", ["bottom"]));

const WOMEN_SHOES = t("womens-footwear", "Women's Footwear", "womens", {
  sizes: ["3", "4", "4.5", "5", "5.5", "6", "6.5", "8", "8.5", "9"],
  aliases: { eu: ["36", "37", "37.5", "38", "38.5", "39", "39.5", "41", "41.5", "42"], us: ["5", "6", "6.5", "7", "7.5", "8", "8.5", "10", "10.5", "11"] },
  bounds: { foot_length: [mm(229, 234), mm(237, 252), mm(237, 252), mm(246, 261), mm(246, 261), mm(254, 269), mm(254, 269), mm(271, 286), mm(271, 286), mm(280, 296)] },
  notes: ["Sizes are UK. Foot Length (mm) ranges span two sizes each (colspan) and are repeated. The UK 7/7.5 range prints 273-278, above the next band's 271 start (misprint), and is dropped, so UK 7 and 7.5 (EU 40/40.5, US 9/9.5) are not stored."],
}, sc("women", "Women Footwear", ["footwear"]));
const MEN_SHOES = t("mens-footwear", "Mens Footwear", "mens", {
  sizes: ["6", "7", "7.5", "8", "8.5", "9", "9.5", "10", "10.5", "11", "11.5", "12", "13"],
  aliases: { eu: ["40", "41", "41.5", "42", "42.5", "43", "43.5", "44", "44.5", "45", "45.5", "46", "47"], us: ["7", "8", "8.5", "9", "9.5", "10", "10.5", "11", "11.5", "12", "12.5", "13", "14"] },
  bounds: { foot_length: [mm(256, 271), mm(265, 280), mm(265, 280), mm(273, 288), mm(273, 288), mm(282, 297), mm(282, 297), mm(290, 305), mm(290, 305), mm(299, 314), mm(299, 314), mm(307, 315), mm(315, 330)] },
  notes: ["Sizes are UK. Foot Length (mm) ranges span two sizes each (colspan) and are repeated; converted to cm."],
}, sc("men", "Men Footwear", ["footwear"]));

const KID_D = [["kids-boys", "boys", "Boys"], ["kids-girls", "girls", "Girls"], ["kids-unisex", "kids", "Kids"]] as const;
const KIDS = KID_D.map(([d, a, n]) => t(`kids-2-14-${d}`, "Kids 2 to 14 Years", a, {
  sizes: ["2-3YRS", "3-4YRS", "5-6YRS", "7-8YRS", "9-10YRS", "11-12YRS", "13YRS", "14YRS"],
  aliases: { us: ["2T", ["3T", "4T"], ["5", "6"], ["6X", "8"], ["9", "10"], ["11", "12"], ["13", "14"], ["15", "16"]] },
  bounds: {
    height: [[90, 98], [98, 106], [106, 118], [118, 130], [130, 142], [142, 154], [154, 162], [162, 170]],
    chest: [[53, 55], [55, 57], [57, 61], [61, 66], [66, 72], [72, 78], [78, 83], [84, 87]],
    ...(d === "kids-boys" ? { waist: [[48, 50], [50, 52], [52, 56], [56, 60], [60, 64], [64, 68], [68, 71], [71, 74]] as SeedBound[] } : {}),
  },
  notes: ["Sizes are UK/AU/NZ ages; US/CA kept as alias. 'Waist Boys' stored on the boys chart only; 'Waist Girls' prints three values without a clear column alignment and the single-value 'Waist (cm)' row is a reference, so neither is stored. Alpha header (S/M/L) column alignment is ambiguous and not stored."],
}, sc(d, `${n} 2-14 Years`, ["top", "bottom", "full-body", "outerwear"])));
const INFANTS = KID_D.map(([d, a, n]) => t(`infants-${d}`, "Infants/Toddlers", a, {
  sizes: ["0-3m", "3-6m", "6-9m", "9-12m", "12-18m", "18-24m"],
  bounds: { height: [[null, 62], [62, 68], [68, 72], [72, 76], [76, 82], [82, 90]], chest: [[41, 43], [43, 45], [45, 47], [47, 49], [49, 51], [51, 53]] },
  notes: ["The 'EU (cm)' row is body height. 'To fit waist' is printed for 12-18m and 18-24m only and weight (lbs) for the first four; neither stored."],
}, sc(d, `${n} Infants/Toddlers`, ["top", "bottom", "full-body", "outerwear"])));
const KID_SHOES = KID_D.map(([d, a, n]) => t(`kids-footwear-${d}`, "Kid's Footwear", a, {
  sizes: ["23", "24", "25.5", "27", "28", "29", "30.5", "32", "33", "34", "35", "36", "37"],
  aliases: { uk: ["6", "7", "8", "9", "10", "11", "12", "13", "1", "2", "3", "4", "5"], us: ["7", "8", "9", "10", "11", "12", "13", "1", "2", "3", "4", "5", "6"] },
  bounds: { foot_length: [mm(149, 156), mm(157, 164), mm(165, 173), mm(174, 181), mm(182, 190), mm(191, 198), mm(199, 206), mm(207, 215), mm(216, 223), mm(224, 232), mm(234, 240), mm(241, 249), mm(250, 257)] },
  notes: ["Sizes are EU (UK restarts at 1 after 13, kept as alias). Foot Length (mm) converted to cm."],
}, sc(d, `${n} Footwear`, ["footwear"])));

const TABLES = [WOMEN, MEN_TOPS, MEN_TROUSERS, WOMEN_SHOES, MEN_SHOES, ...KIDS, ...INFANTS, ...KID_SHOES];
const DEPTS = ["men", "women", "kids-boys", "kids-girls", "kids-unisex"] as const;
const claimed = new Set(TABLES.flatMap((x) => x.scopes.flatMap((s) => s.leaves)));
const rest = DEPTS.flatMap((d) => (["top", "bottom", "full-body", "outerwear", "footwear"] as const).flatMap((c) => leafKeysFor(d, c))).filter((l) => !claimed.has(l));
const un = (id: string, title: string, audience: Audience, cat: "tops" | "bottoms" | "footwear", reason: string) => ({
  sourceTableId: id, sourceTitle: title, sourceUrl: URL, audience, sizingCategory: cat, applicability: {}, decidingMeasurements: [], coversLeaves: [], expectedLabels: {}, verification: VER(title), state: "unsupported" as const, reason,
});

export const MOUNTAIN_WAREHOUSE: BrandSeed = {
  brandKey: BRAND,
  brandName: "Mountain Warehouse",
  charts: TABLES.flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [{ departments: ["unisex"], reason: "The size guide has Women's, Men's and Infants/Kids sections only." }],
    gaps: [{ leaves: rest, reason: "No men's full-body chart; wetsuits have their own table (no Persona leaf); socks chart is shoe-size bands only; no swimwear, sleepwear, bra, suit/thobe/kaftan chart." }],
  },
  unmodelledTables: [
    un("womens-leg-lengths", "Women's Leg Lengths", "womens", "bottoms", "Extra Short/Short/Regular/Long inside leg 69/74/79/84 cm are length fittings, not sizes."),
    un("mens-leg-lengths", "Mens Leg Lengths", "mens", "bottoms", "Short/Regular/Long (and Ski) inside leg lengths are length fittings, not sizes."),
    un("womens-wetsuits", "Women's Wetsuits", "womens", "tops", "Wetsuits have no Persona leaf."),
    un("mens-wetsuits", "Mens Wetsuits", "mens", "tops", "Wetsuits have no Persona leaf."),
    un("accessories", "Hats / Gloves / Socks", "unisex", "footwear", "Accessories (head/palm circumference) and socks (shoe-size bands) have no Persona apparel leaf."),
  ],
  sourcesChecked: [
    { url: URL, result: "All sections above as HTML tables (cm + inch; footwear foot length mm)." },
    { url: "https://www.mountainwarehouse.com/size-guide/", result: "404 'This page seems to be lost'." },
  ],
};
