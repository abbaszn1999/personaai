import { leafKeysFor, type PersonaCategoryId, type PersonaDepartmentId } from "@/modules/store/mapping/persona-taxonomy";
import type { Audience } from "@/lib/sizing/keys";
import { tableCharts, type BrandSeed, type OfficialTable, type TableScope } from "../build";
import type { SeedBound } from "../types";

/**
 * U.S. Polo Assn., transcribed from the brand's own size-chart page (captured 2026-12-06):
 *
 *   https://uspoloassn.com/pages/size-charts   (13 chart images, inches)
 *
 * Body tables stored (inches converted to cm, x 2.54, one decimal): Men's Outerwear (chest, waist),
 * Men's Bottoms (waist), Women's Tops & Dresses (bust, waist), Women's Outerwear (bust, waist), Women's
 * Bottoms (waist, hip). Men's T-shirts, Classic/Slim-Fit Polos, Slim-Fit and Classic Dress Shirts print
 * neck 6.75-8 / shoulder / sleeve 7-10 for short sleeves: garment measurements, not stored. "Boy's Tops"
 * prints a 'waist' column of 4-5 ... 18, which is a numeric-size conversion, not a girth. Bra and swim
 * charts are not modelled. The site publishes no footwear chart.
 */

const BRAND = "u_s_polo_assn";
const URL = "https://uspoloassn.com/pages/size-charts";
const IMG = "https://cdn.shopify.com/s/files/1/0014/6217/3742/files/";
const cm = (x: number) => Math.round(x * 2.54 * 10) / 10;
const r = (...cells: string[]): SeedBound[] => cells.map((c) => { const [lo, hi = lo] = c.split("-").map((s) => Number(s.trim())); return [cm(lo), cm(hi)] as [number, number]; });
const drop = /:(bra|swim-top|swim-bottom|swimsuit|swim-short|sleep-top|sleep-bottom|sleepwear-set|kaftan|thobe|suit)$/;
const K = (d: PersonaDepartmentId, c: PersonaCategoryId) => leafKeysFor(d, c).filter((l) => !drop.test(l));
const t = (id: string, title: string, img: string, audience: Audience, o: Pick<OfficialTable, "sizes" | "aliases" | "bounds" | "points" | "notes">, scopes: TableScope[]): OfficialTable => ({
  brandKey: BRAND, sourceTableId: id, title, url: URL, audience,
  verification: { verifiedAt: "2026-12-06", status: "verified", locale: "en-US", evidenceLocator: `uspoloassn.com/pages/size-charts image ${img}.png (evidence/us-polo-assn)` },
  ...o, scopes,
});
const INCH = "Printed in inches; converted to cm.";

const TABLES = [
  t("mens-outerwear", "MEN'S OUTERWEAR", "sizechart-mens_outerwear", "mens", {
    sizes: ["S", "M", "L", "XL", "XXL"],
    bounds: { chest: r("37-38.5", "39-40.5", "41-42.5", "43-44.5", "45-46.5"), waist: r("31.5-33", "33.5-35", "35.5-37", "37.5-39", "39-41") },
    notes: [INCH, "Neck (14-18.5 in) and sleeve columns not stored."],
  }, [{ group: "outerwear", variant: "Men Outerwear", leaves: K("men", "outerwear") }]),
  t("mens-bottoms", "MEN'S BOTTOMS", "sizechart-mens_bottoms", "mens", {
    sizes: ["XS", "S", "M", "L", "XL", "XXL"],
    bounds: { waist: r("28-29", "30-31", "32-34", "35-37", "38-40", "41-43") },
    notes: [INCH],
  }, [{ group: "bottoms", variant: "Men Bottoms", leaves: K("men", "bottom") }]),
  t("womens-tops-dresses", "WOMEN'S TOPS & DRESSES", "sizechart-womens_tops_dresses", "womens", {
    sizes: ["XS", "S", "M", "L", "XL"],
    aliases: { us: ["0-2", "4-6", "8-10", "12-14", "14-16"] },
    bounds: { chest: r("31.75-33", "34.125-35.5", "36.25-37.125", "38.75-40.375", "40.375-42.125"), waist: r("24.625-25.325", "26.125-27", "28-29", "30.75-32.5", "33.5-34.5") },
    notes: [INCH, "NUMERIC column kept as the us alias (XL prints 14 - 16, overlapping L)."],
  }, [
    { group: "tops", variant: "Women Tops & Dresses", leaves: K("women", "top") },
    { group: "dresses", variant: "Women Tops & Dresses", leaves: K("women", "full-body") },
  ]),
  t("womens-outerwear", "WOMEN'S OUTERWEAR", "sizechart-womens_outerwear", "womens", {
    sizes: ["XS", "S", "M", "L", "XL"],
    aliases: { us: ["0-2", "4-6", "8-10", "12-14", "14-16"] },
    bounds: { chest: r("31.5-32.5", "33.5-34.5", "35.5-37", "38.5-40", "40.5-43"), waist: r("24-25", "26-27", "28-29.5", "30-32.5", "33-35.5") },
    notes: [INCH],
  }, [{ group: "outerwear", variant: "Women Outerwear", leaves: K("women", "outerwear") }]),
  t("womens-bottoms", "WOMEN'S BOTTOMS", "sizechart-womens_bottoms", "womens", {
    sizes: ["0", "2", "4", "6", "8", "10", "12", "14", "16"],
    bounds: { waist: r("24.625", "25.325", "26.125", "27", "28", "29", "30.75", "32.5", "34.5"), hip: r("33.875", "35.125", "36.325", "37.5", "38.5", "39.5", "41", "42.5", "44.125") },
    points: true,
    notes: [INCH, "Sizes are US numeric."],
  }, [{ group: "bottoms", variant: "Women Bottoms", leaves: K("women", "bottom") }]),
];

const claimed = new Set(TABLES.flatMap((x) => x.scopes.flatMap((s) => s.leaves)));
const rest = (["men", "women"] as const).flatMap((d) => (["top", "bottom", "full-body", "outerwear", "footwear"] as const).flatMap((c) => leafKeysFor(d, c))).filter((l) => !claimed.has(l));

export const U_S_POLO_ASSN: BrandSeed = {
  brandKey: BRAND,
  brandName: "U.S. Polo Assn.",
  charts: TABLES.flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [
      { departments: ["unisex"], reason: "U.S. Polo Assn. publishes no unisex size chart." },
      { departments: ["kids-boys", "kids-girls", "kids-unisex"], reason: "The only kids chart ('Boy's Tops') prints a size conversion in its 'waist' column, not a body measurement." },
    ],
    gaps: [{ leaves: rest, reason: "Men's tops charts (T-shirts, polos, dress shirts) are garment measurements; men's full-body has no chart; no footwear or sock chart is published; swimwear and bras not modelled." }],
  },
  unmodelledTables: [],
  sourcesChecked: [
    { url: URL, result: "13 images: men's tees/polos/shirts (garment), men's outerwear + bottoms (body), women's tops & dresses/outerwear/bottoms (body), women's swim, bra sizing, boy's tops (conversion). No footwear." },
    { url: IMG + "sizechart-mens_tshirts.png", result: "Chest 38-54, neck 6.75-8.75, shoulder, sleeve 7.25-8.75 in: garment." },
  ],
};
