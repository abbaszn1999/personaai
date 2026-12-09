import { leafKeysFor, type PersonaCategoryId, type PersonaDepartmentId } from "@/modules/store/mapping/persona-taxonomy";
import type { Audience } from "@/lib/sizing/keys";
import { tableCharts, type BrandSeed, type OfficialTable, type TableScope } from "../build";
import type { SeedBound } from "../types";

/**
 * FILA (UK), transcribed from the brand's own product-page "Size guide" overlays (captured 2026-12-06):
 *
 *   Women: https://fila.co.uk/products/bai-fitted-bb1-pinstripe-polo-fw25wc010-410  ("Apparel Size Guide Women's")
 *   Men:   https://fila.co.uk/cdn/shop/files/FILA_SIZE_GUIDE_MEN_c8830fed-bea3-4a26-aaed-d90d4bea0afb.png
 *          (shown in the drawer of e.g. /products/tennis-printed-polo-tm31d015-002)
 *
 * Both are images printing one inch/cm value per size (cm stored). The inseam column is the same for
 * every size (women 76 cm, men 79 cm) — a garment leg length, not a size decider — so it is not stored.
 * The footwear drawer ("Footwear Size Guide") is a UK/EU conversion only.
 */

const BRAND = "fila";
const W_URL = "https://fila.co.uk/products/bai-fitted-bb1-pinstripe-polo-fw25wc010-410";
const M_URL = "https://fila.co.uk/cdn/shop/files/FILA_SIZE_GUIDE_MEN_c8830fed-bea3-4a26-aaed-d90d4bea0afb.png";
const p = (...xs: number[]): SeedBound[] => xs.map((x) => [x, x] as [number, number]);
const drop = /:(bra|swim-top|swim-bottom|swimsuit|kaftan|thobe|suit|sleep-top|sleep-bottom|sleepwear-set)$/;
const K = (d: PersonaDepartmentId, c: PersonaCategoryId) => leafKeysFor(d, c).filter((l) => !drop.test(l));
const GROUP = { top: "tops", bottom: "bottoms", "full-body": "dresses", outerwear: "outerwear" } as const;
const scopes = (d: PersonaDepartmentId, n: string): TableScope[] =>
  (["top", "bottom", "full-body", "outerwear"] as const).map((c) => ({ group: GROUP[c], variant: `${n} Apparel`, leaves: K(d, c) }));
const t = (id: string, title: string, url: string, audience: Audience, locator: string, o: Pick<OfficialTable, "sizes" | "aliases" | "bounds" | "notes">, s: TableScope[]): OfficialTable => ({
  brandKey: BRAND, sourceTableId: id, title, url, audience,
  verification: { verifiedAt: "2026-12-06", status: "verified", locale: "en-GB", evidenceLocator: locator },
  ...o, points: true, scopes: s,
});

const WOMEN = t("apparel-womens", "Apparel Size Guide Women's", W_URL, "womens", "fila.co.uk product drawer 'Size guide' image, Women's (evidence/fila/women-modal.png)", {
  sizes: ["XXS", "XS", "S", "M", "L", "XL"],
  aliases: { uk: ["6", "8", "10", "12", "14", "16"], eu: ["34", "36", "38", "40", "42", "44"], us: ["2", "4", "6", "8", "10", "12"] },
  bounds: { chest: p(72, 77, 82, 87, 92, 97), waist: p(53.5, 58.5, 63.5, 68.5, 73.5, 78.5), hip: p(76, 84, 89, 94, 99, 104) },
  notes: ["Printed 'UK XXS/6, EU 34, USA XXS/2' etc.; alpha label stored as size. Bust stored as chest. Constant 30\"/76cm inseam not stored."],
}, scopes("women", "Women"));
const MEN = t("apparel-mens", "Apparel Size Guide Men's", M_URL, "mens", "fila.co.uk product drawer 'Size guide' image, Men's (evidence/fila/men.png)", {
  sizes: ["XXS/30", "XXS/32", "XS", "S", "M", "L", "XL", "2XL", "3XL", "4XL"],
  aliases: { eu: ["40", "42", "44", "46", "48", "50", "52", "54", "56", "58"], us: ["XXXS", "XXS", "XS", "S", "M", "L", "XL", "2XL", "3XL", "4XL"] },
  bounds: { chest: p(77, 82, 87, 92, 97, 102, 107, 115, 123, 131), waist: p(62, 67, 72, 77, 82, 87, 92, 100, 108, 116), hip: p(79, 84, 89, 94, 99, 104, 109, 117, 125, 133) },
  notes: ["UK column prints XXS twice (XXS/30, XXS/32); the chest-inch suffix kept to tell them apart. Seat stored as hip. Constant 31\"/79cm inseam not stored."],
}, scopes("men", "Men"));

const TABLES = [WOMEN, MEN];
const claimed = new Set(TABLES.flatMap((x) => x.scopes.flatMap((s) => s.leaves)));
const rest = (["men", "women"] as const).flatMap((d) => (["top", "bottom", "full-body", "outerwear", "footwear"] as const).flatMap((c) => leafKeysFor(d, c))).filter((l) => !claimed.has(l));

export const FILA: BrandSeed = {
  brandKey: BRAND,
  brandName: "FILA",
  charts: TABLES.flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [{ departments: ["unisex", "kids-boys", "kids-girls", "kids-unisex"], reason: "fila.co.uk publishes Men's and Women's apparel guides only (unisex items use the men's/women's drawer)." }],
    gaps: [{ leaves: rest, reason: "Footwear guide is a UK/EU conversion only; no sock, swimwear-top/suit or sleepwear table; bras not carried; no suit/thobe/kaftan range." }],
  },
  unmodelledTables: [],
  sourcesChecked: [
    { url: W_URL, result: "Size guide drawer: Women's XXS-XL bust/waist/hip/inseam (in + cm)." },
    { url: M_URL, result: "Men's XXS-4XL chest/waist/seat/inseam (in + cm)." },
    { url: "https://fila.co.uk/cdn/shop/files/FILA_SIZE_CHART_UNISEX_125e9c3f-44bc-49f5-8594-71e762b56787.png", result: "Footwear UK/EU conversion only." },
    { url: "https://fila.co.uk/pages/size-guide", result: "404." },
  ],
};
