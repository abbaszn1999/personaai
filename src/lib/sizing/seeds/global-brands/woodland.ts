import { leafKeysFor, type PersonaCategoryId, type PersonaDepartmentId } from "@/modules/store/mapping/persona-taxonomy";
import type { Audience } from "@/lib/sizing/keys";
import { tableCharts, type BrandSeed, type OfficialTable, type TableScope } from "../build";
import type { SeedBound } from "../types";

/**
 * Woodland (India), transcribed from the brand's own product-page "SIZE GUIDE" drawers (captured 2026-12-06):
 *
 *   Men's footwear:   https://www.woodlandworldwide.com/product/olive-green-high-ankle-boot-for-men
 *   Women's footwear: https://www.woodlandworldwide.com/product/black-casual-shoes-for-ladies
 *   Men's apparel:    https://www.woodlandworldwide.com/product/woodland-men-olive-printed-round-neck-t-shirt
 *   Women's apparel:  https://www.woodlandworldwide.com/product/woodland-matte-finish-beige-cotton-women-sweatshirt
 *
 * Footwear "Size Chart" images print EU / UK / US / cms / inches (one length per size, stored as foot length).
 * Apparel drawers print MEN'S/WOMEN'S TOP (chest) and BOTTOM (waist) in inches and cm.
 */

const BRAND = "woodland";
const BASE = "https://www.woodlandworldwide.com/product/";
const p = (...xs: number[]): SeedBound[] => xs.map((x) => [x, x] as [number, number]);
const drop = /:(bra|swim-top|swim-bottom|swim-short|swimsuit|kaftan|thobe|suit|sleep-top|sleep-bottom|sleepwear-set|sock)$/;
const K = (d: PersonaDepartmentId, c: PersonaCategoryId) => leafKeysFor(d, c).filter((l) => !drop.test(l));
const GROUP = { top: "tops", bottom: "bottoms", "full-body": "dresses", outerwear: "outerwear", footwear: "footwear" } as const;
const sc = (d: PersonaDepartmentId, n: string, cats: (keyof typeof GROUP)[]): TableScope[] => cats.map((c) => ({ group: GROUP[c], variant: n, leaves: K(d, c) }));
const t = (id: string, title: string, slug: string, audience: Audience, ev: string, o: Pick<OfficialTable, "sizes" | "aliases" | "bounds" | "notes" | "points">, s: TableScope[]): OfficialTable => ({
  brandKey: BRAND, sourceTableId: id, title, url: BASE + slug, audience,
  verification: { verifiedAt: "2026-12-06", status: "verified", locale: "en-IN", evidenceLocator: `woodlandworldwide.com product SIZE GUIDE drawer, '${title}' (evidence/woodland/${ev})` },
  ...o, scopes: s,
});

const TABLES = [
  t("mens-footwear", "Size Chart Men's Footwear", "olive-green-high-ankle-boot-for-men", "mens", "men-footwear.png", {
    sizes: ["39", "40", "41", "42", "43", "44", "45"],
    aliases: { uk: ["5", "6", "7", "8", "9", "10", "11"], us: ["6", "7", "8", "9", "10", "11", "12"] },
    points: true,
    bounds: { foot_length: p(24.97, 25.64, 26.31, 26.97, 27.64, 28.3, 28.97) },
    notes: ["Sizes are EU. The 'cms' column (one length per size) stored as foot length."],
  }, sc("men", "Men Footwear", ["footwear"])),
  t("womens-footwear", "Size Chart Women's Footwear", "black-casual-shoes-for-ladies", "womens", "women-footwear.png", {
    sizes: ["35", "36", "37", "38", "39", "40", "41"],
    aliases: { uk: ["2", "3", "4", "5", "6", "7", "8"], us: ["4", "5", "6", "7", "8", "9", "10"] },
    points: true,
    bounds: { foot_length: p(22.32, 22.98, 23.64, 24.31, 24.97, 25.64, 26.31) },
    notes: ["Sizes are EU. The 'cms' column (one length per size) stored as foot length."],
  }, sc("women", "Women Footwear", ["footwear"])),
  t("mens-top", "MEN'S TOP", "woodland-men-olive-printed-round-neck-t-shirt", "mens", "men-apparel.png", {
    sizes: ["S", "M", "L", "XL", "XXL"],
    bounds: { chest: [[91, 96], [97, 101], [102, 106], [107, 111], [112, 116]] },
  }, sc("men", "Men Top", ["top", "outerwear"])),
  t("mens-bottom", "MEN'S BOTTOM", "woodland-men-olive-printed-round-neck-t-shirt", "mens", "men-apparel.png", {
    sizes: ["XS", "S", "M", "L", "XL", "XXL"],
    points: true,
    bounds: { waist: [[71, 71], [74, 76], [79, 81], [84, 86], [91, 91], [101.6, 101.6]] },
    notes: ["XXL prints 40 in / 96 cm; 96 cm contradicts 40 in (and sits only 5 cm above XL's 36 in / 91 cm), so the inch value is used: 40 x 2.54 = 101.6 cm."],
  }, sc("men", "Men Bottom", ["bottom"])),
  t("womens-top", "WOMEN'S TOP", "woodland-matte-finish-beige-cotton-women-sweatshirt", "womens", "women-apparel.png", {
    sizes: ["S", "M", "L", "XL", "XXL"],
    bounds: { chest: [[86, 89], [91, 94], [96, 99], [101, 104], [106, 111]] },
  }, sc("women", "Women Top", ["top", "outerwear", "full-body"])),
  t("womens-bottom", "WOMEN'S BOTTOM", "woodland-matte-finish-beige-cotton-women-sweatshirt", "womens", "women-apparel.png", {
    sizes: ["S", "M", "L", "XL", "XXL"],
    bounds: { waist: [[66, 68], [71, 73], [76, 79], [83, 88], [91, 96]] },
  }, sc("women", "Women Bottom", ["bottom"])),
];

const claimed = new Set(TABLES.flatMap((x) => x.scopes.flatMap((s) => s.leaves)));
const rest = (["men", "women"] as const).flatMap((d) => (["top", "bottom", "full-body", "outerwear", "footwear"] as const).flatMap((c) => leafKeysFor(d, c))).filter((l) => !claimed.has(l));

export const WOODLAND: BrandSeed = {
  brandKey: BRAND,
  brandName: "Woodland",
  charts: TABLES.flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [{ departments: ["unisex", "kids-boys", "kids-girls", "kids-unisex"], reason: "Woodland publishes Men's and Women's size guides only." }],
    gaps: [{ leaves: rest, reason: "No men's full-body chart, sock, swimwear or sleepwear table; bras not carried; no suit/thobe/kaftan range." }],
  },
  unmodelledTables: [],
  sourcesChecked: [
    { url: BASE + "olive-green-high-ankle-boot-for-men", result: "Men's Footwear EU 39-45 / UK / US / cms / inches." },
    { url: BASE + "black-casual-shoes-for-ladies", result: "Women's Footwear EU 35-41 / UK / US / cms / inches." },
    { url: BASE + "woodland-men-olive-printed-round-neck-t-shirt", result: "MEN'S TOP chest S-XXL; MEN'S BOTTOM waist XS-XXL." },
    { url: BASE + "woodland-matte-finish-beige-cotton-women-sweatshirt", result: "WOMEN'S TOP chest S-XXL; WOMEN'S BOTTOM waist S-XXL." },
    { url: "https://www.woodlandworldwide.com/size-chart", result: "404." },
  ],
};
