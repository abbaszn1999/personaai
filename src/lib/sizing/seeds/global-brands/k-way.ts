import { leafKeysFor, type PersonaDepartmentId } from "@/modules/store/mapping/persona-taxonomy";
import type { Audience } from "@/lib/sizing/keys";
import { tableCharts, type BrandSeed, type OfficialTable, type TableScope } from "../build";
import { exact } from "../types";

/**
 * K-Way, transcribed from the "Size chart" drawer on the brand's own product pages (captured 2026-12-06):
 *
 *   men:   https://www.k-way.com/products/jackets-man-duke-st-warm-blue-depth-k6127yw-no-team-k89
 *   women: https://www.k-way.com/products/jackets-woman-denise-st-warm-double-violet-mauve-wine-blue-depth-k6128uw-no-team-d0r
 *   kids:  https://www.k-way.com/products/jackets-boy-p-jacko-twill-marmotta-green-b-blue-a-k1128fw-al7
 *
 * cm, one value per size. Evidence: evidence/k_way/{men-jacket,women,kids}.txt
 */

const BRAND = "k_way";
const P = "https://www.k-way.com/products/";
const VER = (f: string) => ({ verifiedAt: "2026-12-06", status: "verified" as const, locale: "en-GB", evidenceLocator: `k-way.com PDP 'Size chart' drawer (evidence/k_way/${f}.txt)` });
const EX = /:(bra|swim-top|swim-bottom|swimsuit|swim-short|thobe|kaftan|suit|bodysuit|romper|sleepsuit|bathrobe)$/;
const scopes = (d: PersonaDepartmentId, v: string): TableScope[] => ([["top", "tops"], ["bottom", "bottoms"], ["full-body", "dresses"], ["outerwear", "outerwear"]] as const).map(([c, g]) => ({ group: g, variant: v, leaves: leafKeysFor(d, c).filter((l) => !EX.test(l)) }));
const MEN = { sizes: ["2XS", "XS", "S", "M", "L", "XL", "2XL", "3XL", "4XL", "5XL", "6XL"], eu: ["40", "42", "44", "46", "48", "50/52", "54/56", "58/60", "62", "64", "66"], h: [164, 168, 172, 176, 180, 184, 188, 192, 196, 200, 200], c: [79, 85, 91, 97, 103, 111, 119, 127, 135, 143, 151], w: [60, 66, 72, 78, 84, 92, 100, 108, 116, 124, 132], hp: [76, 81, 87, 93, 99, 105, 111, 117, 123, 129, 135] };
const WOMEN = { sizes: ["2XS", "XS", "S", "M", "L", "XL", "2XL", "3XL"], eu: ["32", "34", "36", "38", "40", "42", "44", "46"], h: [160, 164, 168, 170, 172, 174, 176, 178], c: [76, 80, 84, 88, 94, 100, 106, 112], w: [60, 64, 68, 72, 78, 84, 90, 96], hp: [84, 88, 92, 96, 102, 108, 114, 120] };
const KIDS = { sizes: ["3Years", "4Years", "6Years", "8Years", "10Years", "12Years", "14Years", "16Years"], h: [98, 104, 116, 128, 140, 152, 164, 176], c: [54, 56, 60.5, 64, 72, 80, 86, 92], w: [52.5, 54.5, 56, 59, 64, 68, 72, 76], hp: [56, 58, 64, 68, 74, 80, 86, 92] };
const adult = (d: PersonaDepartmentId, a: Audience, label: string, src: string, x: typeof MEN): OfficialTable => ({
  brandKey: BRAND, sourceTableId: `${src}-${d}`, title: "Size chart (SIZE / UE / HEIGHT / BUST / WAIST / LOW HIP)", url: P + (src === "men" ? "jackets-man-duke-st-warm-blue-depth-k6127yw-no-team-k89" : "jackets-woman-denise-st-warm-double-violet-mauve-wine-blue-depth-k6128uw-no-team-d0r"), audience: a, verification: VER(src === "men" ? "men-jacket" : "women"),
  sizes: x.sizes, aliases: { eu: x.eu }, bounds: { height: exact(x.h), chest: exact(x.c), waist: exact(x.w), hip: exact(x.hp) }, points: true,
  notes: ["UE (EU) column as eu alias (FR tab identical); bust stored as chest, low hip as hip.", ...(d === "unisex" ? ["Unisex items use the men's chart (K-Way's unisex sizing runs on men's letters)."] : [])],
  scopes: scopes(d, label),
});
const kids = (d: PersonaDepartmentId, a: Audience, label: string): OfficialTable => ({
  brandKey: BRAND, sourceTableId: `kids-${d}`, title: "Size chart (SIZE / HEIGHT / BUST / WAIST / LOW HIP)", url: P + "jackets-boy-p-jacko-twill-marmotta-green-b-blue-a-k1128fw-al7", audience: a, verification: VER("kids"),
  sizes: KIDS.sizes, bounds: { height: exact(KIDS.h), chest: exact(KIDS.c), waist: exact(KIDS.w), hip: exact(KIDS.hp) }, points: true,
  notes: ["Sizes as printed (3Years...16Years); bust stored as chest, low hip as hip."],
  scopes: scopes(d, label),
});
const TABLES = [adult("men", "mens", "Men", "men", MEN), adult("unisex", "unisex", "Unisex", "men", MEN), adult("women", "womens", "Women", "women", WOMEN), kids("kids-boys", "boys", "Boys"), kids("kids-girls", "girls", "Girls"), kids("kids-unisex", "kids", "Kids")];
const DEPTS: PersonaDepartmentId[] = ["men", "women", "unisex", "kids-boys", "kids-girls", "kids-unisex"];

export const K_WAY: BrandSeed = {
  brandKey: BRAND,
  brandName: "K-Way",
  charts: TABLES.flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [],
    gaps: [
      { leaves: DEPTS.flatMap((d) => (["top", "bottom", "full-body", "outerwear"] as const).flatMap((c) => leafKeysFor(d, c))).filter((l) => EX.test(l)), reason: "No swimwear, bra, suit, thobe, kaftan or baby (bodysuit/romper/sleepsuit/bathrobe) table." },
      { leaves: DEPTS.flatMap((d) => leafKeysFor(d, "footwear")), reason: "No footwear size chart was captured; footwear is a minor K-Way line." },
    ],
  },
  unmodelledTables: [],
  sourcesChecked: [
    { url: P + "jackets-man-duke-st-warm-blue-depth-k6127yw-no-team-k89", result: "Men 2XS-6XL with UE/FR tabs: height, bust, waist, low hip." },
    { url: P + "jackets-woman-denise-st-warm-double-violet-mauve-wine-blue-depth-k6128uw-no-team-d0r", result: "Women 2XS-3XL (UE 32-46)." },
    { url: P + "jackets-boy-p-jacko-twill-marmotta-green-b-blue-a-k1128fw-al7", result: "Kids 3-16 years." },
  ],
};
