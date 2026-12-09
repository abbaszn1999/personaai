import { leafKeysFor, type PersonaDepartmentId } from "@/modules/store/mapping/persona-taxonomy";
import type { Audience } from "@/lib/sizing/keys";
import type { SizingGroup } from "@/lib/sizing/measurements";
import { tableCharts, type BrandSeed, type OfficialTable, type TableScope } from "../build";
import type { SeedBound } from "../types";

/**
 * Diesel (UK site), transcribed from the "Size Chart" drawer → "Body measurements" tab (cm switch) on the
 * brand's own product pages (captured 2026-12-06). The drawer serves one body table per product type and
 * gender; the PDPs sampled (evidence/diesel/<name>.txt) were:
 *
 *   m-jeans  /en/slim/slim-jeans-2019-d-strukt-069yp-black/A03558069YP02.html      (men denim 26-40)
 *   m-pants  /en/trousers-and-shorts/p-define-epch-black/A204540EPCH9XX.html        (men trousers IT 44-56)
 *   m-short  /en/shorts-and-skirts/d-roder-short-s-brown/A23557068YF02.html         (men alpha bottoms)
 *   m-tee, m-shirt, m-knit, m-sweat, m-denimjacket, w-jacket (D-Curly), w-knit (K-Lauti) (men/unisex alpha tops)
 *   m-jacket /en/leather-jackets/l-arry-patch-multicolor/A229680DLCR9XX.html        (men leather jackets IT 42-56)
 *   w-top, w-dress (women alpha tops)   w-winter (women outerwear IT 36-46)
 *   w-jeans, w-skirt, w-short (women denim 23-34)
 *
 * Shoes, women's non-denim trousers and kids' pages show product (garment) measurements only.
 */

const BRAND = "diesel";
const H = "https://uk.diesel.com/en/";
const VER = (n: string) => ({ verifiedAt: "2026-12-06", status: "verified" as const, locale: "en-GB", evidenceLocator: `uk.diesel.com PDP 'Size Chart' → Body measurements, cm (evidence/diesel/${n}.txt)` });
/** "84 - 86" → [84, 86]; "112+" → [112, null]. */
const R = (...cells: string[]): SeedBound[] => cells.map((c) => (c.endsWith("+") ? [Number(c.slice(0, -1).trim()), null] as const : (c.split("-").map((x) => Number(x.trim())) as unknown as readonly [number, number])));
const L = (d: PersonaDepartmentId, c: "top" | "bottom" | "full-body" | "outerwear", subs: string[]) => leafKeysFor(d, c).filter((l) => subs.includes(l.split(":")[2]));
const s = (group: SizingGroup, variant: string, leaves: string[]): TableScope => ({ group, variant, leaves });
const AUD: Record<string, Audience> = { men: "mens", unisex: "unisex", women: "womens" };
const LBL: Record<string, string> = { men: "Men", unisex: "Unisex", women: "Women" };
const SHOULDER = "The 'SHOULDERS' column is a circumference around the shoulders, not the across-back shoulder width this schema stores; not stored.";

const menTops = (d: "men" | "unisex"): OfficialTable => ({
  brandKey: BRAND, sourceTableId: `tops-alpha-${d}`, title: "Body measurements (shoulders / chest)", url: H + "t-shirts/t-bisco-iod-black/A217430JMBB900.html", audience: AUD[d], verification: VER("m-tee"),
  sizes: ["XXS", "XS", "S", "M", "L", "XL", "XXL", "3XL"],
  bounds: { chest: R("77 - 81", "82 - 86", "87 - 91", "92 - 96", "97 - 101", "102 - 107", "108 - 113", "114 - 119") },
  notes: [SHOULDER, "Same table served on men's T-shirts, shirts, knitwear, sweatshirts and denim jackets, and on unisex pieces listed under women (D-Curly jacket, K-Lauti knit).", "Sizes printed lower-case (xxs...3xl)."],
  scopes: [
    s("tops", `${LBL[d]} Tops`, L(d, "top", ["t-shirt", "polo-shirt", "shirt", "knit", "hoodie", "activewear-top", "sleep-top"])),
    s("outerwear", `${LBL[d]} Tops`, L(d, "outerwear", ["jacket", "cardigan", "activewear-jacket"])),
  ],
});
const menJeans = (d: "men" | "unisex"): OfficialTable => ({
  brandKey: BRAND, sourceTableId: `jeans-${d}`, title: "Body measurements (hips / low waist)", url: H + "slim/slim-jeans-2019-d-strukt-069yp-black/A03558069YP02.html", audience: AUD[d], verification: VER("m-jeans"),
  sizes: ["26", "27", "28", "29", "30", "31", "32", "33", "34", "36", "38", "40"],
  bounds: {
    hip: R("84 - 86", "87 - 88", "89 - 91", "92 - 93", "94 - 95", "96 - 98", "99 - 100", "101 - 103", "104 - 106", "107 - 110", "111 - 115", "116 - 120"),
    waist: R("75 - 77", "78 - 79", "80 - 82", "83 - 84", "85 - 86", "87 - 89", "90 - 91", "92 - 94", "95 - 96", "97 - 101", "102 - 106", "107 - 111"),
  },
  notes: ["Sizes are jeans waist sizes; 'LOW WAIST' stored as waist. Length (30/32/34) is a separate selector and not stored."],
  scopes: [s("bottoms", `${LBL[d]} Jeans`, L(d, "bottom", ["jean"]))],
});
const menAlphaBottoms = (d: "men" | "unisex"): OfficialTable => ({
  brandKey: BRAND, sourceTableId: `bottoms-alpha-${d}`, title: "Body measurements (hips / low waist)", url: H + "shorts-and-skirts/d-roder-short-s-brown/A23557068YF02.html", audience: AUD[d], verification: VER("m-short"),
  sizes: ["XS", "S", "M", "L", "XL", "XXL", "XXXL"],
  bounds: { hip: R("83 - 87", "88 - 92", "93 - 97", "98 - 102", "103 - 107", "108 - 112", "112+"), waist: R("74 - 78", "79 - 83", "84 - 88", "89 - 93", "94 - 98", "99 - 103", "104+") },
  notes: ["'LOW WAIST' stored as waist."],
  scopes: [s("bottoms", `${LBL[d]} Bottoms`, L(d, "bottom", ["trouser", "short", "activewear-bottom", "sleep-bottom"]))],
});
const M_TROUSER_IT: OfficialTable = {
  brandKey: BRAND, sourceTableId: "trousers-it-men", title: "Body measurements (hips / low waist)", url: H + "trousers-and-shorts/p-define-epch-black/A204540EPCH9XX.html", audience: "mens", verification: VER("m-pants"),
  sizes: ["44", "46", "48", "50", "52", "54", "56"],
  bounds: { hip: R("83 - 87", "88 - 92", "93 - 97", "98 - 102", "103 - 107", "108 - 112", "112+"), waist: R("74 - 78", "79 - 83", "84 - 88", "89 - 93", "94 - 98", "99 - 103", "104+") },
  notes: ["Italian sizes; 'LOW WAIST' stored as waist."],
  scopes: [s("bottoms", "Men Trousers (IT sizes)", L("men", "bottom", ["trouser"]))],
};
const M_LEATHER: OfficialTable = {
  brandKey: BRAND, sourceTableId: "jackets-it-men", title: "Body measurements (shoulders / chest)", url: H + "leather-jackets/l-arry-patch-multicolor/A229680DLCR9XX.html", audience: "mens", verification: VER("m-jacket"),
  sizes: ["42", "44", "46", "48", "50", "52", "54", "56"],
  bounds: { chest: R("82 - 85", "86 - 89", "90 - 93", "94 - 97", "98 - 101", "102 - 105", "106 - 109", "110 - 113") },
  notes: [SHOULDER, "Italian sizes; served on leather jackets."],
  scopes: [s("outerwear", "Men Jackets (IT sizes)", L("men", "outerwear", ["jacket", "blazer"]))],
};
const W_TOPS: OfficialTable = {
  brandKey: BRAND, sourceTableId: "tops-alpha-women", title: "Body measurements (shoulders / breast)", url: H + "t-shirts-and-tops/t-uncutieslong-od-black/A199170AHQH900.html", audience: "womens", verification: VER("w-top"),
  sizes: ["XXS", "XS", "S", "M", "L", "XL"],
  bounds: { chest: R("76 - 79", "80 - 83", "84 - 87", "88 - 92", "93 - 97", "98+") },
  notes: [SHOULDER, "XL row prints '98+ | 110+' under SHOULDERS | BREAST — the two cells are swapped (shoulders run 88-109, breast 76-97); breast stored as 98+.", "Same table served on women's dresses (w-dress)."],
  scopes: [
    s("tops", "Women Tops", L("women", "top", ["t-shirt", "shirt", "knit", "hoodie", "activewear-top", "sleep-top"])),
    s("dresses", "Women Tops", L("women", "full-body", ["dress", "jumpsuit", "set"])),
    s("outerwear", "Women Tops", L("women", "outerwear", ["jacket", "blazer", "cardigan", "activewear-jacket"])),
  ],
};
const W_OUTER: OfficialTable = {
  brandKey: BRAND, sourceTableId: "outerwear-it-women", title: "Body measurements (shoulders / breast)", url: H + "winter-jackets/w-peyt-short-new-p1-black/A153560GHBZ9XX.html", audience: "womens", verification: VER("w-winter"),
  sizes: ["36", "38", "40", "42", "44", "46"],
  bounds: { chest: R("75 - 78", "79 - 82", "83 - 86", "87 - 90", "91 - 94", "95 - 98") },
  notes: [SHOULDER, "Italian sizes; served on women's winter jackets."],
  scopes: [s("outerwear", "Women Outerwear (IT sizes)", L("women", "outerwear", ["jacket", "blazer"]))],
};
const W_DENIM: OfficialTable = {
  brandKey: BRAND, sourceTableId: "denim-women", title: "Diesel Size Chart (hips / low waist / waistline)", url: H + "bootcut/bootcut-jeans-1969-d-ebbey-068zh-blue/P01774068ZH01.html", audience: "womens", verification: VER("w-jeans"),
  sizes: ["23", "24", "25", "26", "27", "28", "29", "30", "31", "32", "33", "34"],
  bounds: {
    hip: R("83 - 85", "86 - 87", "88 - 90", "91 - 92", "93 - 95", "96 - 97", "98 - 99", "100 - 102", "103 - 104", "105 - 107", "108 - 109", "110 +"),
    waist: R("58 - 60", "61 - 62", "63 - 65", "66 - 67", "68 - 70", "71 - 72", "73 - 74", "75 - 77", "78 - 79", "80 - 82", "83 - 84", "85 +"),
  },
  notes: ["'WAISTLINE' stored as waist; 'LOW WAIST' (71-98+) not stored.", "Same table served on women's denim skirts (w-skirt) and denim shorts (w-short)."],
  scopes: [s("bottoms", "Women Denim", L("women", "bottom", ["jean", "skirt", "short"]))],
};

const TABLES = [menTops("men"), menTops("unisex"), menJeans("men"), menJeans("unisex"), menAlphaBottoms("men"), menAlphaBottoms("unisex"), M_TROUSER_IT, M_LEATHER, W_TOPS, W_OUTER, W_DENIM];
const claimed = new Set(TABLES.flatMap((t) => t.scopes.flatMap((x) => x.leaves)));
const DEPTS: PersonaDepartmentId[] = ["men", "women", "unisex"];

export const DIESEL: BrandSeed = {
  brandKey: BRAND,
  brandName: "Diesel",
  charts: TABLES.flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [{ departments: ["kids-boys", "kids-girls", "kids-unisex"], reason: "Diesel kids' product pages (denim, jackets) show product measurements and size conversion only; no body table." }],
    gaps: [
      { leaves: DEPTS.flatMap((d) => (["top", "bottom", "full-body", "outerwear"] as const).flatMap((c) => leafKeysFor(d, c))).filter((l) => !claimed.has(l)), reason: "No body table for women's non-denim trousers/leggings (product measurements only), swimwear, bras, sleepwear sets, suits or thobes." },
      { leaves: DEPTS.flatMap((d) => leafKeysFor(d, "footwear")), reason: "Shoe pages show product measurements (shoe length, heel height) and size conversion only." },
    ],
  },
  unmodelledTables: [],
  sourcesChecked: [
    { url: H + "product-info/help-product-info.html", result: "Help 'Size information': points to the PDP Size Chart (conversion + body + product tabs)." },
    { url: H + "pants/hayley-utlt-black/A225730DRAK900.html", result: "Women's trousers: product measurements only." },
    { url: H + "boots/d-hammer-bt-d-black/Y03228P4471T8013.html", result: "Men's boots: product measurements only." },
    { url: H + "heels/d-venus-sb-black/Y02985PR818T8013.html", result: "Women's heels: product measurements only." },
    { url: H + "denim/d-gale-b-blue/K00237KXBSEK01.html", result: "Kids' denim: product measurements only." },
    { url: H + "jackets/jsipb-red/K00835KXBVCK440.html", result: "Kids' jacket: product measurements only." },
  ],
};
