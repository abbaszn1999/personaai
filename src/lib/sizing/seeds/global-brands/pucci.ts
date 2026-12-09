import { leafKeysFor, type PersonaCategoryId, type PersonaDepartmentId } from "@/modules/store/mapping/persona-taxonomy";
import type { Audience } from "@/lib/sizing/keys";
import { exact, type SeedBound } from "../types";
import { tableCharts, type BrandSeed, type OfficialTable, type TableScope } from "../build";

/**
 * PUCCI, transcribed from the brand's own product-page size drawers (Sizebay widget "Compare your
 * measurements with this chart", cm view), captured 2026-12-06 on pucci.com/en-lb:
 *
 *   Women: /products/iride-print-silk-shirt-6urj066u751014 (IT 38-48 bust/waist) and
 *          /products/iride-print-compact-jersey-short-dress... (handle iride-print-jersey-mini-dress-6ujg406u927014, IT 38-46 bust/waist/hip)
 *   Kids:  /products/wool-and-cashmere-cut-out-sweater-zz9a00zz362543 (4Y-14Y height/chest/waist),
 *          /products/collane-print-silk-pants-zz6b40zs26451e (4Y-14Y height/waist/hip),
 *          /products/collane-print-taffeta-dress-zz1b81zs277m93 (4Y-10Y height/chest/waist/hip; same values)
 *   Baby:  /products/chenille-joggers-zz6040zz407543 (3M-36M height/waist/hip)
 *   Kids shoes: /products/orchidee-print-sneakers-zx0b16zn3735ro (IT 28-38, UK, foot length cm)
 *
 * The widget shows only the sizes the product is cut in, so each table is the union of drawers that
 * print identical values for the shared sizes. Women's bottoms and men's ready-to-wear drawers showed
 * no chart (the only men's chart found was for boxer shorts, which Persona does not carry).
 */

const BRAND = "pucci";
const BASE = "https://www.pucci.com/en-lb/products/";
const p = (...xs: (number | null)[]): SeedBound[] => xs.map((x) => (x === null ? null : ([x, x] as [number, number])));
const GROUP = { top: "tops", bottom: "bottoms", "full-body": "dresses", outerwear: "outerwear" } as const;
const drop = /:(bra|swim-top|swim-bottom|swimsuit|sleep-top|sleep-bottom|sleepwear-set|kaftan)$/;
const K = (d: PersonaDepartmentId, c: PersonaCategoryId) => leafKeysFor(d, c).filter((l) => !drop.test(l));
const KIDS = [["kids-girls", "girls", "Girls"], ["kids-boys", "boys", "Boys"], ["kids-unisex", "kids", "Kids"]] as const;
const t = (id: string, title: string, url: string, audience: Audience, o: Pick<OfficialTable, "sizes" | "aliases" | "bounds" | "notes">, scopes: TableScope[], points = true): OfficialTable => ({
  brandKey: BRAND, sourceTableId: id, title, url, audience,
  verification: { verifiedAt: "2026-12-06", status: "verified", locale: "en-LB", evidenceLocator: `pucci.com product 'Size guide' Sizebay drawer, cm (evidence/pucci)` },
  ...o, points: points || undefined, scopes,
});

const WOMEN = t("women-rtw", "Compare your measurements with this chart (Women)", BASE + "iride-print-silk-shirt-6urj066u751014", "womens", {
  sizes: ["38", "40", "42", "44", "46", "48"],
  aliases: { fr: ["34", "36", "38", "40", "42", "44"] },
  bounds: { chest: p(82, 84, 88, 92, 96, 102), waist: p(65, 67, 71, 75, 79, 85), hip: p(90, 92, 96, 100, 104, null) },
  notes: ["Sizes are IT. Bust/waist 38-48 from the silk shirt drawer; hip 38-46 from the jersey short dress drawer (bust/waist identical there). No hip printed for 48."],
}, (["top", "full-body", "outerwear"] as const).map((c) => ({ group: GROUP[c], variant: "Women Ready-to-wear", leaves: K("women", c) })));

const KID_TABLES = KIDS.map(([d, a, n]) => t(`junior-${d}`, `Compare your measurements with this chart (Junior 4Y-14Y)`, BASE + "wool-and-cashmere-cut-out-sweater-zz9a00zz362543", a, {
  sizes: ["4Y", "5Y", "6Y", "8Y", "10Y", "12Y", "13Y", "14Y"],
  aliases: { age: ["4 years", "5 years", "6 years", "8 years", "10 years", "12 years", "13 years", "14 years"] },
  bounds: { height: p(104, 110, 116, 128, 140, 152, 158, 164), chest: p(56, 58, 60, 65.5, 71, 77, 79, 81), waist: p(53, 54.5, 56, 59.5, 63.5, 67, 68, 69), hip: p(61, 63.5, 66, 72.5, 78.5, 85, 87.5, 90) },
  notes: ["Chest from the sweater drawer, hip from the silk pants drawer; height/waist identical in both and in the taffeta dress drawer (4Y-10Y, which prints chest and hip together)."],
}, (["top", "bottom", "full-body", "outerwear"] as const).map((c) => ({ group: GROUP[c], variant: `${n} 4Y-14Y`, leaves: K(d, c) }))));

const BABY_TABLES = KIDS.map(([d, a, n]) => t(`baby-${d}`, "Compare your measurements with this chart (Baby 3M-36M)", BASE + "chenille-joggers-zz6040zz407543", a, {
  sizes: ["3M", "6M", "9M", "12M", "18M", "24M", "36M"],
  aliases: { age: ["3 months", "6 months", "9 months", "12 months", "18 months", "24 months", "36 months"] },
  bounds: { height: p(62, 68, 74, 80, 86, 92, 98), waist: p(42, 43.6, 45.2, 46.8, 48.4, 50, 51.5), hip: p(44, 46.5, 49, 51, 53.5, 56, 58.5) },
  notes: ["Printed on baby bottoms (chenille joggers)."],
}, [{ group: "bottoms", variant: `${n} Baby 3M-36M`, leaves: K(d, "bottom") }]));

const SHOE_TABLES = KIDS.map(([d, a, n]) => t(`junior-shoes-${d}`, "Compare your measurements with this chart (Junior shoes)", BASE + "orchidee-print-sneakers-zx0b16zn3735ro", a, {
  sizes: ["28", "29", "30", "31", "32", "33", "34", "35", "36", "37", "38"],
  aliases: { uk: ["11", "12", "12.5", "13", "1.5", "2", "3", "3.5", "4.5", "5", "6"] },
  bounds: { foot_length: exact([18.7, 19.3, 20, 20.67, 21.33, 22, 22.7, 23.3, 24, 24.7, 25.3]) },
  notes: ["Sizes are IT; foot length cm as printed."],
}, [{ group: "footwear", variant: `${n} Shoes`, leaves: leafKeysFor(d, "footwear").filter((l) => !l.endsWith(":sock")) }], false));

const TABLES = [WOMEN, ...KID_TABLES, ...BABY_TABLES, ...SHOE_TABLES];
const claimed = new Set(TABLES.flatMap((x) => x.scopes.flatMap((s) => s.leaves)));
const rest = (["women", "kids-girls", "kids-boys", "kids-unisex"] as const).flatMap((d) => (["top", "bottom", "full-body", "outerwear", "footwear"] as const).flatMap((c) => leafKeysFor(d, c))).filter((l) => !claimed.has(l));

export const PUCCI: BrandSeed = {
  brandKey: BRAND,
  brandName: "Pucci",
  charts: TABLES.flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [{ departments: ["men", "unisex"], reason: "Men's ready-to-wear drawers (denim jacket, swim shorts) show no size chart; the only men's chart is for boxer shorts (underwear, not carried). No unisex range." }],
    gaps: [{ leaves: rest, reason: "Women's bottoms drawers (silk pants, jersey shorts, skirt) show no chart; no women's footwear chart checked; swimwear, sleepwear, kaftans and bras not modelled; socks have no table." }],
  },
  unmodelledTables: [],
  sourcesChecked: [
    { url: BASE + "iride-print-silk-shirt-6urj066u751014", result: "Women IT 38-48 / FR 34-44 bust, waist." },
    { url: BASE + "iride-print-jersey-mini-dress-6ujg406u927014", result: "Women IT 38-46 bust, waist, hip." },
    { url: BASE + "iride-print-silk-pants-6urt016u751014", result: "No size-guide chart in drawer." },
    { url: BASE + "occhi-print-boxer-shorts-6huu966h720051", result: "Men S-XL waist/hip — underwear, not modelled." },
    { url: BASE + "marmo-print-oversized-denim-jacket-6hrc906h900a01", result: "No size-guide chart." },
    { url: BASE + "wool-and-cashmere-cut-out-sweater-zz9a00zz362543", result: "Junior 4Y-14Y height/chest/waist." },
    { url: BASE + "collane-print-silk-pants-zz6b40zs26451e", result: "Junior 4Y-14Y height/waist/hip." },
    { url: BASE + "chenille-joggers-zz6040zz407543", result: "Baby 3M-36M height/waist/hip." },
    { url: BASE + "orchidee-print-sneakers-zx0b16zn3735ro", result: "Junior shoes IT 28-38, UK, foot length cm." },
  ],
};
