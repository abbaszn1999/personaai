import { leafKeysFor, type PersonaCategoryId, type PersonaDepartmentId } from "@/modules/store/mapping/persona-taxonomy";
import type { Audience } from "@/lib/sizing/keys";
import { tableCharts, type BrandSeed, type OfficialTable, type TableScope } from "../build";
import type { SeedBound } from "../types";

/**
 * Portwest (workwear), transcribed from the brand's own garment sizing page (captured 2026-12-06):
 *
 *   https://www.portwest.com/market/sizing/garments
 *   image: https://s3.eu-west-1.amazonaws.com/media.portwest.com/portwest_com_assets/sizing/garments/size_guide/gb.png
 *
 * "FIND THE CORRECT SIZE — These size charts show body measurements". Men's Chest (XXS-8XL), Men's Waist
 * (XXS-6XL), Women's Chest (XS-4XL, with EU/FR/UK) and Women's Waist (XS-4XL, with hip cm). Each
 * International size spans two or three printed cm points (e.g. L = 108 / 112); stored as the min-max range.
 * The numeric EU/FR trouser columns map individual cm points, not the alpha size, so they are not aliases.
 */

const BRAND = "portwest";
const URL = "https://www.portwest.com/market/sizing/garments";
const r = (...xs: [number, number][]): SeedBound[] => xs;
const drop = /:(bra|swim-top|swim-bottom|swimsuit|kaftan|thobe|suit|sleep-top|sleep-bottom|sleepwear-set)$/;
const K = (d: PersonaDepartmentId, c: PersonaCategoryId) => leafKeysFor(d, c).filter((l) => !drop.test(l));
const GROUP = { top: "tops", bottom: "bottoms", "full-body": "dresses", outerwear: "outerwear" } as const;
const sc = (d: PersonaDepartmentId, n: string, cats: (keyof typeof GROUP)[]): TableScope[] => cats.map((c) => ({ group: GROUP[c], variant: n, leaves: K(d, c) }));
const t = (id: string, title: string, audience: Audience, o: Pick<OfficialTable, "sizes" | "aliases" | "bounds" | "notes">, s: TableScope[]): OfficialTable => ({
  brandKey: BRAND, sourceTableId: id, title, url: URL, audience,
  verification: { verifiedAt: "2026-12-06", status: "verified", locale: "en-GB", evidenceLocator: `portwest.com sizing/garments image gb.png, '${title}' (evidence/portwest/garments-size-guide-gb.png)` },
  ...o, scopes: s,
});

const MEN_CHEST = t("mens-chest", "Men's Chest", "mens", {
  sizes: ["XXS", "XS", "S", "M", "L", "XL", "XXL", "3XL", "4XL", "5XL", "6XL", "7XL", "8XL"],
  bounds: { chest: r([72, 76], [80, 88], [92, 96], [100, 104], [108, 112], [116, 124], [128, 132], [136, 140], [144, 148], [152, 160], [164, 172], [176, 184], [188, 196]) },
  notes: ["Jackets, coveralls, tops: chosen by chest. Body height Short 160-168 / Regular 172-180 / Tall 184-192 cm is a length option, not stored."],
}, sc("men", "Men Chest", ["top", "outerwear", "full-body"]));

const MEN_WAIST = t("mens-waist", "Men's Waist", "mens", {
  sizes: ["XXS", "XS", "S", "M", "L", "XL", "XXL", "3XL", "4XL", "5XL", "6XL"],
  bounds: { waist: r([60, 64], [68, 72], [76, 80], [84, 88], [92, 96], [100, 104], [108, 112], [116, 120], [124, 128], [132, 140], [144, 152]) },
  notes: ["Trousers. Leg length Short 74 / Regular 79 / Tall 84 cm is a length option, not stored."],
}, sc("men", "Men Waist", ["bottom"]));

const WOMEN_CHEST = t("womens-chest", "Women's Chest", "womens", {
  sizes: ["XS", "S", "M", "L", "XL", "XXL", "3XL", "4XL"],
  aliases: { uk: [["4", "6"], ["8", "10"], ["12", "14"], "16", ["18", "20"], ["22", "24"], "26", "28"] },
  bounds: { chest: r([76, 80], [84, 88], [92, 96], [100, 104], [108, 112], [116, 124], [128, 132], [134, 144]) },
  notes: ["4XL prints 134 / 136 / 144 cm (inches 53 / 54 / 56); stored as 134-144. UK sizes as printed under each International size."],
}, sc("women", "Women Chest", ["top", "outerwear", "full-body"]));

const WOMEN_WAIST = t("womens-waist", "Women's Waist", "womens", {
  sizes: ["XS", "S", "M", "L", "XL", "XXL", "3XL", "4XL"],
  aliases: { uk: [["4", "6"], ["8", "10"], ["12", "14"], "16", ["18", "20"], ["22", "24"], "26", "28"] },
  bounds: {
    waist: r([60, 64], [68, 72], [76, 80], [84, 88], [92, 96], [100, 108], [112, 116], [120, 128]),
    hip: r([80, 84], [88, 92], [96, 100], [104, 108], [112, 116], [120, 128], [132, 136], [140, 148]),
  },
  notes: ["Hip (CM) row printed under the waist table. Leg length Regular 74 cm not stored."],
}, sc("women", "Women Waist", ["bottom"]));

const TABLES = [MEN_CHEST, MEN_WAIST, WOMEN_CHEST, WOMEN_WAIST];
const claimed = new Set(TABLES.flatMap((x) => x.scopes.flatMap((s) => s.leaves)));
const rest = (["men", "women"] as const).flatMap((d) => (["top", "bottom", "full-body", "outerwear", "footwear"] as const).flatMap((c) => leafKeysFor(d, c))).filter((l) => !claimed.has(l));

export const PORTWEST: BrandSeed = {
  brandKey: BRAND,
  brandName: "Portwest",
  charts: TABLES.flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [{ departments: ["unisex", "kids-boys", "kids-girls", "kids-unisex"], reason: "Portwest garment sizing is published for Men and Women only; no kids range." }],
    gaps: [{ leaves: rest, reason: "Footwear sizing page shows measuring steps only (no foot-length table); no sock, swimwear or sleepwear table; bras not carried; no suit/thobe/kaftan range." }],
  },
  unmodelledTables: [],
  sourcesChecked: [
    { url: URL, result: "Size guide image: Men's chest/waist, Women's chest/waist/hip (cm + in), body height/leg length." },
    { url: "https://www.portwest.com/market/sizing/footwear", result: "Measuring steps images only; no size table." },
    { url: "https://d11ak7fd9ypfb7.cloudfront.net/com_images/sizecharts/S433.pdf", result: "Per-product PDF (garment measurements + 'To Fit Chest'); the global body chart is used instead." },
  ],
};
